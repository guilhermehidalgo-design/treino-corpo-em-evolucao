import type { ReactNode } from "react";
import type { Achievements } from "@/lib/achievements";
import { fmtNum } from "@/lib/format";
import { cn } from "@/lib/utils";
import { ProgressBar } from "./rotina";

/** Anel de progresso com um número no meio. */
export function Ring({
  percent,
  className,
  children,
}: {
  percent: number;
  className?: string;
  children: ReactNode;
}) {
  const p = Math.max(0, Math.min(100, percent));
  return (
    <div
      className={cn(
        "level-ring relative flex shrink-0 items-center justify-center rounded-full",
        className,
      )}
      style={{ "--ring": `${p * 3.6}deg` } as React.CSSProperties}
    >
      <div className="absolute inset-[3px] rounded-full bg-card" />
      <div className="relative text-center leading-none">{children}</div>
    </div>
  );
}

/** Anel com o nível atual, nome do nível, XP e barra até o próximo nível. */
export function LevelHero({ a, compact }: { a: Achievements; compact?: boolean }) {
  const l = a.level;
  return (
    <div
      className={cn(
        "grid grid-cols-[auto_minmax(0,1fr)] items-center",
        compact ? "gap-3" : "gap-4",
      )}
    >
      <Ring percent={l.percent} className={compact ? "size-11" : "size-20"}>
        <p className={cn("font-extrabold", compact ? "text-base" : "text-3xl")}>{l.level}</p>
        {compact ? null : (
          <p className="mt-0.5 text-[10px] tracking-wider text-muted-foreground uppercase">nível</p>
        )}
      </Ring>
      <div className="min-w-0">
        <p className={cn("truncate font-bold", compact ? "text-sm" : "text-xl")}>{l.name}</p>
        <p className={cn("truncate text-muted-foreground", compact ? "text-xs" : "text-sm")}>
          {compact
            ? `${fmtNum(a.xp)}${l.next !== null ? ` / ${fmtNum(l.next)}` : ""} XP`
            : `${fmtNum(a.xp)} XP${l.next !== null ? ` • faltam ${fmtNum(l.next - a.xp)}` : " • nível máximo"}`}
        </p>
        {l.next !== null ? (
          <ProgressBar
            percent={l.percent}
            label="Progresso até o próximo nível"
            className={compact ? "mt-1.5 h-1.5" : "mt-2"}
          />
        ) : null}
      </div>
    </div>
  );
}
