import { Router } from "express";
import { authMiddleware, AuthRequest } from "../middleware/auth";

const router: Router = Router();

router.get("/me", authMiddleware, (req: AuthRequest, res) => {
  res.json({ success: true, data: req.user });
});

export default router;
