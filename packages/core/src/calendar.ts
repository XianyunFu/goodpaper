export interface DayRef {
  year: number;
  month: number;
  day: number;
  weekday: number;
  key: string;
}

export function daysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

export function weekdayOf(year: number, month: number, day: number): number {
  return new Date(year, month - 1, day).getDay();
}

export function dayKey(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function eachDay(year: number): DayRef[] {
  const days: DayRef[] = [];
  for (let month = 1; month <= 12; month += 1) {
    const count = daysInMonth(year, month);
    for (let day = 1; day <= count; day += 1) {
      days.push({
        year,
        month,
        day,
        weekday: weekdayOf(year, month, day),
        key: dayKey(year, month, day),
      });
    }
  }
  return days;
}

export interface WeekRef {
  index: number;
  days: (DayRef | null)[];
  label: string;
}

export function weeksOfYear(year: number, weekStartsOn: 0 | 1): WeekRef[] {
  const days = eachDay(year);
  const weeks: WeekRef[] = [];
  let cursor: (DayRef | null)[] = [];
  const lead = (days[0].weekday - weekStartsOn + 7) % 7;
  for (let i = 0; i < lead; i += 1) cursor.push(null);
  for (const day of days) {
    cursor.push(day);
    if (cursor.length === 7) {
      weeks.push(makeWeek(weeks.length, cursor));
      cursor = [];
    }
  }
  if (cursor.length) {
    while (cursor.length < 7) cursor.push(null);
    weeks.push(makeWeek(weeks.length, cursor));
  }
  return weeks;
}

function makeWeek(index: number, days: (DayRef | null)[]): WeekRef {
  const first = days.find((day) => day);
  const last = [...days].reverse().find((day) => day);
  const label = first && last
    ? `${first.month}.${first.day} – ${last.month}.${last.day}`
    : `第 ${index + 1} 周`;
  return { index, days, label };
}

export const WEEKDAY_LABELS = ["日", "一", "二", "三", "四", "五", "六"];

export function weekdayLabels(weekStartsOn: 0 | 1): string[] {
  return weekStartsOn === 1
    ? ["一", "二", "三", "四", "五", "六", "日"]
    : WEEKDAY_LABELS;
}
