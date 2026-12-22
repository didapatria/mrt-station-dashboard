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

/** The name of an account that got none. */
export const defaultName = (email: string) => email.split("@")[0];

/** A copy of the Google picture as a data URL, like an upload; null when there is none to be had. */
async function copyGooglePicture(picture?: string): Promise<string | null> {
  if (!picture) return null;
  try {
    const url = new URL(picture);
    if (url.protocol !== "https:" || !url.hostname.endsWith(".googleusercontent.com")) throw new Error("unexpected host");
    const res = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(5000) });
    const type = res.headers.get("content-type")?.split(";")[0] ?? "";
    if (!res.ok || !/^image\/(jpeg|png|webp|gif)$/.test(type)) throw new Error(`answer ${res.status} ${type}`);
    const image = Buffer.from(await res.arrayBuffer());
    if (image.length > 200 * 1024) throw new Error("too large");
    return `data:${type};base64,${image.toString("base64")}`;
  } catch (error) {
    // The sign-in goes on without it, and the next one tries again.
    console.warn("Google picture not copied:", error instanceof Error ? error.message : error);
    return null;
  }
}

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
        avatarUrl: user.avatarUrl,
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

  async updateName(userId: string, name: string) {
    return prisma.user.update({
      where: { id: userId },
      data: { name, nameIsOwn: true },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        createdAt: true,
        avatarUrl: true,
      },
    });
  },

  async updateAvatar(userId: string, avatarUrl: string) {
    const user = await prisma.user.update({
      where: { id: userId },
      data: { avatarUrl, avatarFromGoogle: false },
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

    const { email, picture } = payload;
    const name = payload.name?.trim();

    let user = await prisma.user.findUnique({
      where: { email },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        createdAt: true,
        avatarUrl: true,
        avatarFromGoogle: true,
        nameIsOwn: true,
      },
    });

    if (!user) {
      if (!accessOptions().registration) throw new RegistrationClosedError("Registration is closed");

      const randomPassword = crypto.randomBytes(32).toString("hex");
      const hashedPassword = await bcrypt.hash(randomPassword, 12);

      user = await prisma.user.create({
        data: {
          name: name || defaultName(email),
          email,
          password: hashedPassword,
          role: LOWEST_ROLE,
          avatarUrl: await copyGooglePicture(picture),
          avatarFromGoogle: true,
        },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          createdAt: true,
          avatarUrl: true,
          avatarFromGoogle: true,
          nameIsOwn: true,
        },
      });

      await assignRole(user.id, user.role);
    } else {
      const data: { name?: string; avatarUrl?: string; avatarFromGoogle?: boolean } = {};
      if (name && !user.nameIsOwn && (!user.name.trim() || user.name === defaultName(user.email))) data.name = name;
      if (!user.avatarUrl || user.avatarFromGoogle) {
        const copy = await copyGooglePicture(picture);
        if (copy) Object.assign(data, { avatarUrl: copy, avatarFromGoogle: true });
      }
      if (Object.keys(data).length > 0) {
        await prisma.user.update({ where: { id: user.id }, data });
        user = { ...user, ...data };
      }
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
