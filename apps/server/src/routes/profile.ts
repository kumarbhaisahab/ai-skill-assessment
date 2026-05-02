import { Router } from "express";
import { authMiddleware } from "../middleware/auth";
import { profileService } from "../services/profile";

const router: Router = Router();

router.get("/leaderboard", authMiddleware, async (_req, res) => {
  try {
    const data = await profileService.getLeaderboard();
    res.json({ success: true, data });
  } catch (error) {
    console.error("Error loading leaderboard:", error);
    res.status(500).json({ success: false, error: "Failed to load leaderboard" });
  }
});

router.get("/:username", authMiddleware, async (req, res) => {
  try {
    const username = Array.isArray(req.params.username)
      ? req.params.username[0]
      : req.params.username;
    const data = await profileService.getProfileByUsername(username);
    if (!data) {
      return res.status(404).json({ success: false, error: "Profile not found" });
    }
    res.json({ success: true, data });
  } catch (error) {
    console.error("Error loading profile:", error);
    res.status(500).json({ success: false, error: "Failed to load profile" });
  }
});

export default router;
