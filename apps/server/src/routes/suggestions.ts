import { Router } from "express";
import { prisma } from "@ai-assess/db";
import { authMiddleware, AuthRequest } from "../middleware/auth";

const router: Router = Router();

router.post("/", authMiddleware, async (req: AuthRequest, res) => {
  try {
    const { title, description, sampleInput, sampleOutput, interviewContext, notes } = req.body;
    if (!title || !description) {
      return res.status(400).json({ success: false, error: "title and description required" });
    }

    const suggestion = await prisma.challengeSuggestion.create({
      data: {
        userId: req.user!.id,
        title,
        description,
        sampleInput,
        sampleOutput,
        interviewContext,
        notes,
      },
    });

    res.json({ success: true, data: suggestion });
  } catch (error) {
    console.error("Error creating suggestion:", error);
    res.status(500).json({ success: false, error: "Failed to submit suggestion" });
  }
});

router.get("/", authMiddleware, async (req: AuthRequest, res) => {
  try {
    if (req.user!.role !== "recruiter") {
      return res.status(403).json({ success: false, error: "Recruiter access required" });
    }

    const suggestions = await prisma.challengeSuggestion.findMany({
      include: { author: true },
      orderBy: { createdAt: "desc" },
    });

    res.json({ success: true, data: suggestions });
  } catch (error) {
    console.error("Error fetching suggestions:", error);
    res.status(500).json({ success: false, error: "Failed to load suggestions" });
  }
});

router.post("/:id/review", authMiddleware, async (req: AuthRequest, res) => {
  try {
    if (req.user!.role !== "recruiter") {
      return res.status(403).json({ success: false, error: "Recruiter access required" });
    }

    const { status, reviewerNotes, createChallenge } = req.body;
    if (!["approved", "rejected"].includes(status)) {
      return res.status(400).json({ success: false, error: "Invalid status" });
    }

    const suggestionId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const suggestion = await prisma.challengeSuggestion.findUnique({
      where: { id: suggestionId },
    });
    if (!suggestion) {
      return res.status(404).json({ success: false, error: "Suggestion not found" });
    }

    let challengeId = suggestion.challengeId;

    if (status === "approved" && createChallenge) {
      const challenge = await prisma.challenge.create({
        data: {
          title: suggestion.title,
          slug: `${suggestion.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${Date.now()}`,
          description: suggestion.description,
          starterCode: "// Add starter code before publishing this challenge",
          language: "javascript",
          difficulty: "medium",
          category: "community",
          benchmarkConfig: {
            entryFile: "index.js",
            testCommand: "node index.js",
            timeLimitMs: 120000,
            qualityWeight: 0.6,
            speedWeight: 0.2,
            efficiencyWeight: 0.2,
          },
        },
      });
      challengeId = challenge.id;
    }

    const reviewed = await prisma.challengeSuggestion.update({
      where: { id: suggestion.id },
      data: {
        status,
        reviewerNotes,
        reviewerId: req.user!.id,
        reviewedAt: new Date(),
        challengeId,
      },
      include: { author: true },
    });

    res.json({ success: true, data: reviewed });
  } catch (error) {
    console.error("Error reviewing suggestion:", error);
    res.status(500).json({ success: false, error: "Failed to review suggestion" });
  }
});

export default router;
