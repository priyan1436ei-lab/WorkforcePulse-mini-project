import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { createApp } from '../src/app';
import { seedDatabase } from '../src/scripts/seed';

let mongod: MongoMemoryServer;
const app = createApp();

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
  await seedDatabase(true);
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongod.stop();
});

describe('WorkforcePulse API Integration & RBAC', () => {
  it('authenticates Staff, Manager, and Admin and enforces RBAC', async () => {
    const staffAgent = request.agent(app);
    const loginRes = await staffAgent
      .post('/api/v1/auth/login')
      .send({ email: 'staff1@workforcepulse.demo', password: 'Demo@1234' });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.user.role).toBe('STAFF');

    // Staff cannot access manager/admin endpoints
    const forbidden = await staffAgent.get('/api/v1/approvals/pending');
    expect(forbidden.status).toBe(403);

    const adminForbidden = await staffAgent.get('/api/v1/admin/audit-logs');
    expect(adminForbidden.status).toBe(403);
  });

  it('submits leave, prevents overlapping leave, and executes sequential 2-stage approval', async () => {
    const staffAgent = request.agent(app);
    await staffAgent
      .post('/api/v1/auth/login')
      .send({ email: 'staff2@workforcepulse.demo', password: 'Demo@1234' });

    const submitRes = await staffAgent.post('/api/v1/leaves').send({
      leaveType: 'Annual Leave',
      startDate: '2026-12-29',
      endDate: '2026-12-29',
      reason: 'Personal appointment',
    });
    expect(submitRes.status).toBe(201);
    const leaveId = submitRes.body.data._id;

    // Duplicate/overlapping leave should fail with 409
    const dupRes = await staffAgent.post('/api/v1/leaves').send({
      leaveType: 'Annual Leave',
      startDate: '2026-12-29',
      endDate: '2026-12-29',
      reason: 'Duplicate',
    });
    expect(dupRes.status).toBe(409);

    // Stage 1: Manager approval
    const mgrAgent = request.agent(app);
    await mgrAgent
      .post('/api/v1/auth/login')
      .send({ email: 'manager2@workforcepulse.demo', password: 'Demo@1234' });

    const stage1 = await mgrAgent
      .post(`/api/v1/approvals/${leaveId}/approve`)
      .send({ comment: 'Stage 1 approved' });
    expect(stage1.status).toBe(200);
    expect(stage1.body.data.status).toBe('PENDING');
    expect(stage1.body.data.currentStage).toBe(2);

    // Stage 2: Admin final approval
    const adminAgent = request.agent(app);
    await adminAgent
      .post('/api/v1/auth/login')
      .send({ email: 'admin@workforcepulse.demo', password: 'Demo@1234' });

    const stage2 = await adminAgent
      .post(`/api/v1/approvals/${leaveId}/approve`)
      .send({ comment: 'Final approval' });
    expect(stage2.status).toBe(200);
    expect(stage2.body.data.status).toBe('APPROVED');
  });

  it('computes workforce coverage, recommendations, and what-if simulation', async () => {
    const mgrAgent = request.agent(app);
    await mgrAgent
      .post('/api/v1/auth/login')
      .send({ email: 'manager2@workforcepulse.demo', password: 'Demo@1234' });

    const cov = await mgrAgent.get('/api/v1/workforce/coverage');
    expect(cov.status).toBe(200);
    expect(cov.body.data).toHaveProperty('overallCoveragePercentage');

    const rec = await mgrAgent.post('/api/v1/workforce/recommend').send({});
    expect(rec.status).toBe(200);
    expect(Array.isArray(rec.body.data)).toBe(true);

    const sim = await mgrAgent.post('/api/v1/workforce/simulate').send({ leaveRequestIds: [] });
    expect(sim.status).toBe(200);
    expect(sim.body.data).toHaveProperty('beforeLeave');
  });
});
