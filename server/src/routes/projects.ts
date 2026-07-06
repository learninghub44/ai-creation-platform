import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { planProject } from "../lib/planner.js";

export const projectsRouter = Router();
projectsRouter.use(requireAuth);

const createProjectSchema = z.object({
  workspaceId: z.string(),
  name: z.string().min(1),
  type: z.enum([
    "WEBSITE",
    "SAAS",
    "APP",
    "CONTENT",
    "IMAGE",
    "VIDEO",
    "BRAND",
    "DOCUMENT",
  ]),
  prompt: z.string().min(3),
});

async function assertMembership(workspaceId: string, userId: string) {
  const membership = await prisma.workspaceMember.findUnique({
    where: { workspaceId_userId: { workspaceId, userId } },
  });
  return Boolean(membership);
}

// Create a project and immediately run the planner against it.
projectsRouter.post("/", async (req, res) => {
  const parsed = createProjectSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.flatten() });
  }
  const { workspaceId, name, type, prompt } = parsed.data;
  const userId = req.user!.userId;

  if (!(await assertMembership(workspaceId, userId))) {
    return res.status(403).json({ error: "Not a member of this workspace" });
  }

  const project = await prisma.project.create({
    data: { workspaceId, name, type, prompt, status: "GENERATING" },
  });

  try {
    const plan = await planProject(userId, project.id, prompt, type);

    await prisma.project.update({
      where: { id: project.id },
      data: { spec: plan as any, status: "READY" },
    });

    await prisma.conversation.create({
      data: {
        projectId: project.id,
        userId,
        role: "planner",
        content: JSON.stringify(plan),
      },
    });

    return res.status(201).json({ project: { ...project, spec: plan, status: "READY" } });
  } catch (err) {
    await prisma.project.update({ where: { id: project.id }, data: { status: "FAILED" } });
    console.error("Planner failed:", err);
    return res.status(502).json({ error: "Planning failed. The project was created but has no plan yet." });
  }
});

projectsRouter.get("/:id", async (req, res) => {
  const userId = req.user!.userId;
  const project = await prisma.project.findUnique({ where: { id: req.params.id } });
  if (!project) return res.status(404).json({ error: "Not found" });

  if (!(await assertMembership(project.workspaceId, userId))) {
    return res.status(403).json({ error: "Forbidden" });
  }
  res.json({ project });
});

projectsRouter.get("/", async (req, res) => {
  const userId = req.user!.userId;
  const workspaceId = req.query.workspaceId as string | undefined;
  if (!workspaceId) return res.status(400).json({ error: "workspaceId query param required" });

  if (!(await assertMembership(workspaceId, userId))) {
    return res.status(403).json({ error: "Forbidden" });
  }

  const projects = await prisma.project.findMany({
    where: { workspaceId, deletedAt: null },
    orderBy: { createdAt: "desc" },
  });
  res.json({ projects });
});
