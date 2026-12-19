import { createFileRoute, Link } from "@tanstack/react-router";
import { ChevronRight, Lock, Share2, Sparkles } from "lucide-react";
import { useMemo, useState } from "react";
import { Medal, ICONS, RARITY_TEXT } from "@/components/medal";
import { btnSecondary, Card, Chip, EmptyState, PageHeader } from "@/components/mt";
import { LevelHero } from "@/components/level";
import { ProgressBar } from "@/components/rotina";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useAchievements, useProfile, useRuns } from "@/hooks/use-app-data";
import { bestEfforts, fmtDuration, fmtPace, RUN_DISTANCES } from "@/lib/runs";
import {
  CATEGORIES,
  LEVELS,
  MAX_LEVEL_MEDAL,
  RARITY_LABEL,
  XP,
  type Achievements,
  type Category,
  type JourneyKind,
  type MedalState,
} from "@/lib/achievements";
import { fmtDayLong, fmtFull, fmtMonthYear, fmtNum, todayStr } from "@/lib/format";
import { clean, pageHead } from "@/lib/head";
import { openShare } from "@/lib/share";
import { cn } from "@/lib/utils";

type Aba = "colecao" | "niveis" | "jornada" | "recordes";
type Filtro = Category | "desbloqueadas" | "bloqueadas";
interface Search {
  aba?: Aba;
  filtro?: Filtro;
  tipo?: JourneyKind;
}

const ABAS: { id: Aba | undefined; label: string }[] = [
  { id: undefined, label: "Visão geral" },
  { id: "colecao", label: "Medalhas" },
  { id: "niveis", label: "Níveis" },
  { id: "jornada", label: "Minha Jornada" },
  { id: "recordes", label: "Recordes" },
];
const TIPOS: { id: JourneyKind | undefined; label: string }[] = [
  { id: undefined, label: "Tudo" },
  { id: "treinos", label: "Treinos" },
  { id: "corrida", label: "Corrida" },
  { id: "recordes", label: "Recordes" },
  { id: "metas", label: "Metas" },
  { id: "medalhas", label: "Medalhas e níveis" },
  { id: "corpo", label: "Corpo" },
  { id: "alimentacao", label: "Alimentação" },
  { id: "suplementacao", label: "Suplementação" },
];

export const Route = createFileRoute("/_authenticated/conquistas")({
  validateSearch: (s: Record<string, unknown>): Search => {
    const a = s["aba"];
    const f = s["filtro"];
    const t = s["tipo"];
    return clean<Search>({
      aba: ABAS.find((x) => x.id === a)?.id,
      filtro:
        f === "desbloqueadas" || f === "bloqueadas" ? f : CATEGORIES.find((c) => c.id === f)?.id,
      tipo: TIPOS.find((x) => x.id === t)?.id,
    });
  },
  head: () =>
    pageHead(
      "Conquistas",
      "Hall of Fame: medalhas, níveis, experiência, recordes e a sua jornada no My Training.",
    ),
  component: Conquistas,
});

function Conquistas() {
  const { aba } = Route.useSearch();
  const navigate = Route.useNavigate();
  const a = useAchievements();
  const [open, setOpen] = useState<MedalState | null>(null);

  return (
    <div>
      <PageHeader title="Hall of Fame" />
      <div className="-mx-4 mb-3 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
        {ABAS.map((t) => (
          <Chip
            key={t.label}
            active={aba === t.id}
            onClick={() => void navigate({ search: clean<Search>({ aba: t.id }), replace: true })}
          >
            {t.label}
          </Chip>
        ))}
      </div>
      <div key={aba ?? "geral"}>
        {aba === "colecao" ? (
          <Collection a={a} onOpen={setOpen} />
        ) : aba === "niveis" ? (
          <Levels a={a} />
        ) : aba === "jornada" ? (
          <Journey a={a} />
        ) : aba === "recordes" ? (
          <Records a={a} />
        ) : (
          <Overview a={a} onOpen={setOpen} />
        )}
      </div>
      <MedalDialog medal={open} onClose={() => setOpen(null)} />
    </div>
  );
}

