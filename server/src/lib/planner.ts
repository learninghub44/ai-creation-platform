import { callModel } from "./modelRouter.js";
import { prisma } from "./prisma.js";

export interface PlanTask {
  id: string;
  title: string;
  taskType: "generate_code" | "generate_content" | "generate_document" | "generate_image_prompt";
  detail: string;
}

export interface ProjectPlan {
  summary: string;
  clarifyingQuestions: string[];
  tasks: PlanTask[];
}

const PLANNER_SYSTEM_PROMPT = `You are the planning module of an AI creation platform.
Given a user's request, produce a JSON plan and nothing else - no markdown fences, no prose outside the JSON.

Schema:
{
  "summary": string,               // one paragraph restating what will be built
  "clarifyingQuestions": string[], // only include if truly necessary; usually empty array
  "tasks": [
    {
      "id": string,                // short slug
      "title": string,
      "taskType": "generate_code" | "generate_content" | "generate_document" | "generate_image_prompt",
      "detail": string             // precise instructions for the model that will execute this task
    }
  ]
}

Break the request into the smallest number of independent tasks that can be executed in parallel.
Prefer 3-8 tasks for typical requests. Do not pad with unnecessary tasks.`;

/**
 * Turns a raw user prompt into a structured, executable plan.
 * This is step 1 of the pipeline described in the platform spec:
 * understand -> clarify (if needed) -> break into tasks -> (caller) execute -> assemble -> validate.
 */
export async function planProject(
  userId: string,
  projectId: string,
  userPrompt: string,
  projectType: string
): Promise<ProjectPlan> {
  const result = await callModel("plan", [
    { role: "system", content: PLANNER_SYSTEM_PROMPT },
    { role: "user", content: `Project type: ${projectType}\n\nRequest: ${userPrompt}` },
  ]);

  await prisma.aiUsage.create({
    data: {
      userId,
      projectId,
      provider: result.model,
      taskType: "plan",
      promptTokens: result.promptTokens,
      outputTokens: result.outputTokens,
    },
  });

  let plan: ProjectPlan;
  try {
    plan = JSON.parse(result.content);
  } catch {
    throw new Error(
      `Planner returned non-JSON output; inspect AiUsage log for project ${projectId} to debug the prompt.`
    );
  }

  if (!plan.tasks || !Array.isArray(plan.tasks)) {
    throw new Error("Planner output missing a valid tasks array");
  }

  return plan;
}
