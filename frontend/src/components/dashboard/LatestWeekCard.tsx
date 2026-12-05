import type { Totals, WeeklyTotal } from "../../types/dashboard";
import { formatFullDate, shiftWeeks } from "./utils";

interface LatestWeekCardProps {
  /** The weeks in the current range, oldest first. */
  weeks: WeeklyTotal[];
}

const STATS: { key: keyof Totals; label: string; unit?: string }[] = [
  { key: "visits", label: "Visits" },
  { key: "students_served", label: "Students served" },
  { key: "pounds_distributed", label: "Pounds distributed", unit: " lb" },
];

function change(current: number, previous: number): { text: string; direction: "good" | "bad" | "flat" } {
  const diff = Math.round((current - previous) * 100) / 100;
  if (diff === 0) return { text: "same as the week before", direction: "flat" };
  const sign = diff > 0 ? "+" : "−";
  const pct = previous === 0 ? "" : ` (${sign}${Math.round((Math.abs(diff) / previous) * 100)}%)`;
  return { text: `${sign}${Math.abs(diff).toLocaleString()}${pct} vs the week before`, direction: diff > 0 ? "good" : "bad" };
}

/** The most recent week in the range, compared with the week right before it when that week has data. */
function LatestWeekCard({ weeks }: LatestWeekCardProps) {
  if (weeks.length === 0) return null;
  const latest = weeks[weeks.length - 1];
  const candidate = weeks.length > 1 ? weeks[weeks.length - 2] : null;
  const previous = candidate && candidate.week_start === shiftWeeks(latest.week_start, -1) ? candidate : null;

  return (
    <section className="dash-card latest-week" aria-label="Latest week">
      <div className="kpi-top">
        <span className="kpi-label">Latest week</span>
        <span className="kpi-window">Week of {formatFullDate(latest.week_start)}</span>
      </div>
      <div className="latest-week-stats">
        {STATS.map(({ key, label, unit = "" }) => {
          const delta = previous ? change(latest[key], previous[key]) : null;
          return (
            <div key={key} className="latest-week-stat">
              <span className="latest-week-label">{label}</span>
              <span className="latest-week-value">
                {latest[key].toLocaleString()}
                {unit}
              </span>
              <span className={`kpi-delta ${delta?.direction ?? "flat"}`}>
                {delta?.text ?? "no data for the week before"}
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}

export default LatestWeekCard;
