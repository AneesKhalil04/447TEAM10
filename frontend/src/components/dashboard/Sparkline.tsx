interface SparklineProps {
  values: number[];
  /** Read by screen readers in place of the drawing, e.g. "Visits over the last 12 weeks". */
  label: string;
}

const WIDTH = 120;
const HEIGHT = 36;
const PAD = 4;

/**
 * A small trend line for a KPI card: the history in a quiet gray, the latest point in the accent.
 * Exact values live in the charts below, which have tooltips.
 */
function Sparkline({ values, label }: SparklineProps) {
  if (values.length < 2) return null;
  const max = Math.max(...values);
  const min = Math.min(...values);
  const span = max - min || 1;
  const points = values.map((value, index) => {
    const x = PAD + (index / (values.length - 1)) * (WIDTH - PAD * 2);
    const y = HEIGHT - PAD - ((value - min) / span) * (HEIGHT - PAD * 2);
    return [x, y] as const;
  });
  const [lastX, lastY] = points[points.length - 1];

  return (
    <svg
      className="kpi-sparkline"
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      preserveAspectRatio="none"
      role="img"
      aria-label={label}
    >
      <polyline
        points={points.map(([x, y]) => `${x},${y}`).join(" ")}
        fill="none"
        stroke="var(--sparkline-line)"
        strokeWidth={2}
        strokeLinejoin="round"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
      <circle cx={lastX} cy={lastY} r={3.5} fill="var(--sparkline-accent)" stroke="var(--panel-bg)" strokeWidth={1.5} />
    </svg>
  );
}

export default Sparkline;
