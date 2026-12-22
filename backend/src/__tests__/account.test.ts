import { spawnSync } from "node:child_process";
import path from "node:path";
import bcrypt from "bcryptjs";
import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  user: { findUnique: vi.fn(), create: vi.fn(), update: vi.fn() },
  role: { findUnique: vi.fn() },
  modelHasRole: { deleteMany: vi.fn(), create: vi.fn() },
  $transaction: vi.fn(),
}));
vi.mock("@prisma/client", () => ({
  PrismaClient: class {
    constructor() {
      return db;
    }
  },
}));

import { DEMO_EMAIL } from "../services/auth.service";
import { userService } from "../services/user.service";

type User = { id: string; name?: string; email: string; role: string; password: string };
const email = "owner@example.com";
let stored: User | null;

beforeEach(() => {
  vi.resetAllMocks();
  stored = null;
  db.user.findUnique.mockImplementation(async () => stored);
  db.user.create.mockImplementation(async ({ data }) => (stored = { id: "u1", role: "VIEWER", ...data }));
  db.user.update.mockImplementation(async ({ data }) => (stored = { ...stored, ...data } as User));
  db.role.findUnique.mockImplementation(async ({ where }) => ({ id: `role-${where.name}` }));
  db.$transaction.mockImplementation((run) => run(db));
});

describe("Account command", () => {
  it("creates an admin whose shown password works", async () => {
    const result = await userService.setAccount(email, "ADMIN");
    expect(result).toMatchObject({ created: true, role: "ADMIN" });
    expect(result.password).toHaveLength(24);
    expect(stored?.role).toBe("ADMIN");
    expect(await bcrypt.compare(result.password, stored!.password)).toBe(true);
    expect(db.modelHasRole.create).toHaveBeenCalledWith({ data: { userId: "u1", roleId: "role-ADMIN" } });
  });

  it("promotes an existing viewer and replaces the password", async () => {
    stored = { id: "u1", email, role: "VIEWER", password: "old" };
    const result = await userService.setAccount(email, "ADMIN");
    expect(result).toMatchObject({ created: false, role: "ADMIN" });
    expect(stored.role).toBe("ADMIN");
    expect(await bcrypt.compare(result.password, stored.password)).toBe(true);
    expect(db.user.create).not.toHaveBeenCalled();
  });

  it("names a new account after its address, or as asked, and can rename", async () => {
    await userService.setAccount(email, "ADMIN");
    expect(stored?.name).toBe("owner");
    stored = null;
    await userService.setAccount(email, "ADMIN", "The Owner");
    expect(stored).toMatchObject({ name: "The Owner" });
    await userService.setAccount(email, undefined, "New Name");
    expect(stored).toMatchObject({ name: "New Name", role: "ADMIN" });
  });

  it("resets a password without changing the role", async () => {
    stored = { id: "u1", email, role: "ADMIN", password: "old" };
    const first = await userService.setAccount(email);
    const second = await userService.setAccount(email);
    expect(second.role).toBe("ADMIN");
    expect(second.password).not.toBe(first.password);
    expect(await bcrypt.compare(second.password, stored.password)).toBe(true);
  });

  it("makes no account for an unknown address without a role", async () => {
    await expect(userService.setAccount(email)).rejects.toThrow("No account");
    expect(db.user.create).not.toHaveBeenCalled();
  });

  it("keeps the old password when the role cannot be set", async () => {
    stored = { id: "u1", email, role: "VIEWER", password: "old" };
    db.role.findUnique.mockResolvedValue(null);
    await expect(userService.setAccount(email, "ADMIN")).rejects.toThrow("not found in roles table");
    expect(stored.password).toBe("old");
  });

  it("refuses the shared demo account", async () => {
    await expect(userService.setAccount(DEMO_EMAIL, "ADMIN")).rejects.toThrow("demo account");
  });

  it("stops before the database when the output is not a terminal", () => {
    const root = path.join(__dirname, "../..");
    const run = spawnSync(path.join(root, "node_modules/.bin/tsx"), ["src/scripts/account.ts", email, "ADMIN"], {
      cwd: root,
      encoding: "utf8",
    });
    expect(run.status).toBe(1);
    expect(run.stdout).toBe("");
    expect(run.stderr).toContain("only in a terminal");
  });
});
