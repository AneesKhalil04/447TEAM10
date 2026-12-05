import type { WeeklyTotal } from "../../types/dashboard";

export function formatWeekLabel(weekStart: string): string {
  const date = new Date(`${weekStart}T00:00:00Z`);
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
}

export function formatFullDate(weekStart: string): string {
  const date = new Date(`${weekStart}T00:00:00Z`);
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
}

/** The week `count` weeks after (or, if negative, before) a YYYY-MM-DD week start. */
export function shiftWeeks(weekStart: string, count: number): string {
  const date = new Date(`${weekStart}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + count * 7);
  return date.toISOString().slice(0, 10);
}

/** "Oct 12, 2026" for one week, "Oct 12, 2026 to Oct 26, 2026" for several. */
export function formatWeekRange(firstWeek: string, lastWeek: string): string {
  if (firstWeek === lastWeek) return formatFullDate(firstWeek);
  return `${formatFullDate(firstWeek)} to ${formatFullDate(lastWeek)}`;
}

export type Period = "week" | "month";

/** A point on a chart: one week, or one month of weeks. */
export interface PeriodTotal extends WeeklyTotal {
  /** Months only: how many uploaded weeks the month holds in this range. */
  week_count?: number;
  /** Months only: the range cuts this month off, so its total covers only part of the month. */
  partial?: boolean;
}

function daysInMonth(isoDate: string): number {
  const [year, month] = isoDate.split("-").map(Number);
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/**
 * Roll weekly totals up into calendar months, keyed by the first day of the month a week starts in.
 * The first month is partial when a week that starts in it falls before the first week shown, and the
 * last month is partial when another week would still start in it after the last week shown.
 */
export function groupByMonth(weeks: WeeklyTotal[]): PeriodTotal[] {
  const months = new Map<string, PeriodTotal>();
  for (const week of weeks) {
    const key = `${week.week_start.slice(0, 7)}-01`;
    const month = months.get(key) ?? {
      week_start: key,
      visits: 0,
      students_served: 0,
      pounds_distributed: 0,
      week_count: 0,
      partial: false,
    };
    month.visits += week.visits;
    month.students_served += week.students_served;
    month.pounds_distributed = Math.round((month.pounds_distributed + week.pounds_distributed) * 100) / 100;
    month.week_count! += 1;
    months.set(key, month);
  }
  const sorted = [...months.values()].sort((a, b) => a.week_start.localeCompare(b.week_start));
  if (sorted.length > 0) {
    const days = weeks.map((week) => week.week_start).sort();
    const firstDay = Number(days[0].slice(8, 10));
    const lastWeek = days[days.length - 1];
    if (firstDay > 7) sorted[0].partial = true;
    if (Number(lastWeek.slice(8, 10)) + 7 <= daysInMonth(lastWeek)) sorted[sorted.length - 1].partial = true;
  }
  return sorted;
}

/** The busiest week by visits; the earliest one wins a tie. */
export function busiestWeek(weeks: WeeklyTotal[]): WeeklyTotal | null {
  let best: WeeklyTotal | null = null;
  for (const week of weeks) {
    if (!best || week.visits > best.visits) best = week;
  }
  return best;
}

export function formatPeriodTick(start: string, period: Period): string {
  if (period === "week") return formatWeekLabel(start);
  const date = new Date(`${start}T00:00:00Z`);
  return date.toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" });
}

export function formatPeriodLabel(start: string, period: Period, point?: PeriodTotal): string {
  if (period === "week") return `Week of ${formatFullDate(start)}`;
  const date = new Date(`${start}T00:00:00Z`);
  const name = date.toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
  if (!point?.partial) return name;
  const weeks = point.week_count === 1 ? "1 week" : `${point.week_count} weeks`;
  return `${name} (partial: only ${weeks} in this range)`;
}

/** Find the chart point a tooltip or tick label belongs to. */
export function pointAt(data: PeriodTotal[], start: unknown): PeriodTotal | undefined {
  return data.find((point) => point.week_start === String(start));
}
