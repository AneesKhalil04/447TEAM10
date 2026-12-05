import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatPeriodLabel, formatPeriodTick, pointAt, type Period, type PeriodTotal } from "./utils";

interface PoundsChartProps {
  data: PeriodTotal[];
  period: Period;
}

function PoundsChart({ data, period }: PoundsChartProps) {
  if (data.length === 0) {
    return <p className="chart-empty">No data in this range.</p>;
  }

  return (
    <ResponsiveContainer width="100%" height={260}>
      <BarChart data={data} margin={{ top: 8, right: 16, bottom: 0, left: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" vertical={false} />
        <XAxis
          dataKey="week_start"
          tickFormatter={(start) => formatPeriodTick(String(start), period) + (pointAt(data, start)?.partial ? "*" : "")}
          stroke="var(--chart-axis)"
          tick={{ fill: "var(--chart-label)", fontSize: 12 }}
          minTickGap={24}
        />
        <YAxis
          stroke="var(--chart-axis)"
          tick={{ fill: "var(--chart-label)", fontSize: 12 }}
          width={48}
          allowDecimals={false}
        />
        <Tooltip
          labelFormatter={(label) => formatPeriodLabel(String(label), period, pointAt(data, label))}
          formatter={(value) => [`${Number(value).toLocaleString()} lb`, "Pounds distributed"]}
          cursor={{ fill: "var(--umbc-gold-tint)" }}
          contentStyle={{
            background: "var(--panel-bg)",
            border: "1px solid var(--border-line)",
            borderRadius: 6,
            fontSize: 13,
          }}
        />
        <Bar dataKey="pounds_distributed" name="Pounds distributed" fill="var(--series-pounds)" radius={[4, 4, 0, 0]}>
          {data.map((point) => (
            // A partial month is faded so its smaller total does not read as a real drop.
            <Cell key={point.week_start} fillOpacity={point.partial ? 0.35 : 1} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

export default PoundsChart;
