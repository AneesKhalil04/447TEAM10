import Sparkline from "./Sparkline";

interface KpiCardProps {
  label: string;
  value: number;
  previousValue: number | null;
  window?: string;
  /** What the change is measured against, e.g. "previous 12 weeks". */
  comparedTo?: string;
  /** Recent weekly values, oldest first, drawn as a sparkline. */
  trend?: number[];
  /** Name of the trend's span for screen readers, e.g. "last 12 weeks". */
  trendLabel?: string;
}

const numberFormatter = new Intl.NumberFormat("en-US");

function formatDelta(
  current: number,
  previous: number,
  comparedTo: string,
): { text: string; direction: "good" | "bad" | "flat" } {
  const diff = current - previous;
  if (previous === 0) {
    return { text: "no prior period to compare", direction: "flat" };
  }
  const pct = diff / previous;
  const sign = diff > 0 ? "+" : "";
  const direction = diff > 0 ? "good" : diff < 0 ? "bad" : "flat";
  return {
    text: `${sign}${numberFormatter.format(diff)} (${sign}${(pct * 100).toFixed(0)}%) vs ${comparedTo}`,
    direction,
  };
}

const ARROWS = { good: "▲", bad: "▼", flat: "" } as const;

function KpiCard({
  label,
  value,
  previousValue,
  window,
  comparedTo = "prior period",
  trend = [],
  trendLabel = "recent weeks",
}: KpiCardProps) {
  const delta = previousValue === null ? null : formatDelta(value, previousValue, comparedTo);
  const direction = delta?.direction ?? "flat";

  return (
    <div className="dash-card kpi-card">
      <div className="kpi-top">
        <span className="kpi-label">{label}</span>
        {window && <span className="kpi-window">{window}</span>}
      </div>
      <div className="kpi-main">
        <div className="kpi-value">{numberFormatter.format(value)}</div>
        <Sparkline values={trend} label={`${label} per week, ${trendLabel}`} />
      </div>
      <div className={`kpi-delta ${direction}`}>
        {ARROWS[direction] && (
          <span className="kpi-arrow" aria-hidden="true">
            {ARROWS[direction]}
          </span>
        )}
        <span>{delta?.text ?? "no prior period to compare"}</span>
      </div>
    </div>
  );
}

export default KpiCard;
