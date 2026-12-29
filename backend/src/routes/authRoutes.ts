import { Router, Response } from 'express';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { User } from '../models/User';
import { env } from '../config/env';
import { authenticate, AuthRequest } from '../middleware/auth';
import { validateBody } from '../middleware/validate';
import { recordAuditLog } from '../utils/audit';

const router = Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many login attempts, please try again later.' },
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});

router.post('/login', loginLimiter, validateBody(loginSchema), async (req, res: Response) => {
  const { email, password } = req.body as z.infer<typeof loginSchema>;
  const user = await User.findOne({ email: email.toLowerCase() }).select('+passwordHash').populate('departmentId', 'name code');

  if (!user || !user.isActive) {
    res.status(401).json({ success: false, message: 'Invalid email or password' });
    return;
  }

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    res.status(401).json({ success: false, message: 'Invalid email or password' });
    return;
  }

  const token = jwt.sign({ userId: user._id.toString() }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn as jwt.SignOptions['expiresIn'],
  });

  res.cookie(env.cookieName, token, {
    httpOnly: true,
    secure: env.nodeEnv === 'production',
    sameSite: 'lax',
    maxAge: 8 * 60 * 60 * 1000,
  });

  await recordAuditLog({
    actor: {
      id: user._id.toString(),
      employeeId: user.employeeId,
      name: user.name,
      email: user.email,
      role: user.role,
      departmentId: (user.departmentId as { _id: { toString(): string } })._id.toString(),
    },
    action: 'AUTH_LOGIN',
    resourceType: 'User',
    resourceId: user._id.toString(),
    ipAddress: req.ip,
  });

  res.json({
    success: true,
    user: {
      id: user._id,
      employeeId: user.employeeId,
      name: user.name,
      email: user.email,
      role: user.role,
      department: user.departmentId,
      weeklyCapacityHours: user.weeklyCapacityHours,
    },
  });
});

router.post('/logout', authenticate, async (req: AuthRequest, res: Response) => {
  await recordAuditLog({
    actor: req.user,
    action: 'AUTH_LOGOUT',
    resourceType: 'User',
    resourceId: req.user?.id,
    ipAddress: req.ip,
  });
  res.clearCookie(env.cookieName);
  res.json({ success: true, message: 'Logged out successfully' });
});

router.get('/me', authenticate, async (req: AuthRequest, res: Response) => {
  const user = await User.findById(req.user!.id)
    .populate('departmentId', 'name code')
    .populate('skills', 'name code')
    .lean();

  if (!user) {
    res.status(404).json({ success: false, message: 'User not found' });
    return;
  }

  res.json({
    success: true,
    user: {
      id: user._id,
      employeeId: user.employeeId,
      name: user.name,
      email: user.email,
      role: user.role,
      department: user.departmentId,
      skills: user.skills,
      weeklyCapacityHours: user.weeklyCapacityHours,
      isActive: user.isActive,
    },
  });
});

export default router;
