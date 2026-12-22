import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import dotenv from "dotenv";

dotenv.config({ quiet: true });

// One client, so one pool of connections, for the whole process.
export const prisma = new PrismaClient({
  adapter: new PrismaPg({
    connectionString: process.env.DATABASE_URL ?? process.env.POSTGRES_DSN,
    max: 5,
    connectionTimeoutMillis: 5_000,
  }),
});
