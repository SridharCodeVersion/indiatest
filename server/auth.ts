import type { Request, Response, NextFunction } from "express";
import { queryOne } from "./db";
import crypto from "crypto";

export interface AuthUser {
  id: number;
  username: string;
  email: string;
  completedTrades: number;
  successRate: number;
  trustScore: string;
  rating: number;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export function hashPassword(password: string): string {
  return crypto.createHash("sha256").update(password + "bk_salt_2024").digest("hex");
}

export function generateToken(): string {
  return crypto.randomBytes(32).toString("hex");
}

export async function requireAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  const authHeader = req.headers.authorization;
  const token = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : null;

  if (!token) {
    res.status(401).json({ message: "Unauthorized" });
    return;
  }

  const session = await queryOne<{ user_id: number; expires_at: Date }>(
    "SELECT user_id, expires_at FROM sessions WHERE token = $1",
    [token]
  );

  if (!session || new Date(session.expires_at) < new Date()) {
    res.status(401).json({ message: "Session expired" });
    return;
  }

  const user = await queryOne<{
    id: number;
    username: string;
    email: string;
    completed_trades: number;
    success_rate: number;
    trust_score: string;
    rating: number;
  }>("SELECT id, username, email, completed_trades, success_rate, trust_score, rating FROM users WHERE id = $1", [
    session.user_id,
  ]);

  if (!user) {
    res.status(401).json({ message: "User not found" });
    return;
  }

  req.user = {
    id: user.id,
    username: user.username,
    email: user.email,
    completedTrades: user.completed_trades,
    successRate: parseFloat(user.success_rate as unknown as string),
    trustScore: user.trust_score,
    rating: parseFloat(user.rating as unknown as string),
  };

  next();
}
