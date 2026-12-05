import { describe, expect, it } from "vitest";
import { busiestWeek, formatPeriodLabel, formatPeriodTick, formatWeekRange, groupByMonth } from "./utils";

describe("groupByMonth", () => {
  it("adds up each month's weeks, by the month each week starts in", () => {
    const months = groupByMonth([
      { week_start: "2026-10-26", visits: 3, students_served: 2, pounds_distributed: 0.1 },
      { week_start: "2026-09-28", visits: 1, students_served: 1, pounds_distributed: 10 },
      { week_start: "2026-10-05", visits: 5, students_served: 4, pounds_distributed: 0.2 },
    ]);
    expect(months).toEqual([
      { week_start: "2026-09-01", visits: 1, students_served: 1, pounds_distributed: 10, week_count: 1, partial: true },
      { week_start: "2026-10-01", visits: 8, students_served: 6, pounds_distributed: 0.3, week_count: 2, partial: false },
    ]);
  });

  it("marks the first and last months partial only when the range cuts them off", () => {
    const week = (week_start: string) => ({ week_start, visits: 1, students_served: 1, pounds_distributed: 1 });
    // Sep 7 has a week before it in September (Aug 31 does not count), and Nov 2 has more weeks after it.
    const cut = groupByMonth([week("2026-09-14"), week("2026-10-05"), week("2026-11-02")]);
    expect(cut.map((month) => month.partial)).toEqual([true, false, true]);
    // Starting on the 7th and ending on Nov 30 (Dec 7 is the next week) covers both whole months.
    const whole = groupByMonth([week("2026-11-07"), week("2026-11-28")]);
    expect(whole.map((month) => month.partial)).toEqual([false]);
  });
});

describe("busiestWeek", () => {
  it("picks the week with the most visits, the earliest on a tie", () => {
    const weeks = [
      { week_start: "2026-01-05", visits: 9, students_served: 1, pounds_distributed: 1 },
      { week_start: "2026-01-12", visits: 12, students_served: 1, pounds_distributed: 1 },
      { week_start: "2026-01-19", visits: 12, students_served: 1, pounds_distributed: 1 },
    ];
    expect(busiestWeek(weeks)?.week_start).toBe("2026-01-12");
    expect(busiestWeek([])).toBeNull();
  });
});

describe("period labels", () => {
  it("names weeks by their start date and months by name", () => {
    expect(formatPeriodLabel("2026-10-12", "week")).toBe("Week of Oct 12, 2026");
    expect(formatPeriodLabel("2026-10-01", "month")).toBe("October 2026");
    expect(formatPeriodTick("2026-10-01", "month")).toBe("Oct 2026");
    expect(
      formatPeriodLabel("2026-10-01", "month", {
        week_start: "2026-10-01",
        visits: 1,
        students_served: 1,
        pounds_distributed: 1,
        week_count: 2,
        partial: true,
      }),
    ).toBe("October 2026 (partial: only 2 weeks in this range)");
  });
});

describe("formatWeekRange", () => {
  it("names a single week once and joins a span with 'to'", () => {
    expect(formatWeekRange("2026-10-12", "2026-10-12")).toBe("Oct 12, 2026");
    expect(formatWeekRange("2026-10-12", "2026-10-26")).toBe("Oct 12, 2026 to Oct 26, 2026");
  });
});
