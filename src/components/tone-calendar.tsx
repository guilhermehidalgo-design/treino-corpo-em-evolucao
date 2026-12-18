import { ChevronLeft, ChevronRight } from "lucide-react";
import { monthRange, shiftMonth, weekdayOf, type Tone } from "@/lib/calc";
import { fmtMonthYear, fmtShort, todayStr } from "@/lib/format";
import { cn } from "@/lib/utils";
import { iconBtn } from "./mt";

const WEEKDAYS = ["S", "T", "Q", "Q", "S", "S", "D"];

export const TONE_CLS: Record<Tone, string> = {
  good: "bg-primary font-bold text-primary-foreground",
  warn: "bg-warning font-bold text-primary-foreground",
  bad: "bg-destructive font-bold text-destructive-foreground",
  none: "bg-secondary/60 text-subtle",
  plain: "text-muted-foreground",
};

/** Calendário mensal (segunda a domingo) em que cada dia recebe uma cor; todos os dias podem ser tocados. */
export function ToneCalendar({
  month,
  onMonth,
  toneOf,
  selected,
  onSelect,
  legend,
}: {
  month: string; // yyyy-MM
  onMonth: (ym: string) => void;
  toneOf: (date: string) => Tone;
  selected?: string;
  onSelect: (date: string) => void;
  legend: { tone: Tone; label: string }[];
}) {
  const today = todayStr();
  const { from, to } = monthRange(month);
  const days: string[] = [];
  for (let d = Number(from.slice(8)); d <= Number(to.slice(8)); d++)
    days.push(`${month}-${String(d).padStart(2, "0")}`);
  const offset = weekdayOf(from);

  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <p className="font-semibold">{fmtMonthYear(from)}</p>
        <div className="-mr-2 flex">
          <button
            type="button"
            aria-label="Mês anterior"
            className={iconBtn}
            onClick={() => onMonth(shiftMonth(month, -1))}
          >
            <ChevronLeft className="size-5" strokeWidth={1.75} />
          </button>
          <button
            type="button"
            aria-label="Próximo mês"
            className={iconBtn}
            onClick={() => onMonth(shiftMonth(month, 1))}
          >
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
        {Array.from({ length: offset }, (_, i) => (
          <span key={`e${i}`} />
        ))}
        {days.map((d) => {
          const tone = d > today ? "plain" : toneOf(d);
          return (
            <button
              key={d}
              type="button"
              aria-label={`Ver ${fmtShort(d)}`}
              aria-pressed={selected === d}
              onClick={() => onSelect(d)}
              className={cn(
                "mx-auto flex size-9 items-center justify-center rounded-full text-sm transition",
                TONE_CLS[tone],
                d === today && "ring-2 ring-foreground/70 ring-offset-2 ring-offset-card",
                selected === d &&
                  d !== today &&
                  "ring-2 ring-foreground ring-offset-2 ring-offset-card",
                selected === d && d === today && "ring-foreground",
              )}
            >
              {Number(d.slice(8))}
            </button>
          );
        })}
      </div>
      <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-xs text-muted-foreground">
        {legend.map((l) => (
          <li key={l.tone} className="flex items-center gap-1.5">
            <span className={cn("size-3 rounded-full", TONE_CLS[l.tone])} />
            {l.label}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Ponto colorido do mesmo padrão do calendário. */
export function ToneDot({ tone, className }: { tone: Tone; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn("inline-block size-3 shrink-0 rounded-full", TONE_CLS[tone], className)}
    />
  );
}
