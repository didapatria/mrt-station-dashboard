import type { UserRole } from "@prisma/client";
import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";
import { prisma } from "../config/prisma";
import { DEMO_EMAIL, defaultName } from "./auth.service";

interface ListUsersParams {
  page?: number;
  limit?: number;
  search?: string;
  role?: string;
}

export const userService = {
  async getAll(params: ListUsersParams) {
    const page = params.page || 1;
    const limit = params.limit || 10;
    const skip = (page - 1) * limit;

    const where: Record<string, unknown> = {};

    if (params.search) {
      where.OR = [
        { name: { contains: params.search, mode: "insensitive" } },
        { email: { contains: params.search, mode: "insensitive" } },
      ];
    }

    if (params.role) {
      where.role = params.role;
    }

    const [users, total] = await Promise.all([
      prisma.user.findMany({
        where,
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          avatarUrl: true,
          createdAt: true,
          updatedAt: true,
        },
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
      }),
      prisma.user.count({ where }),
    ]);

    return {
      data: users,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  },

  async updateRole(userId: string, role: UserRole) {
    const [user, roleRecord] = await Promise.all([
      prisma.user.findUnique({ where: { id: userId } }),
      prisma.role.findUnique({ where: { name: role } }),
    ]);
    if (!user) throw new Error("User not found");
    if (!roleRecord) throw new Error(`Role "${role}" not found in roles table`);

    const updated = await prisma.$transaction(async (tx) => {
      const updatedUser = await tx.user.update({
        where: { id: userId },
        data: { role },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          avatarUrl: true,
          createdAt: true,
          updatedAt: true,
        },
      });

      // Sync model_has_roles: remove old role assignments, assign new role
      await tx.modelHasRole.deleteMany({ where: { userId } });
      await tx.modelHasRole.create({ data: { userId, roleId: roleRecord.id } });

      return updatedUser;
    });

    return updated;
  },

  /** For the command line: makes, promotes or resets an account. The caller shows the password once. */
  async setAccount(email: string, givenRole?: UserRole, name?: string) {
    if (email === DEMO_EMAIL) throw new Error("The shared demo account stays read-only, without a password");
    const existing = await prisma.user.findUnique({ where: { email } });
    if (!existing && !givenRole) throw new Error(`No account ${email}. To make it, add a role: ${email} ADMIN`);

    const password = randomBytes(18).toString("base64url");
    const hash = await bcrypt.hash(password, 12);
    const user = existing ?? (await prisma.user.create({ data: { email, name: name ?? defaultName(email), password: hash } }));
    // The role first: if it fails, the old password still works.
    const { role } = await userService.updateRole(user.id, givenRole ?? user.role);
    await prisma.user.update({ where: { id: user.id }, data: { password: hash, ...(name && { name, nameIsOwn: true }) } });
    return { created: !existing, role, password };
  },

  async delete(userId: string, requestingUserId: string) {
    if (userId === requestingUserId) {
      throw new Error("Cannot delete your own account");
    }

    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new Error("User not found");

    await prisma.user.delete({ where: { id: userId } });
  },
};
