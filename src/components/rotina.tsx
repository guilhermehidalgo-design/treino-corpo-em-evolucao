import { ChevronLeft, ChevronRight } from "lucide-react";
import { shiftMonth } from "@/lib/calc";
import { fmtMonthYear } from "@/lib/format";
import { cn } from "@/lib/utils";
import { iconBtn } from "./mt";

/** Partes comuns das abas Suplementação e Alimentação. */

export function MonthNav({ month, onMonth }: { month: string; onMonth: (ym: string) => void }) {
  return (
    <div className="flex items-center justify-between rounded-2xl bg-card px-2 py-1">
      <button
        type="button"
        aria-label="Mês anterior"
        className={iconBtn}
        onClick={() => onMonth(shiftMonth(month, -1))}
      >
        <ChevronLeft className="size-5" strokeWidth={1.75} />
      </button>
      <p className="font-semibold">{fmtMonthYear(`${month}-01`)}</p>
      <button
        type="button"
        aria-label="Próximo mês"
        className={iconBtn}
        onClick={() => onMonth(shiftMonth(month, 1))}
      >
        <ChevronRight className="size-5" strokeWidth={1.75} />
      </button>
    </div>
  );
}

export function ProgressBar({
  percent,
  label,
  className,
}: {
  percent: number;
  label?: string;
  className?: string;
}) {
  const p = Math.max(0, Math.min(100, percent));
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(p)}
      className={cn("mt-1.5 h-2 overflow-hidden rounded-full bg-secondary", className)}
    >
      <div
        className="h-full rounded-full bg-primary transition-[width]"
        style={{ width: `${p}%` }}
      />
    </div>
  );
}

export function MiniStat({
  label,
  value,
  accent,
}: {
  label: string;
  value: number | string;
  accent?: boolean;
}) {
  return (
    <div className="min-w-0 rounded-xl bg-secondary/50 p-3 text-center">
      <p className={cn("text-2xl font-bold", accent && "text-primary")}>{value}</p>
      <p className="text-xs text-muted-foreground">{label}</p>
    </div>
  );
}

export const MONTH_SHORT = [
  "jan",
  "fev",
  "mar",
  "abr",
  "mai",
  "jun",
  "jul",
  "ago",
  "set",
  "out",
  "nov",
  "dez",
];
export const monthShort = (ym: string) => MONTH_SHORT[Number(ym.slice(5, 7)) - 1] ?? ym;
