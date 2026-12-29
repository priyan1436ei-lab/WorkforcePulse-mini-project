import {
  EngineAssignment,
  EngineEmployee,
  EngineLeave,
  EngineShift,
  evaluateEmployeeAvailability,
} from '../backend/src/algorithms/availabilityEngine';
import { evaluateWorkloadFairness } from '../backend/src/algorithms/fairnessEngine';
import { detectShiftConflicts } from '../backend/src/algorithms/conflictEngine';
import { optimiseShiftAllocations, UncoveredShiftDemand } from '../backend/src/algorithms/optimisationEngine';
import { buildShiftDateTimeRange, normalizeUtcDate } from '../backend/src/utils/dateUtils';

function runBaselineFirstEligible(params: {
  demands: UncoveredShiftDemand[];
  employees: EngineEmployee[];
  approvedLeaves: EngineLeave[];
  existingAssignments: EngineAssignment[];
  minRestHours: number;
  weekStart: Date;
  weekEnd: Date;
}) {
  const start = performance.now();
  const working = [...params.existingAssignments];
  let filled = 0;
  let totalDemand = 0;

  for (const d of params.demands) {
    totalDemand += d.shortageCount;
    let remaining = d.shortageCount;
    while (remaining > 0) {
      const avail = evaluateEmployeeAvailability({
        employees: params.employees,
        shift: d.shift,
        shiftStart: d.shiftStart,
        shiftEnd: d.shiftEnd,
        approvedLeaves: params.approvedLeaves,
        assignments: working,
        availabilityRules: [],
        minRestHours: params.minRestHours,
        weekStart: params.weekStart,
        weekEnd: params.weekEnd,
      }).filter((a) => a.isAvailable);

      if (avail.length === 0) break;
      const first = avail[0];
      working.push({
        id: `base-${filled}`,
        shiftId: d.shift.id,
        userId: first.employee.id,
        departmentId: d.shift.departmentId,
        date: d.date,
        startDateTime: d.shiftStart,
        endDateTime: d.shiftEnd,
        isAdditionalShift: true,
        status: 'SCHEDULED',
      });
      filled += 1;
      remaining -= 1;
    }
  }

  const fairness = evaluateWorkloadFairness({ employees: params.employees, assignments: working });
  const conflicts = detectShiftConflicts({
    employees: params.employees,
    shifts: params.demands.map((d) => d.shift),
    assignments: working,
    approvedLeaves: params.approvedLeaves,
    minRestHours: params.minRestHours,
  });

  return {
    filledPositions: filled,
    unresolvedPositions: totalDemand - filled,
    coveragePercentage: totalDemand > 0 ? Number(((filled / totalDemand) * 100).toFixed(2)) : 100,
    workloadStdDev: fairness.standardDeviation,
    conflictCount: conflicts.length,
    executionTimeMs: Number((performance.now() - start).toFixed(2)),
  };
}

function main() {
  const baseDate = normalizeUtcDate('2026-12-28');
  const weekStart = new Date(baseDate);
  weekStart.setUTCDate(weekStart.getUTCDate() - weekStart.getUTCDay());
  const weekEnd = new Date(weekStart);
  weekEnd.setUTCDate(weekEnd.getUTCDate() + 7);

  const employees: EngineEmployee[] = Array.from({ length: 12 }, (_, i) => ({
    id: `emp-${i + 1}`,
    employeeId: `EMP-${i + 1}`,
    name: `Employee ${i + 1}`,
    departmentId: 'dept-1',
    skills: ['skill-1'],
    weeklyCapacityHours: 40,
    isActive: true,
  }));

  const shiftAM: EngineShift = {
    id: 'shift-am',
    name: 'Morning Shift',
    code: 'AM',
    departmentId: 'dept-1',
    startTime: '08:00',
    endTime: '16:00',
    durationHours: 8,
    isOvernight: false,
    requiredSkills: ['skill-1'],
  };

  const shiftPM: EngineShift = {
    id: 'shift-pm',
    name: 'Evening Shift',
    code: 'PM',
    departmentId: 'dept-1',
    startTime: '16:00',
    endTime: '23:00',
    durationHours: 7,
    isOvernight: false,
    requiredSkills: ['skill-1'],
  };

  const existingAssignments: EngineAssignment[] = [];
  // Give first 4 employees unequal initial hours (24h each)
  for (let i = 0; i < 4; i++) {
    for (let d = 1; d <= 3; d++) {
      const dt = new Date(baseDate);
      dt.setUTCDate(dt.getUTCDate() - d);
      const r = buildShiftDateTimeRange(dt, '08:00', '16:00', false);
      existingAssignments.push({
        id: `init-${i}-${d}`,
        shiftId: 'shift-am',
        userId: employees[i].id,
        departmentId: 'dept-1',
        date: dt,
        startDateTime: r.startDateTime,
        endDateTime: r.endDateTime,
        isAdditionalShift: false,
        status: 'SCHEDULED',
      });
    }
  }

  const r1 = buildShiftDateTimeRange(baseDate, '08:00', '16:00', false);
  const r2 = buildShiftDateTimeRange(baseDate, '16:00', '23:00', false);
  const demands: UncoveredShiftDemand[] = [
    { shift: shiftAM, date: baseDate, shiftStart: r1.startDateTime, shiftEnd: r1.endDateTime, shortageCount: 4 },
    { shift: shiftPM, date: baseDate, shiftStart: r2.startDateTime, shiftEnd: r2.endDateTime, shortageCount: 4 },
  ];

  const baseline = runBaselineFirstEligible({
    demands,
    employees,
    approvedLeaves: [],
    existingAssignments,
    minRestHours: 11,
    weekStart,
    weekEnd,
  });

  const proposed = optimiseShiftAllocations({
    demands,
    employees,
    approvedLeaves: [],
    existingAssignments,
    availabilityRules: [],
    minRestHours: 11,
    weekStart,
    weekEnd,
  });

  console.log('=== WorkforcePulse Research Evaluation (Synthetic Dataset) ===');
  console.log('Baseline (First-Eligible):', JSON.stringify(baseline, null, 2));
  console.log('Proposed (Fairness + Constraint):', JSON.stringify({
    filledPositions: proposed.filledPositions,
    unresolvedPositions: proposed.unresolvedPositions,
    coveragePercentage: Number(((proposed.filledPositions / proposed.totalDemand) * 100).toFixed(2)),
    workloadStdDevBefore: proposed.workloadStdDevBefore,
    workloadStdDevAfter: proposed.workloadStdDevAfter,
    executionTimeMs: proposed.executionTimeMs,
  }, null, 2));
}

main();
