import { Share2 } from "lucide-react";
import { useMemo, useState } from "react";
import { useMealData, useRuns, useWeights, useWorkouts } from "@/hooks/use-app-data";
import { addDays } from "@/lib/calc";
import { fmtNum, fmtSigned, todayStr } from "@/lib/format";
import { openShare } from "@/lib/share";
import { cn } from "@/lib/utils";
import { monthSummary, weekSummary } from "@/lib/week";
import { Card, iconBtn, toneOf } from "./mt";

function Cell({
  label,
  value,
  unit,
  diff,
  plain,
}: {
  label: string;
  value: string;
  unit?: string;
  diff: string | null;
  plain?: boolean;
}) {
  return (
    <div className="min-w-0 rounded-xl bg-secondary/50 px-3 py-2.5">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-0.5 truncate text-xl font-bold tabular-nums">
        {value}
        {unit ? (
          <span className="ml-1 text-xs font-medium text-muted-foreground">{unit}</span>
        ) : null}
      </p>
      <p
        className={cn(
          "truncate text-xs",
          !plain && diff?.startsWith("+") ? "font-medium text-primary" : "text-subtle",
        )}
      >
        {diff ?? "—"}
      </p>
    </div>
  );
}

type Period = "semana" | "passada" | "mes";
const PERIODS: { key: Period; label: string }[] = [
  { key: "semana", label: "Esta semana" },
  { key: "passada", label: "Semana passada" },
  { key: "mes", label: "Este mês" },
];

/** Treinos, corrida, refeições e peso da semana, da semana passada ou do mês, contra o período anterior. */
export function SummaryCard() {
  const [period, setPeriod] = useState<Period>("semana");
  const workouts = useWorkouts();
  const runs = useRuns();
  const meals = useMealData().logs;
  const weights = useWeights();
  const today = todayStr();
  const date = period === "passada" ? addDays(today, -7) : today;
  const s = useMemo(() => {
    const data = { workouts, runs, meals, weights };
    return period === "mes" ? monthSummary(data, today) : weekSummary(data, date, today);
  }, [workouts, runs, meals, weights, period, date, today]);

  const diff = (v: { cur: number; prev: number }, dec = 0) =>
    toneOf(v.cur - v.prev) === "flat"
      ? period === "mes"
        ? "igual ao anterior"
        : "igual à anterior"
      : `${fmtSigned(v.cur - v.prev, dec)} ${period === "mes" ? "que no anterior" : "que na anterior"}`;
  const kg = s.weight;
  const total = s.workouts.cur + s.runs;

  return (
    <Card>
      <div className="-my-1 flex items-center justify-between">
        <p className="card-title">Resumo</p>
        {period === "mes" ? null : (
          <button
            type="button"
            aria-label="Compartilhar semana"
            className={cn(iconBtn, "-mr-2")}
            disabled={total === 0}
            onClick={() => openShare({ kind: "week", date })}
          >
            <Share2 className="size-5" strokeWidth={1.75} />
          </button>
        )}
      </div>
      <div
        role="tablist"
        aria-label="Período do resumo"
        className="mt-3 grid grid-cols-3 gap-1 rounded-xl bg-secondary/60 p-1"
      >
        {PERIODS.map((p) => (
          <button
            key={p.key}
            type="button"
            role="tab"
            aria-selected={period === p.key}
            onClick={() => setPeriod(p.key)}
            className={cn(
              "min-h-9 rounded-lg px-0.5 text-[0.6875rem] font-semibold whitespace-nowrap min-[380px]:text-xs",
              period === p.key ? "bg-foreground text-background" : "text-muted-foreground",
            )}
          >
            {p.label}
          </button>
        ))}
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <Cell label="Treinos" value={fmtNum(s.workouts.cur)} diff={diff(s.workouts)} />
        <Cell label="Corrida" value={fmtNum(s.km.cur, 1)} unit="km" diff={diff(s.km, 1)} />
        <Cell label="Refeições certas" value={fmtNum(s.meals.cur)} diff={diff(s.meals)} />
        <Cell
          label="Peso"
          value={kg.cur === null ? "—" : fmtNum(kg.cur, 1)}
          {...(kg.cur === null ? {} : { unit: "kg" })}
          // Subir ou descer pode ser bom ou ruim: fica sem cor.
          plain
          diff={
            kg.cur === null
              ? "sem pesagem"
              : kg.prev === null
                ? "primeira pesagem"
                : toneOf(kg.cur - kg.prev) === "flat"
                  ? "sem mudança"
                  : `${fmtSigned(kg.cur - kg.prev, 1)} kg`
          }
        />
      </div>
    </Card>
  );
}
