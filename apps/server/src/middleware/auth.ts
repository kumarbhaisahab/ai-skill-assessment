import { Request, Response, NextFunction } from "express";
import { auth } from "../config/firebase";
import { prisma } from "@ai-assess/db";

function isPrismaKnownRequestError(
  error: unknown
): error is { code: string } {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    typeof (error as { code?: unknown }).code === "string"
  );
}

function slugifyUsername(email: string, fallback: string) {
  const base = email
    .split("@")[0]
    ?.toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  return base || `user-${fallback.slice(0, 8).toLowerCase()}`;
}

async function createUniqueUsername(email: string, firebaseUid: string) {
  const base = slugifyUsername(email, firebaseUid);

  for (let suffix = 0; suffix < 1000; suffix += 1) {
    const username = suffix === 0 ? base : `${base}-${suffix}`;
    const existing = await prisma.user.findUnique({ where: { username } });
    if (!existing) return username;
  }

  return `${base}-${Date.now()}`;
}

export interface AuthRequest extends Request {
  user?: {
    id: string;
    firebaseUid: string;
    email: string;
    username: string;
    role: "candidate" | "recruiter";
  };
}

export async function authMiddleware(
  req: AuthRequest,
  res: Response,
  next: NextFunction
) {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Missing authorization token" });
  }

  const token = header.split("Bearer ")[1];
  const devBypassToken = process.env.DEV_AUTH_BYPASS_TOKEN;

  if (devBypassToken && token === devBypassToken) {
    const overrideEmail = req.headers["x-dev-auth-email"];
    const overrideRole = req.headers["x-dev-auth-role"];
    const emailHeader = Array.isArray(overrideEmail) ? overrideEmail[0] : overrideEmail;
    const roleHeader = Array.isArray(overrideRole) ? overrideRole[0] : overrideRole;
    const email = emailHeader || process.env.DEV_AUTH_EMAIL || "dev-candidate@example.com";
    const role = ((roleHeader || process.env.DEV_AUTH_ROLE || "candidate") as "candidate" | "recruiter");
    const emailSlug = email
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
    const firebaseUid = `dev-${role}-${emailSlug}`;
    const username = await createUniqueUsername(email, firebaseUid);

    let user =
      (await prisma.user.findUnique({
        where: { firebaseUid },
      })) ||
      (await prisma.user.findUnique({
        where: { email },
      }));

    if (!user) {
      user = await prisma.user.create({
        data: {
          firebaseUid,
          email,
          username,
          displayName: email.split("@")[0],
          role,
        },
      });
    } else {
      user = await prisma.user.update({
        where: { id: user.id },
        data: { role, email, firebaseUid },
      });
    }

    req.user = {
      id: user.id,
      firebaseUid: user.firebaseUid,
      email: user.email,
      username: user.username,
      role: user.role as "candidate" | "recruiter",
    };

    return next();
  }

  try {
    const decoded = await auth.verifyIdToken(token);

    const email = decoded.email || `${decoded.uid}@local.invalid`;
    let user = await prisma.user.findUnique({
      where: { firebaseUid: decoded.uid },
    });

    if (!user) {
      const username = await createUniqueUsername(email, decoded.uid);

      try {
        user = await prisma.user.create({
          data: {
            firebaseUid: decoded.uid,
            email,
            username,
            displayName: decoded.name || email.split("@")[0],
          },
        });
      } catch (error) {
        if (isPrismaKnownRequestError(error) && error.code === "P2002") {
          user =
            (await prisma.user.findUnique({
              where: { firebaseUid: decoded.uid },
            })) ||
            (await prisma.user.findUnique({
              where: { email },
            }));

          if (user && user.firebaseUid !== decoded.uid) {
            user = await prisma.user.update({
              where: { id: user.id },
              data: {
                firebaseUid: decoded.uid,
                email,
                displayName: decoded.name || user.displayName || email.split("@")[0],
              },
            });
          }
        } else {
          throw error;
        }
      }
    } else {
      user = await prisma.user.update({
        where: { id: user.id },
        data: {
          email,
          displayName: decoded.name || user.displayName || email.split("@")[0],
        },
      });
    }

    if (!user) {
      throw new Error("Failed to load or create authenticated user");
    }

    req.user = {
      id: user.id,
      firebaseUid: user.firebaseUid,
      email: user.email,
      username: user.username,
      role: user.role as "candidate" | "recruiter",
    };

    next();
  } catch (error) {
    console.error("Auth error:", error);
    return res.status(401).json({ error: "Invalid token" });
  }
}
