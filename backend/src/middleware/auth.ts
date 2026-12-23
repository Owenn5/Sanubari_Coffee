import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";

export type UserRole = "CUSTOMER" | "EMPLOYEE" | "ADMIN";

export interface AuthRequest extends Request {
  userId?: string;
  userRole?: UserRole;
}

const JWT_SECRET = process.env.JWT_SECRET || "sanubari-coffee-dev-secret";

export function signToken(userId: string, role: UserRole = "CUSTOMER"): string {
  return jwt.sign({ sub: userId, role }, JWT_SECRET, { expiresIn: "30d" });
}

export function requireAuth(
  req: AuthRequest,
  res: Response,
  next: NextFunction
) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) {
    res.status(401).json({ error: "Authorization token required" });
    return;
  }

  const token = header.slice(7);
  try {
    const payload = jwt.verify(token, JWT_SECRET) as { sub: string; role?: UserRole };
    req.userId = payload.sub;
    req.userRole = payload.role ?? "CUSTOMER";
    next();
  } catch {
    res.status(401).json({ error: "Invalid or expired token" });
  }
}

export function requireStaff(
  req: AuthRequest,
  res: Response,
  next: NextFunction
) {
  requireAuth(req, res, () => {
    if (req.userRole !== "ADMIN" && req.userRole !== "EMPLOYEE") {
      res.status(403).json({ error: "Akses khusus Kasir / Admin" });
      return;
    }
    next();
  });
}

export function requireAdmin(
  req: AuthRequest,
  res: Response,
  next: NextFunction
) {
  requireAuth(req, res, () => {
    if (req.userRole !== "ADMIN") {
      res.status(403).json({ error: "Akses khusus Admin" });
      return;
    }
    next();
  });
}
