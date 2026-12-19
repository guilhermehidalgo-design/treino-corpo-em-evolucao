import { Link } from "@tanstack/react-router";
import { useEffect } from "react";
import { toast } from "sonner";
import { useAchievements } from "@/hooks/use-app-data";
import { RARITY_LABEL } from "@/lib/achievements";
import { Medal, RARITY_TEXT } from "./medal";

// Avisos de medalha nova e de subida de nível. Cada um aparece uma única vez por aparelho:
// o que já foi visto fica guardado aqui, e na primeira abertura tudo o que já existia é marcado como visto.
interface Seen {
  medals: number[];
  level: number;
}
const key = (userId: string) => `mt:conquistas-vistas:${userId}`;

function read(userId: string): Seen | null {
  try {
    const raw = localStorage.getItem(key(userId));
    return raw ? (JSON.parse(raw) as Seen) : null;
  } catch {
    return null;
  }
}
function write(userId: string, s: Seen) {
  try {
    localStorage.setItem(key(userId), JSON.stringify(s));
  } catch {
    /* armazenamento indisponível: segue sem avisos */
  }
}

/** Conta nova: começa sem nada visto, para os primeiros registros já renderem aviso de medalha. */
export function startSeen(userId: string) {
  if (!read(userId)) write(userId, { medals: [], level: 1 });
}

const card =
  "flex w-[min(22rem,calc(100vw-2rem))] items-center gap-3 rounded-2xl bg-card p-3 pr-4 shadow-lg ring-1 ring-border";

export function AchievementToasts({ userId }: { userId: string }) {
  const a = useAchievements();

  useEffect(() => {
    const unlocked = a.medals.filter((m) => m.unlocked);
    const seen = read(userId);
    if (!seen) {
      write(userId, { medals: unlocked.map((m) => m.def.id), level: a.level.level });
      return;
    }
    const known = new Set(seen.medals);
    const fresh = unlocked.filter((m) => !known.has(m.def.id)).sort((x, y) => y.def.xp - x.def.xp);
    const levelUp = a.level.level > seen.level;
    if (!fresh.length && !levelUp) return;
    write(userId, {
      medals: [...known, ...fresh.map((m) => m.def.id)],
      level: Math.max(seen.level, a.level.level),
    });

    // No máximo 3 avisos de medalha; o resto vira um resumo.
    fresh.slice(0, 3).forEach((m, i) =>
      setTimeout(
        () =>
          toast.custom(
            (id) => (
              <Link
                to="/conquistas"
                search={{ aba: "colecao" }}
                className={card}
                onClick={() => toast.dismiss(id)}
              >
                <Medal
                  rarity={m.def.rarity}
                  icon={m.def.icon}
                  unlocked
                  size={48}
                  shine
                  className="animate-pop"
                />
                <div className="min-w-0">
                  <p className="truncate font-bold">{m.def.name}</p>
                  <p className="text-xs text-muted-foreground">
                    Nova medalha ·{" "}
                    <span className={RARITY_TEXT[m.def.rarity]}>{RARITY_LABEL[m.def.rarity]}</span> ·{" "}
                    <span className="font-semibold text-primary">+{m.def.xp} XP</span>
                  </p>
                </div>
              </Link>
            ),
            { duration: 4500 },
          ),
        i * 700,
      ),
    );
    if (fresh.length > 3)
      toast(`E mais ${fresh.length - 3} medalhas conquistadas.`, { duration: 4500 });
    if (levelUp)
      setTimeout(
        () =>
          toast.custom(
            (id) => (
              <Link
                to="/conquistas"
                search={{ aba: "niveis" }}
                className={card}
                onClick={() => toast.dismiss(id)}
              >
                <span className="flex size-12 shrink-0 animate-pop items-center justify-center rounded-full bg-primary text-xl font-extrabold text-primary-foreground">
                  {a.level.level}
                </span>
                <div className="min-w-0">
                  <p className="truncate font-bold">
                    Nível {a.level.level}: {a.level.name}
                  </p>
                  <p className="text-xs text-muted-foreground">Você subiu de nível. Continue evoluindo.</p>
                </div>
              </Link>
            ),
            { duration: 5000 },
          ),
        Math.min(fresh.length, 3) * 700,
      );
  }, [a, userId]);

  return null;
}
