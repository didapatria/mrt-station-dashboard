// Makes an account, or gives an existing one a new password (and role): npm run account -- <email> [ADMIN|OPERATOR|VIEWER]
// The password is random and shown once, here. Its owner can change it on the profile page.
import bcrypt from "bcryptjs";
import dotenv from "dotenv";
import { randomBytes } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { userService } from "../services/user.service";
import { registerSchema, updateRoleSchema } from "../validators/auth.validator";

dotenv.config({ quiet: true });
const prisma = new PrismaClient();

async function main() {
  const email = registerSchema.shape.email.parse(process.argv[2]);
  const givenRole = process.argv[3] && updateRoleSchema.shape.role.parse(process.argv[3]);
  const password = randomBytes(18).toString("base64url");
  const hash = await bcrypt.hash(password, 12);

  const user = await prisma.user.upsert({
    where: { email },
    update: { password: hash },
    create: { email, name: email.split("@")[0], password: hash },
  });
  const { role } = await userService.updateRole(user.id, givenRole || user.role);
  console.log(`${email} (${role}), password: ${password}`);
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => process.exit());
