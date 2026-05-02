import { Router } from "express";
import { prisma } from "@ai-assess/db";
import { authMiddleware } from "../middleware/auth";

const router: Router = Router();

router.get("/", authMiddleware, async (_req, res) => {
  try {
    const challenges = await prisma.challenge.findMany({
      orderBy: { createdAt: "asc" },
    });
    res.json({ success: true, data: challenges });
  } catch (error) {
    console.error("Error fetching challenges:", error);
    res.status(500).json({ success: false, error: "Failed to fetch challenges" });
  }
});

router.get("/:id", authMiddleware, async (req, res) => {
  try {
    const challengeId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const challenge = await prisma.challenge.findUnique({
      where: { id: challengeId },
    });
    if (!challenge) {
      return res.status(404).json({ success: false, error: "Challenge not found" });
    }
    res.json({ success: true, data: challenge });
  } catch (error) {
    console.error("Error fetching challenge:", error);
    res.status(500).json({ success: false, error: "Failed to fetch challenge" });
  }
});

export default router;
