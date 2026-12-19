import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";
import { dayStr, fmtMonthYear, todayStr } from "@/lib/format";
import { cn } from "@/lib/utils";
import { iconBtn } from "./mt";

const WEEKDAYS = ["S", "T", "Q", "Q", "S", "S", "D"];

type Kind = "treino" | "corrida" | "ambos";
// Treino verde, corrida branca, os dois no mesmo dia: metade de cada cor.
const FILL: Record<Kind, string> = {
  treino: "bg-primary",
  corrida: "bg-foreground",
  ambos: "bg-[linear-gradient(135deg,var(--primary)_50%,var(--foreground)_50%)]",
};
const LABEL: Record<Kind, string> = { treino: "Treino", corrida: "Corrida", ambos: "Treino e corrida" };

/** Calendário mensal (segunda a domingo). Com `runDays`, mostra também as corridas e a legenda com o total do mês. */
export function WorkoutCalendar({
  days,
  runDays,
  onDay,
}: {
  days: Set<string>;
  runDays?: Set<string>;
  onDay: (date: string) => void;
}) {
  const [cursor, setCursor] = useState(() => {
    const n = new Date();
    return new Date(n.getFullYear(), n.getMonth(), 1);
  });
  const today = todayStr();
  const y = cursor.getFullYear();
  const m = cursor.getMonth();
  const offset = (cursor.getDay() + 6) % 7;
  const count = new Date(y, m + 1, 0).getDate();
  const cells: (string | null)[] = [
    ...Array.from({ length: offset }, () => null),
    ...Array.from({ length: count }, (_, i) => dayStr(new Date(y, m, i + 1))),
  ];
  const kindOf = (d: string): Kind | null => {
    const run = !!runDays?.has(d);
    return days.has(d) ? (run ? "ambos" : "treino") : run ? "corrida" : null;
  };
  const counts: Record<Kind, number> = { treino: 0, corrida: 0, ambos: 0 };
  for (const d of cells) {
    const k = d && kindOf(d);
    if (k) counts[k]++;
  }
  const move = (n: number) => setCursor(new Date(y, m + n, 1));

  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <p className="font-semibold">{fmtMonthYear(dayStr(cursor))}</p>
        <div className="-mr-2 flex">
          <button type="button" aria-label="Mês anterior" className={iconBtn} onClick={() => move(-1)}>
            <ChevronLeft className="size-5" strokeWidth={1.75} />
          </button>
          <button type="button" aria-label="Próximo mês" className={iconBtn} onClick={() => move(1)}>
            <ChevronRight className="size-5" strokeWidth={1.75} />
          </button>
        </div>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center">
        {WEEKDAYS.map((d, i) => (
          <span key={i} className="pb-1 text-xs text-subtle">
            {d}
          </span>
        ))}
        {cells.map((d, i) => {
          if (!d) return <span key={i} />;
          const n = Number(d.slice(8));
          const kind = kindOf(d);
          const cls = cn(
            "mx-auto flex size-9 items-center justify-center rounded-full text-sm",
            kind ? cn(FILL[kind], "font-bold text-primary-foreground") : "text-muted-foreground",
            !kind && d === today && "ring-1 ring-subtle",
          );
          return kind ? (
            <button key={i} type="button" className={cls} aria-label={`${LABEL[kind]} em ${d.slice(8)}/${d.slice(5, 7)}`} onClick={() => onDay(d)}>
              {n}
            </button>
          ) : (
            <span key={i} className={cls}>
              {n}
            </span>
          );
        })}
      </div>
      {runDays ? (
        <ul className="mt-3 flex flex-wrap justify-center gap-x-5 gap-y-1 border-t border-border pt-3 text-xs text-muted-foreground">
          {(["treino", "corrida", "ambos"] as const).map((k) => (
            <li key={k} className="flex items-center gap-1.5">
              <span aria-hidden className={cn("size-3 rounded-full", FILL[k])} />
              {k === "ambos" ? "Os dois" : k === "treino" ? "Só treino" : "Só corrida"}
              <span className="font-semibold text-foreground tabular-nums">{counts[k]}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
