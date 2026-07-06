import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import {
  hashPassword,
  verifyPassword,
  signToken,
  generateRandomToken,
} from "../lib/auth.js";
import {
  sendVerificationEmail,
  sendPasswordResetEmail,
  sendWelcomeEmail,
} from "../lib/email.js";

export const authRouter = Router();

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8, "Password must be at least 8 characters"),
  fullName: z.string().min(1),
  workspaceName: z.string().min(1),
});

authRouter.post("/register", async (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.flatten() });
  }
  const { email, password, fullName, workspaceName } = parsed.data;

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    return res.status(409).json({ error: "An account with this email already exists" });
  }

  const passwordHash = await hashPassword(password);
  const emailVerifyToken = generateRandomToken();
  const slug = workspaceName.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 40) +
    "-" + Math.random().toString(36).slice(2, 6);

  const user = await prisma.$transaction(async (tx) => {
    const created = await tx.user.create({
      data: { email, passwordHash, fullName, emailVerifyToken },
    });

    const workspace = await tx.workspace.create({
      data: { name: workspaceName, slug, ownerId: created.id },
    });

    await tx.workspaceMember.create({
      data: { workspaceId: workspace.id, userId: created.id, role: "OWNER" },
    });

    await tx.billing.create({
      data: { workspaceId: workspace.id },
    });

    return created;
  });

  await sendVerificationEmail(email, emailVerifyToken).catch((err) =>
    console.error("Failed to send verification email:", err)
  );

  const token = signToken({ userId: user.id, email: user.email });
  res.status(201).json({ token, user: { id: user.id, email: user.email, fullName: user.fullName } });
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

authRouter.post("/login", async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid credentials" });
  }
  const { email, password } = parsed.data;

  const user = await prisma.user.findUnique({ where: { email } });
  // Constant-shaped response whether or not the user exists, to avoid enumeration.
  if (!user || !(await verifyPassword(password, user.passwordHash))) {
    return res.status(401).json({ error: "Invalid email or password" });
  }

  const token = signToken({ userId: user.id, email: user.email });
  res.json({ token, user: { id: user.id, email: user.email, fullName: user.fullName } });
});

authRouter.post("/verify-email", async (req, res) => {
  const { token } = req.body ?? {};
  if (!token) return res.status(400).json({ error: "Token required" });

  const user = await prisma.user.findFirst({ where: { emailVerifyToken: token } });
  if (!user) return res.status(400).json({ error: "Invalid or expired token" });

  await prisma.user.update({
    where: { id: user.id },
    data: { emailVerified: true, emailVerifyToken: null },
  });

  await sendWelcomeEmail(user.email, user.fullName).catch((err) =>
    console.error("Failed to send welcome email:", err)
  );

  res.json({ ok: true });
});

authRouter.post("/forgot-password", async (req, res) => {
  const { email } = req.body ?? {};
  if (!email) return res.status(400).json({ error: "Email required" });

  const user = await prisma.user.findUnique({ where: { email } });
  // Always respond success to avoid leaking which emails are registered.
  if (user) {
    const resetToken = generateRandomToken();
    await prisma.user.update({
      where: { id: user.id },
      data: { resetToken, resetTokenExpiry: new Date(Date.now() + 60 * 60 * 1000) },
    });
    await sendPasswordResetEmail(email, resetToken).catch((err) =>
      console.error("Failed to send reset email:", err)
    );
  }
  res.json({ ok: true });
});

authRouter.post("/reset-password", async (req, res) => {
  const { token, newPassword } = req.body ?? {};
  if (!token || !newPassword || newPassword.length < 8) {
    return res.status(400).json({ error: "Valid token and password (min 8 chars) required" });
  }

  const user = await prisma.user.findFirst({
    where: { resetToken: token, resetTokenExpiry: { gt: new Date() } },
  });
  if (!user) return res.status(400).json({ error: "Invalid or expired token" });

  const passwordHash = await hashPassword(newPassword);
  await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash, resetToken: null, resetTokenExpiry: null },
  });

  res.json({ ok: true });
});
