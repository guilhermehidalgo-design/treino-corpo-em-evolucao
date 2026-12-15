import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { fmtNum } from "@/lib/format";

export interface ChartPoint {
  label: string;
  value: number;
}

/** Gráfico de linha padrão do app: sempre verde neon, grade pontilhada discreta. */
export function TrendChart({
  data,
  selected,
  onSelect,
  height = 220,
}: {
  data: ChartPoint[];
  selected?: number | null;
  onSelect?: (index: number) => void;
  height?: number;
}) {
  const tick = { fill: "var(--muted-foreground)", fontSize: 11 };
  return (
    <div style={{ height }} className="-ml-2 w-[calc(100%_+_0.5rem)]">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart
          data={data}
          margin={{ top: 10, right: 12, bottom: 0, left: 0 }}
          onClick={(s) => {
            const i = s?.activeTooltipIndex;
            if (typeof i === "number") onSelect?.(i);
          }}
        >
          <CartesianGrid stroke="var(--input)" strokeDasharray="2 5" vertical={false} />
          <XAxis dataKey="label" tick={tick} axisLine={false} tickLine={false} minTickGap={28} tickMargin={8} />
          <YAxis
            domain={["auto", "auto"]}
            width={44}
            tick={tick}
            axisLine={false}
            tickLine={false}
            tickFormatter={(v: number) => fmtNum(v, 1)}
          />
          <Tooltip content={() => null} cursor={{ stroke: "var(--subtle)", strokeWidth: 1 }} />
          <Line
            type="monotone"
            dataKey="value"
            stroke="var(--primary)"
            strokeWidth={2}
            isAnimationActive={false}
            dot={(p: { cx?: number; cy?: number; index?: number }) => (
              <circle
                key={p.index}
                cx={p.cx}
                cy={p.cy}
                r={p.index === selected ? 6 : 3}
                fill="var(--primary)"
                stroke="var(--card)"
                strokeWidth={p.index === selected ? 2 : 0}
              />
            )}
            activeDot={{ r: 6, fill: "var(--primary)", stroke: "var(--card)", strokeWidth: 2 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function Sparkline({ values }: { values: number[] }) {
  if (values.length < 2) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const pts = values
    .map((v, i) => `${(i / (values.length - 1)) * 100},${28 - ((v - min) / span) * 24}`)
    .join(" ");
  return (
    <svg viewBox="0 0 100 32" preserveAspectRatio="none" className="h-12 w-full" aria-hidden>
      <polyline
        points={pts}
        fill="none"
        stroke="var(--primary)"
        strokeWidth="2"
        strokeLinejoin="round"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}
