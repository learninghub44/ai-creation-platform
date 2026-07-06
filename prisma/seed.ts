import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const passwordHash = await bcrypt.hash("Password123!", 12);

  const user = await prisma.user.upsert({
    where: { email: "demo@example.com" },
    update: {},
    create: {
      email: "demo@example.com",
      passwordHash,
      fullName: "Demo User",
      emailVerified: true,
    },
  });

  const workspace = await prisma.workspace.upsert({
    where: { slug: "demo-workspace" },
    update: {},
    create: {
      name: "Demo Workspace",
      slug: "demo-workspace",
      ownerId: user.id,
      members: {
        create: { userId: user.id, role: "OWNER" },
      },
      billing: {
        create: {},
      },
    },
  });

  await prisma.template.upsert({
    where: { id: "seed-landing-page-template" },
    update: {},
    create: {
      id: "seed-landing-page-template",
      workspaceId: workspace.id,
      name: "Kenyan SME Landing Page",
      type: "WEBSITE",
      isPublic: true,
      spec: {
        sections: ["hero", "services", "testimonials", "contact"],
        paymentIntegration: "mpesa",
        language: "en/sw",
      },
    },
  });

  console.log("Seeded demo user (demo@example.com / Password123!) and workspace.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