// ---------- Visão geral ----------

function Overview({ a, onOpen }: { a: Achievements; onOpen: (m: MedalState) => void }) {
  const recent = useMemo(
    () =>
      a.medals
        .filter((m) => m.unlocked)
        .sort(
          (x, y) =>
            (y.progress.date ?? "").localeCompare(x.progress.date ?? "") || y.def.xp - x.def.xp,
        )
        .slice(0, 6),
    [a.medals],
  );
  // As mais perto de sair: bloqueadas, não secretas, com mais progresso proporcional.
  const next = useMemo(
    () =>
      a.medals
        .filter(
          (m) => !m.unlocked && !m.def.secret && !m.progress.unavailable && m.progress.current > 0,
        )
        .sort(
          (x, y) =>
            y.progress.current / y.progress.target - x.progress.current / x.progress.target ||
            x.def.xp - y.def.xp,
        )
        .slice(0, 3),
    [a.medals],
  );

  return (
    <div className="space-y-3">
      <Card>
        <LevelHero a={a} />
        <div className="mt-5 grid grid-cols-3 gap-2 text-center">
          <Mini value={`${a.unlockedCount}/${a.medals.length}`} label="medalhas" />
          <Mini value={fmtNum(a.records.length + a.runPRs.length)} label="recordes" />
          <Mini value={fmtNum(a.workoutCount)} label="treinos" />
        </div>
      </Card>

      <section>
        <h2 className="label-caps mb-2">Conquistas recentes</h2>
        {recent.length ? (
          <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
            {recent.map((m) => (
              <button
                key={m.def.id}
                type="button"
                onClick={() => onOpen(m)}
                className="flex w-24 shrink-0 flex-col items-center rounded-2xl bg-card px-2 py-3 text-center transition active:scale-[0.97]"
              >
                <Medal rarity={m.def.rarity} icon={m.def.icon} unlocked size={56} />
                <span className="mt-2 line-clamp-2 text-xs leading-tight font-semibold">
                  {m.def.name}
                </span>
              </button>
            ))}
          </div>
        ) : (
          <Card className="text-sm text-muted-foreground">
            Registre seu primeiro treino, pesagem ou refeição para ganhar a primeira medalha.
          </Card>
        )}
      </section>

      {next.length ? (
        <section>
          <h2 className="label-caps mb-2">Quase lá</h2>
          <ul className="space-y-2">
            {next.map((m) => (
              <li key={m.def.id}>
                <MedalRow m={m} onOpen={onOpen} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section>
        <h2 className="label-caps mb-2">Por categoria</h2>
        <Card className="divide-y divide-border p-0">
          {CATEGORIES.map((c) => {
            const all = a.medals.filter((m) => m.def.category === c.id);
            const got = all.filter((m) => m.unlocked).length;
            return (
              <Link
                key={c.id}
                to="/conquistas"
                search={{ aba: "colecao", filtro: c.id }}
                replace
                className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-3 px-4 py-3.5"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{c.label}</p>
                  <ProgressBar
                    percent={(got / all.length) * 100}
                    label={c.label}
                    className="mt-1.5 h-1"
                  />
                </div>
                <span className="text-sm text-muted-foreground tabular-nums">
                  {got}/{all.length}
                </span>
                <ChevronRight className="size-4 text-muted-foreground" />
              </Link>
            );
          })}
        </Card>
      </section>
    </div>
  );
}

function Mini({ value, label }: { value: string; label: string }) {
  return (
    <div className="min-w-0 rounded-xl bg-secondary/50 px-2 py-3">
      <p className="truncate text-lg font-bold tabular-nums">{value}</p>
      <p className="text-xs text-muted-foreground">{label}</p>
    </div>
  );
}

function MedalRow({ m, onOpen }: { m: MedalState; onOpen: (m: MedalState) => void }) {
  const p = m.progress;
  return (
    <button
      type="button"
      onClick={() => onOpen(m)}
      className="grid w-full grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-2xl bg-card p-3 text-left transition active:scale-[0.99]"
    >
      <Medal rarity={m.def.rarity} icon={m.def.icon} unlocked={m.unlocked} size={48} />
      <div className="min-w-0">
        <p className="truncate font-semibold">{m.def.name}</p>
        <p className="truncate text-xs text-muted-foreground">{p.label}</p>
        <ProgressBar percent={(p.current / p.target) * 100} label={m.def.name} className="h-1.5" />
      </div>
    </button>
  );
}

// ---------- Coleção ----------

function Collection({ a, onOpen }: { a: Achievements; onOpen: (m: MedalState) => void }) {
  const { filtro } = Route.useSearch();
  const navigate = Route.useNavigate();
  const list = a.medals.filter((m) =>
    filtro === "desbloqueadas"
      ? m.unlocked
      : filtro === "bloqueadas"
        ? !m.unlocked
        : filtro
          ? m.def.category === filtro
          : true,
  );
  const chips: { id: Filtro | undefined; label: string }[] = [
    { id: undefined, label: "Todas" },
    { id: "desbloqueadas", label: "Conquistadas" },
    { id: "bloqueadas", label: "Bloqueadas" },
    ...CATEGORIES.map((c) => ({ id: c.id, label: c.label })),
  ];
  return (
    <div>
      <div className="-mx-4 mb-3 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
        {chips.map((c) => (
          <Chip
            key={c.label}
            active={filtro === c.id}
            className="min-h-9 px-3.5 text-xs"
            onClick={() =>
              void navigate({
                search: clean<Search>({ aba: "colecao", filtro: c.id }),
                replace: true,
              })
            }
          >
            {c.label}
          </Chip>
        ))}
      </div>
      <p className="mb-3 text-sm text-muted-foreground">
        {list.filter((m) => m.unlocked).length} de {list.length} conquistadas
      </p>
      {list.length === 0 ? (
        <EmptyState
          title="Nenhuma medalha aqui ainda"
          text="Continue registrando sua rotina: cada treino conta."
        />
      ) : (
        <ul className="grid grid-cols-3 gap-2">
          {list.map((m) => {
            const hidden = m.def.secret && !m.unlocked;
            return (
              <li key={m.def.id}>
                <button
                  type="button"
                  onClick={() => onOpen(m)}
                  className="flex h-full w-full flex-col items-center rounded-2xl bg-card px-1.5 pt-3 pb-2.5 text-center transition active:scale-[0.97]"
                >
                  <Medal
                    rarity={m.def.rarity}
                    icon={m.def.icon}
                    unlocked={m.unlocked}
                    secret={m.def.secret}
                    size={58}
                  />
                  <span
                    className={cn(
                      "mt-2 line-clamp-2 text-[11px] leading-tight font-semibold",
                      !m.unlocked && "text-muted-foreground",
                    )}
                  >
                    {hidden ? "Secreta" : m.def.name}
                  </span>
                  <span
                    className={cn(
                      "mt-1 text-[10px] tracking-wider uppercase",
                      m.unlocked ? RARITY_TEXT[m.def.rarity] : "text-subtle",
                    )}
                  >
                    {RARITY_LABEL[m.def.rarity]}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

// ---------- Níveis e experiência ----------

function Levels({ a }: { a: Achievements }) {
  const reached = new Map(a.levelHistory.map((l) => [l.level, l.date]));
  const maxUnlocked = a.maxLevelDate !== null;
  return (
    <div className="space-y-3">
      <Card>
        <LevelHero a={a} />
      </Card>

      <section>
        <h2 className="label-caps mb-2">Como ganhar XP</h2>
        <Card className="divide-y divide-border p-0 text-sm">
          {[
            ["Treino registrado", XP.workout],
            ["Pesagem registrada", XP.weight],
            ["Novo recorde pessoal", XP.record],
            ["Meta semanal de treinos atingida", XP.weeklyGoal],
          ].map(([label, xp]) => (
            <div key={label} className="flex items-center justify-between px-4 py-3">
              <span>{label}</span>
              <span className="font-semibold text-primary">+{xp} XP</span>
            </div>
          ))}
          <div className="flex items-center justify-between px-4 py-3">
            <span>Cada medalha conquistada</span>
            <span className="font-semibold text-primary">+20 a 800 XP</span>
          </div>
        </Card>
      </section>

      <section>
        <h2 className="label-caps mb-2">Os 20 níveis</h2>
        <ol className="space-y-1.5">
          {LEVELS.map((l) => {
            const done = l.level <= a.level.level;
            const current = l.level === a.level.level;
            const date = reached.get(l.level);
            return (
              <li
                key={l.level}
                className={cn(
                  "grid grid-cols-[2.25rem_minmax(0,1fr)_auto] items-center gap-3 rounded-xl px-3 py-2.5",
                  current ? "bg-primary-soft" : "bg-card",
                )}
              >
                <span
                  className={cn(
                    "flex size-9 items-center justify-center rounded-full text-sm font-bold",
                    done ? "bg-primary text-primary-foreground" : "bg-secondary text-subtle",
                  )}
                >
                  {l.level}
                </span>
                <div className="min-w-0">
                  <p className={cn("truncate font-semibold", !done && "text-muted-foreground")}>
                    {l.name}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {current
                      ? "Seu nível atual"
                      : date
                        ? `Alcançado em ${fmtFull(date)}`
                        : l.level === 1
                          ? "Início da jornada"
                          : "Bloqueado"}
                  </p>
                </div>
                <span className="text-xs text-muted-foreground tabular-nums">
                  {fmtNum(l.xp)} XP
                </span>
              </li>
            );
          })}
        </ol>
      </section>

      <Card className="flex items-center gap-4">
        <Medal rarity="legendary" icon={MAX_LEVEL_MEDAL.icon} unlocked={maxUnlocked} size={64} />
        <div className="min-w-0">
          <p className="font-bold">{MAX_LEVEL_MEDAL.name}</p>
          <p className="text-xs text-rarity-legendary">Medalha exclusiva do nível 20</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {maxUnlocked && a.maxLevelDate
              ? `Conquistada em ${fmtDayLong(a.maxLevelDate)}.`
              : MAX_LEVEL_MEDAL.description}
          </p>
        </div>
      </Card>
    </div>
  );
}

// ---------- Minha Jornada ----------

const PAGE = 40;

function Journey({ a }: { a: Achievements }) {
  const { tipo } = Route.useSearch();
  const navigate = Route.useNavigate();
  const [limit, setLimit] = useState(PAGE);
  const list = useMemo(
    () => (tipo ? a.journey.filter((e) => e.kind === tipo) : a.journey),
    [a.journey, tipo],
  );
  const shown = list.slice(0, limit);
  const groups = useMemo(() => {
    const g: { month: string; items: typeof shown }[] = [];
    for (const e of shown) {
      const m = e.date.slice(0, 7);
      const last = g[g.length - 1];
      if (last && last.month === m) last.items.push(e);
      else g.push({ month: m, items: [e] });
    }
    return g;
  }, [shown]);

  return (
    <div>
      <div className="-mx-4 mb-3 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
        {TIPOS.map((t) => (
          <Chip
            key={t.label}
            active={tipo === t.id}
            className="min-h-9 px-3.5 text-xs"
            onClick={() => {
              setLimit(PAGE);
              void navigate({
                search: clean<Search>({ aba: "jornada", tipo: t.id }),
                replace: true,
              });
            }}
          >
            {t.label}
          </Chip>
        ))}
      </div>
      {list.length === 0 ? (
        <EmptyState
          title="Sua jornada começa aqui"
          text="Cada treino, recorde, meta e medalha vai aparecendo nesta linha do tempo."
        />
      ) : (
        <div className="space-y-4">
          {groups.map((g) => (
            <section key={g.month}>
              <h2 className="label-caps mb-2">{fmtMonthYear(`${g.month}-01`)}</h2>
              <ol className="relative space-y-1 before:absolute before:top-3 before:bottom-3 before:left-[1.375rem] before:w-px before:bg-border">
                {g.items.map((e) => {
                  const Icon = ICONS[e.icon] ?? Sparkles;
                  return (
                    <li
                      key={`${e.date}-${e.order}`}
                      className="relative grid grid-cols-[2.75rem_minmax(0,1fr)] gap-2 py-1.5"
                    >
                      <span
                        className={cn(
                          "relative z-10 mx-auto flex size-9 items-center justify-center rounded-full",
                          e.rarity ? "bg-card" : "bg-secondary",
                        )}
                      >
                        {e.medalId && e.rarity ? (
                          <Medal rarity={e.rarity} icon={e.icon} unlocked size={34} />
                        ) : (
                          <Icon className="size-4 text-primary" strokeWidth={2} />
                        )}
                      </span>
                      <div className="min-w-0 rounded-xl bg-card px-4 py-2.5">
                        <div className="flex items-baseline justify-between gap-2">
                          <p className="min-w-0 text-sm font-semibold">{e.title}</p>
                          {e.xp ? (
                            <span className="shrink-0 text-xs font-semibold text-primary">
                              +{e.xp} XP
                            </span>
                          ) : null}
                        </div>
                        <p className="text-xs text-muted-foreground">{e.description}</p>
                        <p className="mt-1 text-[11px] text-subtle">{fmtDayLong(e.date)}</p>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </section>
          ))}
          {list.length > limit ? (
            <button
              type="button"
              className="min-h-11 w-full rounded-xl bg-secondary text-sm font-semibold"
              onClick={() => setLimit((l) => l + PAGE)}
            >
              Ver mais ({list.length - limit})
            </button>
          ) : null}
        </div>
      )}
    </div>
  );
}

// ---------- Recordes ----------

function Records({ a }: { a: Achievements }) {
  const best = useMemo(() => {
    const m = new Map<
      string,
      { key: string; name: string; weight: number; date: string; count: number }
    >();
    for (const r of a.records) {
      const cur = m.get(r.key);
      m.set(r.key, {
        key: r.key,
        name: r.name,
        weight: r.weight,
        date: r.date,
        count: (cur?.count ?? 0) + 1,
      });
    }
    return [...m.values()].sort((x, y) => y.date.localeCompare(x.date));
  }, [a.records]);
  const month = todayStr().slice(0, 7);
  const thisMonth =
    a.records.filter((r) => r.date.slice(0, 7) === month).length +
    a.runPRs.filter((r) => r.date.slice(0, 7) === month).length;
  const runs = useRuns();
  const profile = useProfile();
  const runBest = useMemo(() => bestEfforts(runs, profile.run_records), [runs, profile.run_records]);
  const hasRunBest = RUN_DISTANCES.some((d) => runBest[d.id]);

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-3 gap-2 text-center">
        <Mini value={fmtNum(a.records.length + a.runPRs.length)} label="recordes" />
        <Mini value={fmtNum(thisMonth)} label="neste mês" />
        <Mini value={`${fmtNum(a.totalVolume / 1000, 1)} t`} label="volume total" />
      </div>
      {hasRunBest ? (
        <section>
          <div className="mb-2 flex items-baseline justify-between gap-3">
            <h2 className="label-caps">Recordes de corrida</h2>
            <Link to="/corrida" search={{ aba: "recordes" }} className="text-sm font-semibold text-primary">
              Ver na Corrida
            </Link>
          </div>
          <ul className="grid grid-cols-2 gap-2">
            {RUN_DISTANCES.map((d) => {
              const b = runBest[d.id];
              if (!b) return null;
              return (
                <li key={d.id} className="rounded-2xl bg-card px-4 py-3">
                  <p className="text-xs text-muted-foreground">{d.label}</p>
                  <p className="text-lg font-bold tabular-nums">{fmtDuration(b.seconds)}</p>
                  <p className="text-xs text-muted-foreground tabular-nums">{fmtPace(b.seconds / d.km)} /km</p>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}
      {best.length === 0 && hasRunBest ? null : best.length === 0 ? (
        <EmptyState
          title="Nenhum recorde ainda"
          text="Quando você levantar uma carga maior que todas as anteriores em um exercício, o recorde aparece aqui."
        />
      ) : (
        <section>
          <h2 className="label-caps mb-2">Recorde atual por exercício</h2>
          <ul className="space-y-2">
            {best.map((r) => (
              <li key={r.key}>
                <Link
                  to="/progressao"
                  search={{ exercicio: r.key }}
                  className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-3 rounded-2xl bg-card px-4 py-3"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{r.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {fmtFull(r.date)} • {r.count === 1 ? "1 recorde" : `${r.count} recordes`}
                    </p>
                  </div>
                  <span className="text-lg font-bold">{fmtNum(r.weight)} kg</span>
                  <ChevronRight className="size-4 text-muted-foreground" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

// ---------- Detalhe da medalha ----------

export function MedalDialog({ medal, onClose }: { medal: MedalState | null; onClose: () => void }) {
  // Mantém o conteúdo durante a animação de saída.
  const [last, setLast] = useState<MedalState | null>(medal);
  if (medal && medal !== last) setLast(medal);
  const m = medal ?? last;
  if (!m) return null;
  const { def, progress: p, unlocked } = m;
  const hidden = def.secret && !unlocked;
  const category = CATEGORIES.find((c) => c.id === def.category)?.label;

  return (
    <Dialog open={!!medal} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90dvh] w-[calc(100%_-_2rem)] max-w-sm overflow-y-auto rounded-3xl border-0 bg-card p-6 text-center">
        <div className="mx-auto mt-2">
          <Medal
            rarity={def.rarity}
            icon={def.icon}
            unlocked={unlocked}
            secret={def.secret}
            size={128}
            shine
          />
        </div>
        <DialogTitle className="mt-3 text-xl font-bold">
          {hidden ? "Conquista secreta" : def.name}
        </DialogTitle>
        <p className="text-xs tracking-wider uppercase">
          <span className={unlocked ? RARITY_TEXT[def.rarity] : "text-subtle"}>
            {RARITY_LABEL[def.rarity]}
          </span>
          <span className="text-subtle"> • {category}</span>
        </p>
        <DialogDescription className="mt-3 text-sm text-muted-foreground">
          {hidden ? "Continue evoluindo para descobrir esta conquista." : def.description}
        </DialogDescription>
        {hidden ? null : (
          <div className="mt-4 rounded-xl bg-secondary/50 p-3 text-left text-sm">
            <p className="text-xs text-muted-foreground">Como conquistar</p>
            <p className="mt-0.5">{def.condition}</p>
          </div>
        )}
        {unlocked && p.date ? (
          <div className="mt-4 flex flex-col items-center gap-2 text-sm">
            <p>
              Conquistada em <span className="font-semibold">{fmtDayLong(p.date)}</span>
            </p>
            <span className="rounded-full bg-primary-soft px-3 py-1 text-xs font-semibold text-primary">
              +{def.xp} XP
            </span>
            <button
              type="button"
              className={cn(btnSecondary, "mt-2")}
              onClick={() => {
                onClose();
                openShare({ kind: "medal", id: def.id });
              }}
            >
              <Share2 className="size-4" strokeWidth={1.75} />
              Compartilhar
            </button>
          </div>
        ) : p.unavailable ? (
          <div className="mt-4 text-sm text-muted-foreground">
            {p.unavailable}{" "}
            <Link to="/perfil" className="font-semibold text-primary" onClick={onClose}>
              Abrir Perfil
            </Link>
          </div>
        ) : hidden ? (
          <p className="mt-4 flex items-center justify-center gap-1.5 text-sm text-subtle">
            <Lock className="size-3.5" /> Bloqueada
          </p>
        ) : (
          <div className="mt-4 text-left">
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>{p.label}</span>
              <span>+{def.xp} XP</span>
            </div>
            <ProgressBar percent={(p.current / p.target) * 100} label="Progresso da medalha" />
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
