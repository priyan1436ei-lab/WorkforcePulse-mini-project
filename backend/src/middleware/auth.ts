import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { User, UserRole } from '../models/User';

export interface AuthUser {
  id: string;
  employeeId: string;
  name: string;
  email: string;
  role: UserRole;
  departmentId: string;
}

export interface AuthRequest extends Request {
  user?: AuthUser;
}

export async function authenticate(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const token =
      req.cookies?.[env.cookieName] ||
      (req.headers.authorization?.startsWith('Bearer ')
        ? req.headers.authorization.slice(7)
        : undefined);

    if (!token) {
      res.status(401).json({ success: false, message: 'Authentication required' });
      return;
    }

    const decoded = jwt.verify(token, env.jwtSecret) as { userId: string };
    const user = await User.findById(decoded.userId).lean();

    if (!user || !user.isActive) {
      res.status(401).json({ success: false, message: 'Invalid or inactive user session' });
      return;
    }

    req.user = {
      id: user._id.toString(),
      employeeId: user.employeeId,
      name: user.name,
      email: user.email,
      role: user.role,
      departmentId: user.departmentId.toString(),
    };
    next();
  } catch {
    res.status(401).json({ success: false, message: 'Session expired or invalid token' });
  }
}

export function authorizeRoles(...roles: UserRole[]) {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Authentication required' });
      return;
    }
    if (!roles.includes(req.user.role)) {
      res.status(403).json({
        success: false,
        message: 'Forbidden: insufficient permissions for this resource',
      });
      return;
    }
    next();
  };
}

export function enforceDepartmentScope(req: AuthRequest, targetDepartmentId: string): boolean {
  if (!req.user) return false;
  if (req.user.role === 'ADMIN') return true;
  return req.user.departmentId === targetDepartmentId;
}
