import { Router, Response } from "express";
import { authMiddleware, AuthRequest } from "../middleware/auth";
import { sessionService } from "../services/session";
import { llmService } from "../services/llm";
import { prisma } from "@ai-assess/db";

const router = Router();

router.post("/start", authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { challengeId } = req.body;
    if (!challengeId) {
      return res.status(400).json({ success: false, error: "challengeId required" });
    }
    const session = await sessionService.startSession(req.user!.id, challengeId);
    res.json({ success: true, data: session });
  } catch (error) {
    console.error("Error starting session:", error);
    res.status(500).json({ success: false, error: "Failed to start session" });
  }
});

router.post("/:id/execute", authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { command } = req.body;
    if (!command) {
      return res.status(400).json({ success: false, error: "command required" });
    }
    const result = await sessionService.executeCommand(req.params.id, command);
    res.json({ success: true, data: result });
  } catch (error) {
    console.error("Error executing command:", error);
    res.status(500).json({ success: false, error: "Execution failed" });
  }
});

router.post("/:id/prompt", authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { prompt, context } = req.body;
    if (!prompt) {
      return res.status(400).json({ success: false, error: "prompt required" });
    }

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");

    let fullResponse = "";

    for await (const chunk of llmService.streamResponse(prompt, context)) {
      fullResponse += chunk;
      res.write(`data: ${JSON.stringify({ content: chunk })}\n\n`);
    }

    res.write(`data: [DONE]\n\n`);
    res.end();

    await prisma.promptLog.create({
      data: {
        sessionId: req.params.id,
        prompt,
        response: fullResponse,
      },
    });
  } catch (error) {
    console.error("Error with LLM prompt:", error);
    if (!res.headersSent) {
      res.status(500).json({ success: false, error: "LLM request failed" });
    } else {
      res.write(`data: ${JSON.stringify({ error: "Stream failed" })}\n\n`);
      res.end();
    }
  }
});

router.post("/:id/snapshot", authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { code, filename } = req.body;
    const snapshot = await sessionService.saveCodeSnapshot(
      req.params.id,
      code,
      filename || "index.js"
    );
    res.json({ success: true, data: snapshot });
  } catch (error) {
    console.error("Error saving snapshot:", error);
    res.status(500).json({ success: false, error: "Failed to save snapshot" });
  }
});

router.post("/:id/end", authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const session = await sessionService.endSession(req.params.id);
    res.json({ success: true, data: session });
  } catch (error) {
    console.error("Error ending session:", error);
    res.status(500).json({ success: false, error: "Failed to end session" });
  }
});

router.get("/:id", authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const session = await sessionService.getSession(req.params.id);
    if (!session) {
      return res.status(404).json({ success: false, error: "Session not found" });
    }
    res.json({ success: true, data: session });
  } catch (error) {
    console.error("Error fetching session:", error);
    res.status(500).json({ success: false, error: "Failed to fetch session" });
  }
});

router.get("/", authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const sessions =
      req.user!.role === "recruiter"
        ? await sessionService.getAllSessions()
        : await sessionService.getSessionsByUser(req.user!.id);
    res.json({ success: true, data: sessions });
  } catch (error) {
    console.error("Error fetching sessions:", error);
    res.status(500).json({ success: false, error: "Failed to fetch sessions" });
  }
});

export default router;
