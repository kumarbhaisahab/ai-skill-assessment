import { Router } from "express";
import { authMiddleware, AuthRequest } from "../middleware/auth";
import { getSelectableModels } from "../services/models";

const router: Router = Router();

router.get("/models", authMiddleware, (_req, res) => {
  res.json({ success: true, data: getSelectableModels() });
});

router.get("/openrouter-key", authMiddleware, async (req: AuthRequest, res) => {
  try {
    if (req.user?.role !== "recruiter") {
      return res.status(403).json({ success: false, error: "Recruiter access required" });
    }

    const apiKey = process.env.OPENROUTER_API_KEY;
    if (!apiKey) {
      return res.status(500).json({ success: false, error: "OpenRouter key not configured" });
    }

    const response = await fetch("https://openrouter.ai/api/v1/key", {
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
    });

    const payload = await response.json().catch(() => null);
    if (!response.ok) {
      return res.status(response.status).json({
        success: false,
        error: "Failed to load OpenRouter key status",
        details: payload,
      });
    }

    res.json({ success: true, data: payload?.data ?? payload });
  } catch (error) {
    console.error("Error loading OpenRouter key status:", error);
    res.status(500).json({ success: false, error: "Failed to load OpenRouter key status" });
  }
});

export default router;
