import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";
import { dayStr, fmtMonthYear, todayStr } from "@/lib/format";
import { cn } from "@/lib/utils";
import { iconBtn } from "./mt";

const WEEKDAYS = ["S", "T", "Q", "Q", "S", "S", "D"];

/** Calendário mensal (segunda a domingo) com os dias de treino em verde. */
export function WorkoutCalendar({ days, onDay }: { days: Set<string>; onDay: (date: string) => void }) {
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
          const trained = days.has(d);
          const cls = cn(
            "mx-auto flex size-9 items-center justify-center rounded-full text-sm",
            trained ? "bg-primary font-bold text-primary-foreground" : "text-muted-foreground",
            !trained && d === today && "ring-1 ring-subtle",
          );
          return trained ? (
            <button key={i} type="button" className={cls} aria-label={`Treino em ${d.slice(8)}/${d.slice(5, 7)}`} onClick={() => onDay(d)}>
              {n}
            </button>
          ) : (
            <span key={i} className={cls}>
              {n}
            </span>
          );
        })}
      </div>
    </div>
  );
}
