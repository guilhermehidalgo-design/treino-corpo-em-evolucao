import type { Achievements } from "@/lib/achievements";
import { fmtNum } from "@/lib/format";
import { cn } from "@/lib/utils";
import { ProgressBar } from "./rotina";

/** Anel com o nível atual, nome do nível, XP e barra até o próximo nível. */
export function LevelHero({ a, compact }: { a: Achievements; compact?: boolean }) {
  const l = a.level;
  return (
    <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-4">
      <div
        className={cn(
          "relative flex shrink-0 items-center justify-center rounded-full",
          compact ? "size-14" : "size-20",
        )}
        style={{
          background: `conic-gradient(var(--primary) ${l.percent * 3.6}deg, var(--secondary) 0deg)`,
        }}
      >
        <div className="absolute inset-[3px] rounded-full bg-card" />
        <div className="relative text-center leading-none">
          <p className={cn("font-extrabold", compact ? "text-xl" : "text-3xl")}>{l.level}</p>
          {compact ? null : (
            <p className="mt-0.5 text-[10px] tracking-wider text-muted-foreground uppercase">
              nível
            </p>
          )}
        </div>
      </div>
      <div className="min-w-0">
        <p className={cn("truncate font-bold", compact ? "text-base" : "text-xl")}>{l.name}</p>
        <p className="truncate text-sm text-muted-foreground">
          {compact
            ? `${fmtNum(a.xp)}${l.next !== null ? ` / ${fmtNum(l.next)}` : ""} XP`
            : `${fmtNum(a.xp)} XP${l.next !== null ? ` • faltam ${fmtNum(l.next - a.xp)} para o nível ${l.level + 1}` : " • nível máximo"}`}
        </p>
        {l.next !== null ? (
          <ProgressBar percent={l.percent} label="Progresso até o próximo nível" className="mt-2" />
        ) : null}
      </div>
    </div>
  );
}
