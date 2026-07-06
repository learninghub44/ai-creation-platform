import { Resend } from "resend";

const resend = new Resend(process.env.RESEND_API_KEY);
const FROM = process.env.EMAIL_FROM ?? "no-reply@yourplatform.com";
const APP_URL = process.env.APP_URL ?? "http://localhost:3000";

export async function sendVerificationEmail(to: string, token: string) {
  const link = `${APP_URL}/verify-email?token=${token}`;
  return resend.emails.send({
    from: FROM,
    to,
    subject: "Verify your email",
    html: `<p>Welcome! Please verify your email by clicking below:</p>
           <p><a href="${link}">${link}</a></p>`,
  });
}

export async function sendPasswordResetEmail(to: string, token: string) {
  const link = `${APP_URL}/reset-password?token=${token}`;
  return resend.emails.send({
    from: FROM,
    to,
    subject: "Reset your password",
    html: `<p>Reset your password by clicking below (expires in 1 hour):</p>
           <p><a href="${link}">${link}</a></p>`,
  });
}

export async function sendWelcomeEmail(to: string, fullName: string) {
  return resend.emails.send({
    from: FROM,
    to,
    subject: "Welcome aboard",
    html: `<p>Hi ${fullName}, your account is ready. Start creating your first project.</p>`,
  });
}
