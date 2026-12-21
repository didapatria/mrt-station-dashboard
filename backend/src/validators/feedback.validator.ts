import { z } from "zod";

export const createFeedbackSchema = z.object({
  rating: z.number().int().min(1).max(5),
  category: z.enum(["general", "bug", "feature", "ux"]),
  message: z.string().trim().min(1).max(2000),
});
