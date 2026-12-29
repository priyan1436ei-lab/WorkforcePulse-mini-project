import bcrypt from 'bcrypt';
import { connectDatabase, disconnectDatabase } from '../config/db';
import { Department } from '../models/Department';
import { Skill } from '../models/Skill';
import { User } from '../models/User';
import { LeavePolicy } from '../models/LeavePolicy';
import { LeaveBalance } from '../models/LeaveBalance';
import { LeaveRequest } from '../models/LeaveRequest';
import { ApprovalWorkflow } from '../models/ApprovalWorkflow';
import { Shift } from '../models/Shift';
import { ShiftAssignment } from '../models/ShiftAssignment';
import { StaffingRequirement } from '../models/StaffingRequirement';
import { SystemSetting } from '../models/SystemSetting';
import { buildShiftDateTimeRange, normalizeUtcDate } from '../utils/dateUtils';

export async function seedDatabase(force = false) {
  const existingUsers = await User.countDocuments();
  if (existingUsers > 0 && !force) {
    console.log('[Seed] Database already contains users. Skipping seed to preserve data.');
    return;
  }

  if (force) {
    await Promise.all([
      User.deleteMany({}),
      Department.deleteMany({}),
      Skill.deleteMany({}),
      LeavePolicy.deleteMany({}),
      LeaveBalance.deleteMany({}),
      LeaveRequest.deleteMany({}),
      ApprovalWorkflow.deleteMany({}),
      Shift.deleteMany({}),
      ShiftAssignment.deleteMany({}),
      StaffingRequirement.deleteMany({}),
      SystemSetting.deleteMany({}),
    ]);
  }

  const passwordHash = await bcrypt.hash('Demo@1234', 10);
  const year = new Date().getUTCFullYear();

  await SystemSetting.create({
    key: 'GLOBAL_SETTINGS',
    workingDays: [1, 2, 3, 4, 5],
    holidays: [],
    minRestHoursBetweenShifts: 11,
    maxWeeklyHoursDefault: 40,
    isDemonstrationConfig: true,
  });

  const skills = await Skill.insertMany([
    { name: 'Emergency Triage', code: 'TRIAGE', description: 'Critical care & triage' },
    { name: 'ICU Monitoring', code: 'ICU', description: 'Intensive care monitoring' },
    { name: 'Logistics Dispatch', code: 'DISPATCH', description: 'Fleet & supply dispatch' },
    { name: 'IT Incident Response', code: 'IT_OPS', description: '24/7 infrastructure support' },
  ]);

  const depts = await Department.insertMany([
    { name: 'Emergency Care', code: 'ER', description: '24/7 Emergency Department' },
    { name: 'Operations & Logistics', code: 'OPS', description: 'Supply chain and dispatch' },
    { name: 'IT Infrastructure', code: 'IT', description: 'Enterprise systems & support' },
  ]);

  await LeavePolicy.insertMany([
    {
      leaveType: 'Annual Leave',
      description: 'Demonstration annual paid leave',
      annualEntitlementDays: 20,
      requiresApproval: true,
      maxConsecutiveDays: 15,
      isDemonstrationPolicy: true,
    },
    {
      leaveType: 'Sick Leave',
      description: 'Demonstration medical/sick leave',
      annualEntitlementDays: 12,
      requiresApproval: true,
      maxConsecutiveDays: 10,
      isDemonstrationPolicy: true,
    },
  ]);

  await ApprovalWorkflow.create({
    name: 'Demonstration 2-Stage Workflow',
    isDefault: true,
    isDemonstration: true,
    stages: [
      { stageOrder: 1, stageName: 'Department Manager Review', approverRole: 'MANAGER', departmentScoped: true },
      { stageOrder: 2, stageName: 'Administrator Final Approval', approverRole: 'ADMIN', departmentScoped: false },
    ],
  });

  // 1 Admin
  const admin = await User.create({
    employeeId: 'ADM-001',
    name: 'Dr. Elena Vance',
    email: 'admin@workforcepulse.demo',
    passwordHash,
    role: 'ADMIN',
    departmentId: depts[0]._id,
    skills: skills.map((s) => s._id),
    weeklyCapacityHours: 40,
  });

  // 3 Department Managers
  const managers = await User.insertMany(
    depts.map((d, idx) => ({
      employeeId: `MGR-00${idx + 1}`,
      name: [`Marcus Chen`, `Priya Nair`, `David Miller`][idx],
      email: `manager${idx + 1}@workforcepulse.demo`,
      passwordHash,
      role: 'MANAGER',
      departmentId: d._id,
      skills: [skills[idx]._id, skills[3]._id],
      weeklyCapacityHours: 40,
    }))
  );

  for (let i = 0; i < depts.length; i++) {
    await Department.findByIdAndUpdate(depts[i]._id, { managerId: managers[i]._id });
  }

  // 30 Staff Members (10 per department)
  const staffDocs = [];
  for (let i = 0; i < 30; i++) {
    const deptIdx = i % 3;
    const skillIdx = deptIdx === 0 ? (i % 2 === 0 ? 0 : 1) : deptIdx === 1 ? 2 : 3;
    staffDocs.push({
      employeeId: `EMP-${String(i + 1).padStart(3, '0')}`,
      name: `Staff Member ${i + 1}`,
      email: `staff${i + 1}@workforcepulse.demo`,
      passwordHash,
      role: 'STAFF',
      departmentId: depts[deptIdx]._id,
      skills: [skills[skillIdx]._id, skills[0]._id],
      weeklyCapacityHours: i % 5 === 0 ? 32 : 40,
    });
  }
  const staff = await User.insertMany(staffDocs);

  // Leave balances for all users
  const allUsers = [admin, ...managers, ...staff];
  const balances = [];
  for (const u of allUsers) {
    balances.push(
      { userId: u._id, leaveType: 'Annual Leave', year, allocatedDays: 20, usedDays: 2, pendingDays: 0 },
      { userId: u._id, leaveType: 'Sick Leave', year, allocatedDays: 12, usedDays: 1, pendingDays: 0 }
    );
  }
  await LeaveBalance.insertMany(balances);

  // Shifts per department
  const shifts = await Shift.insertMany([
    {
      name: 'ER Morning Shift',
      code: 'ER-AM',
      departmentId: depts[0]._id,
      startTime: '08:00',
      endTime: '16:00',
      durationHours: 8,
      isOvernight: false,
      requiredSkills: [skills[0]._id],
    },
    {
      name: 'ER Night Shift',
      code: 'ER-PM',
      departmentId: depts[0]._id,
      startTime: '22:00',
      endTime: '06:00',
      durationHours: 8,
      isOvernight: true,
      requiredSkills: [skills[0]._id],
    },
    {
      name: 'OPS Day Shift',
      code: 'OPS-DAY',
      departmentId: depts[1]._id,
      startTime: '09:00',
      endTime: '17:00',
      durationHours: 8,
      isOvernight: false,
      requiredSkills: [skills[2]._id],
    },
    {
      name: 'IT Support Shift',
      code: 'IT-DAY',
      departmentId: depts[2]._id,
      startTime: '09:00',
      endTime: '17:00',
      durationHours: 8,
      isOvernight: false,
      requiredSkills: [skills[3]._id],
    },
  ]);

  await StaffingRequirement.insertMany([
    { departmentId: depts[0]._id, shiftId: shifts[0]._id, requiredCount: 4 },
    { departmentId: depts[0]._id, shiftId: shifts[1]._id, requiredCount: 3 },
    { departmentId: depts[1]._id, shiftId: shifts[2]._id, requiredCount: 4 },
    { departmentId: depts[2]._id, shiftId: shifts[3]._id, requiredCount: 4 },
  ]);

  // Assign shifts for today (creates intentional shortage on ER-AM: 2 assigned vs 4 required)
  const today = normalizeUtcDate(new Date());
  const erStaff = staff.filter((s) => s.departmentId.toString() === depts[0]._id.toString());
  const erRange = buildShiftDateTimeRange(today, '08:00', '16:00', false);
  await ShiftAssignment.insertMany(
    erStaff.slice(0, 2).map((s) => ({
      shiftId: shifts[0]._id,
      userId: s._id,
      departmentId: depts[0]._id,
      date: today,
      startDateTime: erRange.startDateTime,
      endDateTime: erRange.endDateTime,
    }))
  );

  // Sample Pending, Approved, Rejected Leave Requests
  const tomorrow = new Date(today);
  tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
  await LeaveRequest.insertMany([
    {
      userId: erStaff[0]._id,
      employeeId: erStaff[0].employeeId,
      employeeName: erStaff[0].name,
      departmentId: depts[0]._id,
      leaveType: 'Annual Leave',
      startDate: today,
      endDate: today,
      durationDays: 1,
      reason: 'Family medical appointment',
      currentStage: 1,
      totalStages: 2,
      status: 'PENDING',
    },
    {
      userId: erStaff[2]._id,
      employeeId: erStaff[2].employeeId,
      employeeName: erStaff[2].name,
      departmentId: depts[0]._id,
      leaveType: 'Sick Leave',
      startDate: today,
      endDate: today,
      durationDays: 1,
      reason: 'Seasonal flu recovery',
      currentStage: 2,
      totalStages: 2,
      status: 'APPROVED',
    },
    {
      userId: erStaff[3]._id,
      employeeId: erStaff[3].employeeId,
      employeeName: erStaff[3].name,
      departmentId: depts[0]._id,
      leaveType: 'Annual Leave',
      startDate: tomorrow,
      endDate: tomorrow,
      durationDays: 1,
      reason: 'Personal errand',
      currentStage: 1,
      totalStages: 2,
      status: 'REJECTED',
      rejectionReason: 'Critical staffing shortage on requested date',
    },
  ]);

  console.log('[Seed] Demonstration data seeded successfully (1 Admin, 3 Managers, 30 Staff, 3 Depts).');
}

if (require.main === module) {
  connectDatabase()
    .then(() => seedDatabase(true))
    .then(() => disconnectDatabase())
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('[Seed Error]', err);
      process.exit(1);
    });
}
