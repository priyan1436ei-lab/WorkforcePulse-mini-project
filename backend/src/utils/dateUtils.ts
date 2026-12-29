export function normalizeUtcDate(dateInput: Date | string): Date {
  const d = new Date(dateInput);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 0, 0, 0, 0));
}

export function buildShiftDateTimeRange(
  dateInput: Date | string,
  startTime: string,
  endTime: string,
  isOvernight: boolean
): { startDateTime: Date; endDateTime: Date } {
  const base = normalizeUtcDate(dateInput);
  const [sh, sm] = startTime.split(':').map(Number);
  const [eh, em] = endTime.split(':').map(Number);

  const startDateTime = new Date(base);
  startDateTime.setUTCHours(sh, sm, 0, 0);

  const endDateTime = new Date(base);
  if (isOvernight || eh < sh || (eh === sh && em <= sm)) {
    endDateTime.setUTCDate(endDateTime.getUTCDate() + 1);
  }
  endDateTime.setUTCHours(eh, em, 0, 0);

  return { startDateTime, endDateTime };
}

export function intervalsOverlap(aStart: Date, aEnd: Date, bStart: Date, bEnd: Date): boolean {
  return aStart.getTime() < bEnd.getTime() && bStart.getTime() < aEnd.getTime();
}

export function calculateWorkingDays(
  startDate: Date,
  endDate: Date,
  workingDays: number[],
  holidays: Date[]
): number {
  const start = normalizeUtcDate(startDate);
  const end = normalizeUtcDate(endDate);
  if (end < start) return 0;

  const holidaySet = new Set(holidays.map((h) => normalizeUtcDate(h).toISOString()));
  let count = 0;
  const cursor = new Date(start);

  while (cursor <= end) {
    const day = cursor.getUTCDay();
    if (workingDays.includes(day) && !holidaySet.has(cursor.toISOString())) {
      count += 1;
    }
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return count;
}
