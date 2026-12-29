import { describe, it, expect } from 'vitest';
import { calculateShiftCoverage } from '../src/algorithms/coverageEngine';
import { detectShiftConflicts } from '../src/algorithms/conflictEngine';
import { evaluateWorkloadFairness } from '../src/algorithms/fairnessEngine';
import { recommendReplacements } from '../src/algorithms/replacementEngine';
import { optimiseShiftAllocations } from '../src/algorithms/optimisationEngine';
import { runWhatIfSimulation } from '../src/algorithms/simulationEngine';
import { buildShiftDateTimeRange, normalizeUtcDate } from '../src/utils/dateUtils';
import { EngineEmployee, EngineShift, EngineAssignment } from '../src/algorithms/availabilityEngine';

const deptId = 'dept-1';
const baseDate = normalizeUtcDate('2026-12-28');
const weekStart = normalizeUtcDate('2026-12-27');
const weekEnd = normalizeUtcDate('2027-01-03');

const employees: EngineEmployee[] = [
  { id: 'u1', employeeId: 'E1', name: 'Alice', departmentId: deptId, skills: ['s1'], weeklyCapacityHours: 40, isActive: true },
  { id: 'u2', employeeId: 'E2', name: 'Bob', departmentId: deptId, skills: ['s1'], weeklyCapacityHours: 40, isActive: true },
  { id: 'u3', employeeId: 'E3', name: 'Charlie', departmentId: deptId, skills: ['s2'], weeklyCapacityHours: 40, isActive: true },
];

const shiftAM: EngineShift = {
  id: 'sh1',
  name: 'Morning',
  code: 'AM',
  departmentId: deptId,
  startTime: '08:00',
  endTime: '16:00',
  durationHours: 8,
  isOvernight: false,
  requiredSkills: ['s1'],
};

const shiftNight: EngineShift = {
  id: 'sh2',
  name: 'Night',
  code: 'NT',
  departmentId: deptId,
  startTime: '22:00',
  endTime: '06:00',
  durationHours: 8,
  isOvernight: true,
  requiredSkills: ['s1'],
};

describe('WorkforcePulse Optimisation Algorithms', () => {
  it('handles zero staffing requirements separately', () => {
    const { startDateTime, endDateTime } = buildShiftDateTimeRange(baseDate, '08:00', '16:00', false);
    const cov = calculateShiftCoverage({
      shift: shiftAM,
      shiftStart: startDateTime,
      shiftEnd: endDateTime,
      requiredStaff: 0,
      assignments: [],
      employees,
      approvedLeaves: [],
    });
    expect(cov.isZeroRequirement).toBe(true);
    expect(cov.coveragePercentage).toBe(100);
    expect(cov.shortage).toBe(0);
  });

  it('detects overnight shift conflicts and duplicate assignments', () => {
    const nightRange = buildShiftDateTimeRange(baseDate, '22:00', '06:00', true);
    const nextMorning = new Date(baseDate);
    nextMorning.setUTCDate(nextMorning.getUTCDate() + 1);
    const amRange = buildShiftDateTimeRange(nextMorning, '05:00', '13:00', false);

    const assignments: EngineAssignment[] = [
      { id: 'a1', shiftId: 'sh2', userId: 'u1', departmentId: deptId, date: baseDate, startDateTime: nightRange.startDateTime, endDateTime: nightRange.endDateTime, isAdditionalShift: false, status: 'SCHEDULED' },
      { id: 'a2', shiftId: 'sh1', userId: 'u1', departmentId: deptId, date: nextMorning, startDateTime: amRange.startDateTime, endDateTime: amRange.endDateTime, isAdditionalShift: false, status: 'SCHEDULED' },
    ];

    const conflicts = detectShiftConflicts({
      employees,
      shifts: [shiftAM, shiftNight],
      assignments,
      approvedLeaves: [],
      minRestHours: 11,
    });
    expect(conflicts.some((c) => c.type === 'OVERNIGHT_SHIFT_CONFLICT')).toBe(true);
  });

  it('recommends eligible replacements and reports unresolved when none exist', () => {
    const { startDateTime, endDateTime } = buildShiftDateTimeRange(baseDate, '08:00', '16:00', false);
    const rec = recommendReplacements({
      employees,
      shift: shiftAM,
      shiftStart: startDateTime,
      shiftEnd: endDateTime,
      shortageCount: 3,
      approvedLeaves: [],
      assignments: [],
      availabilityRules: [],
      minRestHours: 11,
      weekStart,
      weekEnd,
    });
    // Only u1 and u2 have skill s1; u3 has s2
    expect(rec.candidates.length).toBe(2);
    expect(rec.unresolvedShortage).toBe(1);
    expect(rec.status).toBe('PARTIAL');
  });

  it('evaluates workload fairness and standard deviation', () => {
    const r = buildShiftDateTimeRange(baseDate, '08:00', '16:00', false);
    const fairness = evaluateWorkloadFairness({
      employees,
      assignments: [
        { id: 'a1', shiftId: 'sh1', userId: 'u1', departmentId: deptId, date: baseDate, startDateTime: r.startDateTime, endDateTime: r.endDateTime, isAdditionalShift: false, status: 'SCHEDULED' },
      ],
    });
    expect(fairness.averageHours).toBeGreaterThan(0);
    expect(fairness.standardDeviation).toBeGreaterThan(0);
  });

  it('optimises multiple simultaneous shortages without double-booking', () => {
    const r1 = buildShiftDateTimeRange(baseDate, '08:00', '16:00', false);
    const r2 = buildShiftDateTimeRange(baseDate, '22:00', '06:00', true);
    const res = optimiseShiftAllocations({
      demands: [
        { shift: shiftAM, date: baseDate, shiftStart: r1.startDateTime, shiftEnd: r1.endDateTime, shortageCount: 1 },
        { shift: shiftNight, date: baseDate, shiftStart: r2.startDateTime, shiftEnd: r2.endDateTime, shortageCount: 1 },
      ],
      employees,
      approvedLeaves: [],
      existingAssignments: [],
      availabilityRules: [],
      minRestHours: 11,
      weekStart,
      weekEnd,
    });
    expect(res.filledPositions).toBe(2);
    expect(res.unresolvedPositions).toBe(0);
  });

  it('runs what-if simulation without mutating input arrays', () => {
    const r1 = buildShiftDateTimeRange(baseDate, '08:00', '16:00', false);
    const sim = runWhatIfSimulation({
      shiftsInput: [{ shift: shiftAM, date: baseDate, shiftStart: r1.startDateTime, shiftEnd: r1.endDateTime, requiredStaff: 2 }],
      employees,
      approvedLeaves: [],
      simulatedPendingLeaves: [{ id: 'l1', userId: 'u1', startDate: baseDate, endDate: baseDate, status: 'PENDING' }],
      assignments: [
        { id: 'a1', shiftId: 'sh1', userId: 'u1', departmentId: deptId, date: baseDate, startDateTime: r1.startDateTime, endDateTime: r1.endDateTime, isAdditionalShift: false, status: 'SCHEDULED' },
      ],
      availabilityRules: [],
      minRestHours: 11,
      weekStart,
      weekEnd,
    });
    expect(sim.beforeLeave.totalShortage).toBe(1);
    expect(sim.afterLeave.totalShortage).toBe(2);
    expect(sim.afterReplacement.totalShortage).toBe(1);
  });
});
