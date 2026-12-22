import { Request, Response } from "express";
import { accessOptions, authService, InvalidCredentialsError, RegistrationClosedError } from "../services/auth.service";
import { AuthRequest } from "../types";

export const authController = {
  async register(req: Request, res: Response): Promise<void> {
    try {
      const result = await authService.register(req.body);
      res.status(201).json({
        success: true,
        message: "Registration successful",
        data: result,
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Registration failed";
      const status =
        error instanceof RegistrationClosedError ? 403 : message === "Email already registered" ? 409 : 500;
      res.status(status).json({ success: false, error: message });
    }
  },

  async login(req: Request, res: Response): Promise<void> {
    try {
      const result = await authService.login(req.body);
      res.json({
        success: true,
        message: "Login successful",
        data: result,
      });
    } catch (error) {
      console.error("Sign-in refused:", error instanceof Error ? error.message : error);
      if (error instanceof InvalidCredentialsError) {
        res.status(401).json({ success: false, error: "Invalid email or password" });
      } else {
        res.status(500).json({ success: false, error: "Sign-in is not available right now" });
      }
    }
  },

  async demoLogin(_req: Request, res: Response): Promise<void> {
    if (!accessOptions().demo) {
      res.status(404).json({ success: false, error: "The demo account is off" });
      return;
    }
    res.json({ success: true, data: await authService.demoLogin() });
  },

  async googleAuth(req: Request, res: Response): Promise<void> {
    try {
      const result = await authService.googleAuth(req.body.credential);
      res.json({
        success: true,
        message: "Google authentication successful",
        data: result,
      });
    } catch (error) {
      console.error("Google sign-in refused:", error instanceof Error ? error.message : error);
      if (error instanceof RegistrationClosedError) {
        res.status(403).json({ success: false, error: "There is no account for this Google address, and sign-up is closed." });
        return;
      }
      res.status(401).json({ success: false, error: "Google sign-in failed" });
    }
  },

  async changePassword(req: AuthRequest, res: Response): Promise<void> {
    try {
      const { currentPassword, newPassword } = req.body;
      await authService.changePassword(
        req.user!.userId,
        currentPassword,
        newPassword,
      );
      res.json({ success: true, message: "Password changed successfully" });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Failed to change password";
      const status = message === "Current password is incorrect" ? 400 : 500;
      res.status(status).json({ success: false, error: message });
    }
  },

  async getProfile(req: AuthRequest, res: Response): Promise<void> {
    try {
      const user = await authService.getProfile(req.user!.userId);
      res.json({ success: true, data: user });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Failed to get profile";
      res.status(404).json({ success: false, error: message });
    }
  },

  async updateProfile(req: AuthRequest, res: Response): Promise<void> {
    try {
      const user = await authService.updateName(req.user!.userId, req.body.name);
      res.json({ success: true, data: user });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Failed to update profile";
      res.status(500).json({ success: false, error: message });
    }
  },

  async updateAvatar(req: AuthRequest, res: Response): Promise<void> {
    try {
      const { avatarUrl } = req.body;
      if (!avatarUrl || typeof avatarUrl !== "string") {
        res
          .status(400)
          .json({ success: false, error: "avatarUrl is required" });
        return;
      }
      if (
        !avatarUrl.startsWith("data:image/") &&
        !avatarUrl.startsWith("http")
      ) {
        res
          .status(400)
          .json({ success: false, error: "Invalid avatar format" });
        return;
      }
      const user = await authService.updateAvatar(
        req.user!.userId,
        avatarUrl,
      );
      res.json({ success: true, data: user });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Failed to update avatar";
      res.status(500).json({ success: false, error: message });
    }
  },
};
