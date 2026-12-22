// Makes, promotes or resets an account: npm run account -- <email> [ADMIN|OPERATOR|VIEWER] ["Full Name"]
// Without a role an existing account keeps its own, and without a name too. The password is random and shown once, here.
import { userService } from "../services/user.service";
import { registerSchema, updateRoleSchema } from "../validators/auth.validator";

async function main() {
  const email = registerSchema.shape.email.safeParse(process.argv[2]);
  const role = updateRoleSchema.shape.role.optional().safeParse(process.argv[3]?.toUpperCase());
  const name = registerSchema.shape.name.optional().safeParse(process.argv[4]?.trim());
  if (!email.success || !role.success || !name.success || process.argv.length > 5) {
    throw new Error("Usage: account <email> [ADMIN|OPERATOR|VIEWER] [\"Full Name\"]");
  }
  // Anywhere else the password could end up in a log.
  if (!process.stdout.isTTY) throw new Error("The password is shown only in a terminal. Nothing was changed.");

  const account = await userService.setAccount(email.data, role.data, name.data);
  console.log(`${account.created ? "New" : "Existing"} account ${email.data}, role ${account.role}`);
  console.log(`New password, shown only this once: ${account.password}`);
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => process.exit());
