import { ChevronLeft, ChevronRight, Share2 } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { useMealData, useRuns, useWeights, useWorkouts } from "@/hooks/use-app-data";
import { addDays } from "@/lib/calc";
import { fmtNum, fmtShort, fmtSigned, todayStr } from "@/lib/format";
import { openShare } from "@/lib/share";
import { cn } from "@/lib/utils";
import { weekSummary } from "@/lib/week";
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

/** Semana (contra a anterior) e mês, no mesmo cartão. */
export function SummaryCard({ month }: { month: ReactNode }) {
  const [tab, setTab] = useState<"semana" | "mes">("semana");
  const [back, setBack] = useState(0);
  const workouts = useWorkouts();
  const runs = useRuns();
  const meals = useMealData().logs;
  const weights = useWeights();
  const today = todayStr();
  const date = addDays(today, -7 * back);
  const s = useMemo(
    () => weekSummary({ workouts, runs, meals, weights }, date, today),
    [workouts, runs, meals, weights, date, today],
  );

  const diff = (v: { cur: number; prev: number }, dec = 0) =>
    toneOf(v.cur - v.prev) === "flat"
      ? "igual à anterior"
      : `${fmtSigned(v.cur - v.prev, dec)} que na anterior`;
  const kg = s.weight;
  const total = s.workouts.cur + s.runs;

  return (
    <Card>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <p className="card-title">Resumo</p>
        <div
          role="tablist"
          aria-label="Período do resumo"
          className="grid grid-cols-2 gap-1 rounded-xl bg-secondary/60 p-1"
        >
          {(["semana", "mes"] as const).map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={tab === t}
              onClick={() => setTab(t)}
              className={cn(
                "min-h-9 rounded-lg px-4 text-[0.8125rem] font-semibold",
                tab === t ? "bg-foreground text-background" : "text-muted-foreground",
              )}
            >
              {t === "semana" ? "Semana" : "Mês"}
            </button>
          ))}
        </div>
      </div>
      {tab === "mes" ? (
        month
      ) : (
        <>
          <div className="mt-1 -mr-2 -ml-3 flex items-center">
            <button
              type="button"
              aria-label="Semana anterior"
              className={iconBtn}
              onClick={() => setBack(back + 1)}
            >
              <ChevronLeft className="size-5" strokeWidth={1.75} />
            </button>
            <p className="text-sm text-muted-foreground">
              {back === 0
                ? "Esta semana"
                : back === 1
                  ? "Semana passada"
                  : `${fmtShort(s.monday)} a ${fmtShort(s.sunday)}`}
            </p>
            <button
              type="button"
              aria-label="Próxima semana"
              className={iconBtn}
              disabled={back === 0}
              onClick={() => setBack(back - 1)}
            >
              <ChevronRight className="size-5" strokeWidth={1.75} />
            </button>
            <button
              type="button"
              aria-label="Compartilhar semana"
              className={cn(iconBtn, "ml-auto")}
              disabled={total === 0}
              onClick={() => openShare({ kind: "week", date })}
            >
              <Share2 className="size-5" strokeWidth={1.75} />
            </button>
          </div>
          <div className="mt-1 grid grid-cols-2 gap-2">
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
        </>
      )}
    </Card>
  );
}
