import bcrypt from "bcryptjs";
import crypto from "crypto";
import { prisma } from "../config/prisma";
import { OAuth2Client } from "google-auth-library";
import { MIN_PASSWORD_LENGTH, RegisterInput, LoginInput } from "../validators/auth.validator";
import { signToken } from "../config/jwt";
import { permissionService } from "./permission.service";

let googleClient: OAuth2Client | null = null;

function getGoogleClient() {
  if (!googleClient) {
    googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);
  }
  return googleClient;
}

const LOWEST_ROLE = "VIEWER";

// Every other error of a sign-in is a fault of ours: the client gets a general text, the log the details.
export class InvalidCredentialsError extends Error {}

// Compared when the address is unknown, so that the answer takes as long as for a known one.
const NO_ACCOUNT_HASH = bcrypt.hashSync(crypto.randomBytes(16).toString("hex"), 12);

export class RegistrationClosedError extends Error {}

export const DEMO_EMAIL = "demo@example.com";

/** In production both are off until they are switched on. */
export const accessOptions = () => ({
  registration: process.env.NODE_ENV !== "production" || process.env.REGISTRATION === "open",
  demo: process.env.DEMO_LOGIN === "true",
  /** Public by design: every page with the button shows it. */
  googleClientId: process.env.GOOGLE_CLIENT_ID || null,
});

export const authService = {
  async register(input: RegisterInput) {
    if (!accessOptions().registration) throw new RegistrationClosedError("Registration is closed");

    const existingUser = await prisma.user.findUnique({
      where: { email: input.email },
    });

    if (existingUser) {
      throw new Error("Email already registered");
    }

    const hashedPassword = await bcrypt.hash(input.password, 12);

    const user = await prisma.user.create({
      data: {
        name: input.name,
        email: input.email,
        password: hashedPassword,
        role: LOWEST_ROLE,
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        createdAt: true,
      },
    });

    await assignRole(user.id, user.role);

    const token = signToken({ userId: user.id, email: user.email });
    const permissions = await permissionService.getPermissionsForUser(user.id);

    return { user, token, permissions };
  },

  async login(input: LoginInput) {
    const user = await prisma.user.findUnique({
      where: { email: input.email },
    });

    const isPasswordValid = await bcrypt.compare(input.password, user?.password ?? NO_ACCOUNT_HASH);

    if (!user || !isPasswordValid) {
      throw new InvalidCredentialsError(user ? "wrong password" : "unknown address");
    }

    // Locks every account that still has a published default password: all of them were shorter.
    if (input.password.length < MIN_PASSWORD_LENGTH) {
      throw new InvalidCredentialsError(`user ${user.id} needs a new password: npm run account -- <email>`);
    }

    const token = signToken({ userId: user.id, email: user.email });
    const permissions = await permissionService.getPermissionsForUser(user.id);

    return {
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        createdAt: user.createdAt,
      },
      token,
      permissions,
    };
  },

  async demoLogin() {
    const user = await prisma.user.findUniqueOrThrow({
      where: { email: DEMO_EMAIL },
      select: { id: true, name: true, email: true, role: true, createdAt: true },
    });
    const token = signToken({ userId: user.id, email: user.email, demo: true });
    const permissions = await permissionService.getPermissionsForUser(user.id);
    return { user, token, permissions };
  },

  async changePassword(
    userId: string,
    currentPassword: string,
    newPassword: string,
  ) {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new Error("User not found");

    const isValid = await bcrypt.compare(currentPassword, user.password);
    if (!isValid) throw new Error("Current password is incorrect");

    const hashedPassword = await bcrypt.hash(newPassword, 12);
    await prisma.user.update({
      where: { id: userId },
      data: { password: hashedPassword },
    });
  },

  async getProfile(userId: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        createdAt: true,
        avatarUrl: true,
      },
    });

    if (!user) {
      throw new Error("User not found");
    }

    return user;
  },

  async updateAvatar(userId: string, avatarUrl: string) {
    const user = await prisma.user.update({
      where: { id: userId },
      data: { avatarUrl },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        createdAt: true,
        avatarUrl: true,
      },
    });
    return user;
  },

  async googleAuth(credential: string) {
    // Without an audience the library accepts a token made for any other app.
    const audience = process.env.GOOGLE_CLIENT_ID;
    if (!audience) throw new Error("Google sign-in is not configured");

    const ticket = await getGoogleClient().verifyIdToken({
      idToken: credential,
      audience,
    });

    const payload = ticket.getPayload();
    if (!payload?.email || !payload.email_verified) {
      throw new Error("Invalid Google token");
    }

    const { email, name, sub: googleId, picture } = payload;

    let user = await prisma.user.findUnique({
      where: { email },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        createdAt: true,
        password: true,
        avatarUrl: true,
      },
    });

    if (!user) {
      if (!accessOptions().registration) throw new RegistrationClosedError("Registration is closed");

      const randomPassword = crypto.randomBytes(32).toString("hex");
      const hashedPassword = await bcrypt.hash(randomPassword, 12);

      user = await prisma.user.create({
        data: {
          name: name || email.split("@")[0],
          email,
          password: hashedPassword,
          role: LOWEST_ROLE,
          avatarUrl: picture || null,
        },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          createdAt: true,
          password: true,
          avatarUrl: true,
        },
      });

      await assignRole(user.id, user.role);
    }

    const token = signToken({ userId: user.id, email: user.email });
    const permissions = await permissionService.getPermissionsForUser(user.id);

    return {
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        createdAt: user.createdAt,
        avatarUrl: user.avatarUrl,
      },
      token,
      permissions,
    };
  },
};

async function assignRole(userId: string, roleName: string) {
  const roleRecord = await prisma.role.findUnique({ where: { name: roleName } });
  if (!roleRecord) return; // roles table not yet seeded — skip silently
  await prisma.modelHasRole.upsert({
    where: { userId_roleId: { userId, roleId: roleRecord.id } },
    update: {},
    create: { userId, roleId: roleRecord.id },
  });
}
