import express from "express";
import cors from "cors";
import authRoutes from "./routes/auth";
import challengeRoutes from "./routes/challenges";
import configRoutes from "./routes/config";
import profileRoutes from "./routes/profile";
import sessionRoutes from "./routes/session";
import suggestionRoutes from "./routes/suggestions";

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors({ origin: process.env.FRONTEND_URL || "http://localhost:3000" }));
app.use(express.json({ limit: "5mb" }));

app.get("/health", (_req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

app.use("/api/auth", authRoutes);
app.use("/api/config", configRoutes);
app.use("/api/challenges", challengeRoutes);
app.use("/api/profile", profileRoutes);
app.use("/api/session", sessionRoutes);
app.use("/api/suggestions", suggestionRoutes);

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
