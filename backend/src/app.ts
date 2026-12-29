import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { env } from './config/env';
import { errorHandler } from './middleware/errorHandler';
import authRoutes from './routes/authRoutes';
import leaveRoutes from './routes/leaveRoutes';
import approvalRoutes from './routes/approvalRoutes';
import { employeeRouter, departmentRouter, skillRouter } from './routes/orgRoutes';
import shiftRoutes from './routes/shiftRoutes';
import workforceRoutes from './routes/workforceRoutes';
import reportRoutes from './routes/reportRoutes';
import adminRoutes from './routes/adminRoutes';

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: env.frontendUrl,
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());

  app.get('/api/v1/health', (_req, res) => {
    res.json({ success: true, service: 'WorkforcePulse API', timestamp: new Date().toISOString() });
  });

  app.use('/api/v1/auth', authRoutes);
  app.use('/api/v1/leaves', leaveRoutes);
  app.use('/api/v1/approvals', approvalRoutes);
  app.use('/api/v1/employees', employeeRouter);
  app.use('/api/v1/departments', departmentRouter);
  app.use('/api/v1/skills', skillRouter);
  app.use('/api/v1/shifts', shiftRoutes);
  app.use('/api/v1/workforce', workforceRoutes);
  app.use('/api/v1/reports', reportRoutes);
  app.use('/api/v1/admin', adminRoutes);

  app.use(errorHandler);
  return app;
}
