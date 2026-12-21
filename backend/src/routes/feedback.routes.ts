import { Router } from "express";
import { feedbackController } from "../controllers/feedback.controller";
import { authMiddleware } from "../middlewares/auth.middleware";
import { adminMiddleware } from "../middlewares/admin.middleware";
import { validate } from "../middlewares/validate.middleware";
import { createFeedbackSchema } from "../validators/feedback.validator";

export const feedbackRouter = Router();

feedbackRouter.use(authMiddleware);

feedbackRouter.post("/", validate(createFeedbackSchema), feedbackController.create);
feedbackRouter.get("/", adminMiddleware, feedbackController.getAll);
