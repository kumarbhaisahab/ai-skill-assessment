import { Router, Response } from "express";
import { authMiddleware, AuthRequest } from "../middleware/auth";
import { sessionService } from "../services/session";
import { llmService } from "../services/llm";

const router: Router = Router();

router.post("/start", authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { challengeId, selectedModel } = req.body;
    if (!challengeId) {
      return res.status(400).json({ success: false, error: "challengeId required" });
    }
    const session = await sessionService.startSession(
      req.user!.id,
      challengeId,
      selectedModel
    );
    res.json({ success: true, data: session });
  } catch (error) {
    console.error("Error starting session:", error);
    res.status(500).json({ success: false, error: "Failed to start session" });
  }
});

router.post("/:id/model", authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const sessionId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const { selectedModel } = req.body;
    if (!selectedModel) {
      return res.status(400).json({ success: false, error: "selectedModel required" });
    }

    const session = await sessionService.updateSessionModel(sessionId, selectedModel);
    res.json({ success: true, data: session });
  } catch (error) {
    console.error("Error updating session model:", error);
    res.status(500).json({ success: false, error: "Failed to update model" });
  }
});

router.post("/:id/execute", authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const sessionId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const { command, workspaceFiles } = req.body;
    if (!command) {
      return res.status(400).json({ success: false, error: "command required" });
    }
    const result = await sessionService.executeCommand(sessionId, command, workspaceFiles);
    res.json({ success: true, data: result });
  } catch (error) {
    console.error("Error executing command:", error);
    res.status(500).json({ success: false, error: "Execution failed" });
  }
});

router.get("/:id/files", authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const sessionId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const files = await sessionService.getWorkspaceFiles(sessionId);
    res.json({ success: true, data: files });
  } catch (error) {
    console.error("Error fetching workspace files:", error);
    res.status(500).json({ success: false, error: "Failed to fetch workspace files" });
  }
});

router.put("/:id/files", authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const sessionId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const { files } = req.body as { files?: Array<{ path: string; content: string }> };
    if (!files || !Array.isArray(files)) {
      return res.status(400).json({ success: false, error: "files required" });
    }

    await sessionService.syncWorkspaceFiles(sessionId, files);
    res.json({ success: true });
  } catch (error) {
    console.error("Error syncing workspace files:", error);
    res.status(500).json({ success: false, error: "Failed to sync workspace files" });
  }
});

router.post("/:id/evaluate", authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const sessionId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const { code, filename } = req.body;
    if (!code) {
      return res.status(400).json({ success: false, error: "code required" });
    }

    const result = await sessionService.evaluateSubmission(sessionId, code, filename);
    res.json({ success: true, data: result });
  } catch (error) {
    console.error("Error evaluating submission:", error);
    res.status(500).json({ success: false, error: "Evaluation failed" });
  }
});

router.post("/:id/prompt", authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const sessionId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const { prompt, context, model } = req.body;
    if (!prompt) {
      return res.status(400).json({ success: false, error: "prompt required" });
    }

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");

    let fullResponse = "";

    for await (const chunk of llmService.streamResponse(prompt, context, model)) {
      fullResponse += chunk;
      res.write(`data: ${JSON.stringify({ content: chunk })}\n\n`);
    }

    res.write(`data: [DONE]\n\n`);
    res.end();

    await sessionService.recordPromptUsage(sessionId, prompt, fullResponse, model);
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
    const sessionId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const { code, filename } = req.body;
    const snapshot = await sessionService.saveCodeSnapshot(
      sessionId,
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
    const sessionId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const session = await sessionService.endSession(sessionId);
    res.json({ success: true, data: session });
  } catch (error) {
    console.error("Error ending session:", error);
    res.status(500).json({ success: false, error: "Failed to end session" });
  }
});

router.get("/:id", authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const sessionId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const session = await sessionService.getSession(sessionId);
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
