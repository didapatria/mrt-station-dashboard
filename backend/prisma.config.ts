import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations", seed: "tsx src/prisma/seed.ts" },
  // `prisma generate` runs without a database.
  datasource: { url: process.env.DATABASE_URL ?? process.env.POSTGRES_DSN ?? "" },
});
