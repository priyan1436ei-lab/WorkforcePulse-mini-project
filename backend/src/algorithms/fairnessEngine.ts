import { EngineAssignment, EngineEmployee } from './availabilityEngine';

export interface EmployeeWorkload {
  userId: string;
  employeeName: string;
  assignedHours: number;
  additionalShifts: number;
  weeklyCapacityHours: number;
  capacityAdjustedRatio: number;
}

export interface FairnessMetrics {
  averageHours: number;
  variance: number;
  standardDeviation: number;
  workloads: EmployeeWorkload[];
}

export function evaluateWorkloadFairness(params: {
  employees: EngineEmployee[];
  assignments: EngineAssignment[];
}): FairnessMetrics {
  const { employees, assignments } = params;
  const activeEmployees = employees.filter((e) => e.isActive);

  if (activeEmployees.length === 0) {
    return { averageHours: 0, variance: 0, standardDeviation: 0, workloads: [] };
  }

  const workloads: EmployeeWorkload[] = activeEmployees.map((emp) => {
    const empAssignments = assignments.filter((a) => a.userId === emp.id && a.status === 'SCHEDULED');
    const assignedHours = empAssignments.reduce(
      (sum, a) => sum + (a.endDateTime.getTime() - a.startDateTime.getTime()) / 3600000,
      0
    );
    const additionalShifts = empAssignments.filter((a) => a.isAdditionalShift).length;
    const capacityAdjustedRatio = emp.weeklyCapacityHours > 0 ? assignedHours / emp.weeklyCapacityHours : 0;

    return {
      userId: emp.id,
      employeeName: emp.name,
      assignedHours: Number(assignedHours.toFixed(2)),
      additionalShifts,
      weeklyCapacityHours: emp.weeklyCapacityHours,
      capacityAdjustedRatio: Number(capacityAdjustedRatio.toFixed(4)),
    };
  });

  const avg = workloads.reduce((s, w) => s + w.assignedHours, 0) / workloads.length;
  const variance =
    workloads.reduce((s, w) => s + Math.pow(w.assignedHours - avg, 2), 0) / workloads.length;
  const standardDeviation = Math.sqrt(variance);

  return {
    averageHours: Number(avg.toFixed(2)),
    variance: Number(variance.toFixed(4)),
    standardDeviation: Number(standardDeviation.toFixed(4)),
    workloads,
  };
}
