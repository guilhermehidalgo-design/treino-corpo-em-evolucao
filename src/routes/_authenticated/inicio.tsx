import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ChevronRight,
  Dumbbell,
  Flag,
  LineChart,
  Scale,
  Trophy,
  type LucideIcon,
} from "lucide-react";
import { useMemo, useState } from "react";
import { FormDialog } from "@/components/dialogs";
import { Sparkline } from "@/components/line-chart";
import { Card, DeltaBadge, toneOf } from "@/components/mt";
import { WorkoutCalendar } from "@/components/workout-calendar";
import { MealToday, SupplementToday } from "@/components/quick-log";
import { Runner } from "@/components/icons";
import { SummaryCard } from "@/components/summary-card";
import { TrainPicker } from "@/components/train-picker";
import { LevelHero, Ring } from "@/components/level";
import {
  useAchievements,
  useCommitments,
  useGoals,
  useHistory,
  useProfile,
  useRuns,
  useWeights,
  useWorkouts,
} from "@/hooks/use-app-data";
import { useClock } from "@/hooks/use-clock";
import type { Workout } from "@/lib/data";
import { fmtDuration, fmtHours, runsBetween, totals, weekKm, type Run } from "@/lib/runs";
import {
  daysUntil,
  goalForWeek,
  isLoadRecord,
  sessionMetrics,
  splitCommitments,
  weekIndex,
  weeklyGoalProgress,
  weekStreaks,
} from "@/lib/calc";
import { groupByDate, sumTotals, workoutTotals } from "@/lib/derive";
import {
  callName,
  addDaysStr,
  dayStr,
  fmtDayMonth,
  fmtKg,
  fmtNum,
  fmtShort,
  fmtSigned,
  parseDay,
  todayStr,
} from "@/lib/format";
import { pageHead } from "@/lib/head";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/inicio")({
  head: () => pageHead("Início", "Seu painel de treinos, peso e evolução."),
  component: Inicio,
});

/** Cartão de meio de tela: título, número e uma linha de apoio. */
function Tile({
  icon: Icon,
  title,
  foot,
  children,
}: {
  icon: LucideIcon;
  title: string;
  foot: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <Card className="flex h-full flex-col p-3.5">
      <p className="flex items-center justify-between gap-2">
        <span className="card-title truncate">{title}</span>
        <Icon className="size-[18px] shrink-0 text-primary" strokeWidth={1.75} />
      </p>
      <div className="mt-1.5">{children}</div>
      <div className="mt-auto pt-2 text-xs leading-snug text-muted-foreground">{foot}</div>
    </Card>
  );
}

function Big({ children, unit }: { children: React.ReactNode; unit: string }) {
  return (
    <p className="truncate text-[1.625rem] leading-8 font-bold tabular-nums">
      {children} <span className="text-sm font-medium text-muted-foreground">{unit}</span>
    </p>
  );
}

/** Meta da semana em círculo: o feito no meio, o que falta ao lado. */
function GoalTile({
  icon: Icon,
  title,
  percent,
  highlight,
  value,
  lines,
}: {
  icon: LucideIcon;
  title: string;
  percent: number;
  /** Primeira linha em verde. */
  highlight: boolean;
  value: React.ReactNode;
  lines: string[];
}) {
  return (
    <Card className="flex h-full items-center gap-2.5 p-3">
      <Ring percent={percent} className="size-14">
        <p className="text-lg font-extrabold tabular-nums">{value}</p>
      </Ring>
      <div className="min-w-0 flex-1">
        <p className="flex items-center justify-between gap-1">
          <span className="text-sm font-semibold">{title}</span>
          <Icon
            className="hidden size-4 shrink-0 text-primary min-[380px]:block"
            strokeWidth={1.75}
          />
        </p>
        {lines.map((l, i) => (
          <p
            key={l}
            className={cn(
              "mt-0.5 text-xs leading-tight tracking-tight",
              highlight && i === 0 ? "font-semibold text-primary" : "text-muted-foreground",
            )}
          >
            {l}
          </p>
        ))}
      </div>
    </Card>
  );
}

function RunWeek() {
  const runs = useRuns();
  const profile = useProfile();
  const w = weekKm(runs, profile.run_goals, todayStr());
  const n = (x: number) => fmtNum(x, x >= 10 ? 1 : 2);
  const today = todayStr();
  const monthSeconds = totals(runsBetween(runs, `${today.slice(0, 7)}-01`, today)).seconds;
  const tile = (
    <GoalTile
      icon={Runner}
      title="Corrida"
      percent={w.percent}
      highlight={w.reached || !w.goal}
      value={n(w.km)}
      lines={[
        !w.goal ? "Definir meta" : w.reached ? "Meta batida!" : `Faltam ${n(w.goal - w.km)} km`,
        ...(monthSeconds ? [`${fmtHours(monthSeconds)} no mês`] : []),
      ]}
    />
  );
  // Sem meta, o toque leva direto ao campo da meta de km.
  return w.goal ? (
    <Link to="/corrida" className="block">
      {tile}
    </Link>
  ) : (
    <Link to="/perfil" hash="meta-km" className="block">
      {tile}
    </Link>
  );
}

function Inicio() {
  const workouts = useWorkouts();
  const weights = useWeights();
  const history = useHistory();
  const profile = useProfile();
  const navigate = Route.useNavigate();
  const today = todayStr();
  const goals = useGoals();
  const commitments = useCommitments();
  // Mesmos treinos do histórico; a meta é a que vale para a semana atual.
  const goal = weeklyGoalProgress(workouts, goalForWeek(goals, today), today);
  const next = splitCommitments(commitments, today).upcoming[0];
  const nextDays = next ? daysUntil(next.event_date, today) : 0;

  const d = useMemo(() => {
    const ym = today.slice(0, 7);
    const t = parseDay(today);
    const prevYm = dayStr(new Date(t.getFullYear(), t.getMonth() - 1, 1)).slice(0, 7);
    const month = sumTotals(workouts.filter((w) => w.workout_date.startsWith(ym)));
    const prevMonth = sumTotals(workouts.filter((w) => w.workout_date.startsWith(prevYm)));
    const week = weekIndex(today);
    const all = [...history.values()];
    const featured =
      (profile.last_progress_exercise_key
        ? history.get(profile.last_progress_exercise_key)
        : undefined) ??
      all.reduce<(typeof all)[number] | undefined>(
        (b, h) => (!b || h.sessions.length > b.sessions.length ? h : b),
        undefined,
      );
    const since = addDaysStr(today, -30);
    const records: { key: string; name: string; weight: number; date: string }[] = [];
    for (const h of all) {
      for (let i = h.sessions.length - 1; i > 0; i--) {
        const s = h.sessions[i];
        if (!s || s.date < since) break;
        if (isLoadRecord(h.sessions, i)) {
          records.push({
            key: h.key,
            name: h.name,
            weight: sessionMetrics(s.sets)?.maxLoad ?? 0,
            date: s.date,
          });
          break;
        }
      }
    }
    records.sort((a, b) => b.date.localeCompare(a.date));
    return {
      month,
      prevMonth,
      totalSets: sumTotals(workouts).sets,
      weekCount: workouts.filter((w) => weekIndex(w.workout_date) === week).length,
      streak: weekStreaks(
        workouts.map((w) => w.workout_date),
        today,
      ),
      featured,
      records: records.slice(0, 3),
      byDate: groupByDate(workouts),
    };
  }, [workouts, history, profile.last_progress_exercise_key, today]);

  const current = weights[0];
  const previous = weights[1];
  const first = weights[weights.length - 1];
  const last = workouts[0];
  const name = callName(profile);
  const period = useClock().split("|")[1];

  const runs = useRuns();
  const runDays = useMemo(() => new Set(runs.map((r) => r.date)), [runs]);
  const [day, setDay] = useState<string | null>(null);

  // Um registro só no dia abre direto; com mais de um, pergunta qual.
  const openDay = (date: string) => {
    const list = d.byDate.get(date) ?? [];
    const dayRuns = runs.filter((r) => r.date === date);
    const [only] = list;
    if (list.length + dayRuns.length > 1) setDay(date);
    else if (only) void navigate({ to: "/historico/$treinoId", params: { treinoId: only.id } });
    else
      void navigate({
        to: "/corrida",
        search: { aba: "calendario", mes: date.slice(0, 7), dia: date },
      });
  };

  return (
    <div className="space-y-2.5">
      <header className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 pt-2">
        <div>
          <p className="text-2xl leading-none font-extrabold tracking-tight">EVOLUA</p>
          <p className="mt-1 text-xs tracking-[0.12em] text-muted-foreground">
            UMA VIDA EM MOVIMENTO
          </p>
        </div>
        <Link
          to="/progressao"
          aria-label="Ver progressão de cargas"
          className="flex size-11 items-center justify-center rounded-xl bg-secondary text-primary"
        >
          <LineChart className="size-5" strokeWidth={2} />
        </Link>
      </header>

      <section>
        <h1 className="text-2xl leading-tight font-extrabold tracking-tight text-balance">
          {period}
          {name ? `, ${name}` : ""}.
        </h1>
      </section>

      <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2.5">
        <LevelCard />
        <TrainPicker />
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <Link to="/historico" className="block">
          <GoalTile
            icon={Dumbbell}
            title="Treinos"
            percent={goal.percent}
            highlight={goal.reached}
            value={goal.done}
            lines={[
              goal.reached
                ? "Meta batida!"
                : `${goal.remaining === 1 ? "Falta" : "Faltam"} ${goal.remaining}`,
              "na semana",
            ]}
          />
        </Link>
        <RunWeek />
      </div>

      <Card className="py-3.5">
        {last ? (
          <Link
            to="/historico/$treinoId"
            params={{ treinoId: last.id }}
            className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3"
          >
            <span className="flex size-10 items-center justify-center rounded-xl bg-secondary text-primary">
              <Dumbbell className="size-5" strokeWidth={1.75} />
            </span>
            <span className="min-w-0">
              <span className="block truncate font-semibold">{last.template_name}</span>
              <span className="block truncate text-xs text-muted-foreground">
                Último treino • {fmtDayMonth(last.workout_date)} • {workoutTotals(last).exercises}{" "}
                exercícios
              </span>
            </span>
            <ChevronRight className="size-4 text-muted-foreground" />
          </Link>
        ) : (
          <p className="text-sm text-muted-foreground">
            Seu último treino de musculação aparece aqui.
          </p>
        )}
        <dl className="mt-3 grid grid-cols-3 divide-x divide-border border-t border-border pt-3 text-center">
          <WeekStat value={d.month.workouts} label="treinos no mês" />
          <WeekStat value={d.totalSets} label="séries no total" />
          <WeekStat
            value={d.streak.current}
            label={d.streak.current === 1 ? "semana seguida" : "semanas seguidas"}
            sub={d.streak.longest > d.streak.current ? `recorde: ${d.streak.longest}` : undefined}
          />
        </dl>
      </Card>

      <MealToday />
      <SupplementToday />

      <div className="grid grid-cols-2 gap-2.5">
        <Link to="/peso" className="block">
          <Tile
            icon={Scale}
            title="Peso atual"
            foot={
              !current ? (
                "Toque para registrar"
              ) : !previous ? (
                "Primeira pesagem"
              ) : (
                <>
                  {fmtSigned(current.weight_kg - previous.weight_kg)} kg desde a última
                  {first && first.id !== previous.id ? (
                    <span className="block">
                      {fmtSigned(current.weight_kg - first.weight_kg)} kg desde o início
                    </span>
                  ) : null}
                </>
              )
            }
          >
            <Big unit="kg">{current ? fmtNum(current.weight_kg) : "—"}</Big>
          </Tile>
        </Link>
        <Link to="/perfil" hash="compromissos" className="block">
          <Tile
            icon={Flag}
            title="Evento"
            foot={
              next ? (
                <>
                  <span className="line-clamp-2 font-medium text-foreground">
                    {next.name}
                    {next.distance ? ` • ${next.distance}` : ""}
                  </span>
                  <span className="line-clamp-2">
                    {fmtDayMonth(next.event_date)}
                    {next.personal_goal ? ` • ${next.personal_goal}` : ""}
                  </span>
                </>
              ) : (
                "Toque para adicionar"
              )
            }
          >
            {next && nextDays === 0 ? (
              <p className="text-[1.625rem] leading-8 font-bold text-primary">É hoje!</p>
            ) : (
              <Big unit={!next ? "" : nextDays === 1 ? "dia" : "dias"}>
                {next ? <span className="text-primary">{nextDays}</span> : "—"}
              </Big>
            )}
          </Tile>
        </Link>
      </div>

      <Card>
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
          <p className="card-title">Progressão de cargas</p>
          <Link to="/progressao" className="text-sm font-semibold text-primary">
            Ver tudo
          </Link>
        </div>
        {d.featured ? (
          <Link to="/progressao" search={{ exercicio: d.featured.key }} className="mt-3 block">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3">
              <div className="min-w-0">
                <p className="truncate text-muted-foreground">{d.featured.name}</p>
                <p className="text-2xl font-bold">
                  {fmtKg(
                    sessionMetrics(d.featured.sessions[d.featured.sessions.length - 1]?.sets ?? [])
                      ?.maxLoad ?? 0,
                  )}
                </p>
              </div>
              <p className="text-xs text-muted-foreground">maior carga por treino</p>
            </div>
            <Sparkline
              values={d.featured.sessions.map((s) => sessionMetrics(s.sets)?.maxLoad ?? 0)}
            />
          </Link>
        ) : (
          <p className="mt-1.5 text-sm text-muted-foreground">
            O gráfico aparece depois do seu primeiro treino.
          </p>
        )}
        {d.records.length > 0 ? (
          <div className="mt-4 border-t border-border pt-4">
            <p className="text-sm font-medium text-muted-foreground">
              Recordes nos últimos 30 dias
            </p>
            <ul className="mt-2 space-y-2">
              {d.records.map((r) => (
                <li
                  key={r.key}
                  className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2"
                >
                  <Trophy className="size-4 text-primary" strokeWidth={1.75} />
                  <span className="truncate">{r.name}</span>
                  <span className="text-sm text-muted-foreground">
                    <span className="font-semibold text-foreground">{fmtKg(r.weight)}</span> •{" "}
                    {fmtShort(r.date)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </Card>

      <SummaryCard
        month={
          <div className="mt-2 -mb-2 divide-y divide-border">
            <MonthRow
              label="Treinos realizados"
              cur={d.month.workouts}
              prev={d.prevMonth.workouts}
            />
            <MonthRow label="Séries realizadas" cur={d.month.sets} prev={d.prevMonth.sets} />
            <MonthRow label="Volume" cur={d.month.volume} prev={d.prevMonth.volume} unit=" kg" />
          </div>
        }
      />

      <Card>
        <WorkoutCalendar days={new Set(d.byDate.keys())} runDays={runDays} onDay={openDay} />
      </Card>
      <DayDialog
        date={day}
        workouts={(day && d.byDate.get(day)) || []}
        runs={runs.filter((r) => r.date === day)}
        onClose={() => setDay(null)}
      />
    </div>
  );
}

/** Treinos e corridas de um dia do calendário. */
function DayDialog({
  date,
  workouts,
  runs,
  onClose,
}: {
  date: string | null;
  workouts: Workout[];
  runs: Run[];
  onClose: () => void;
}) {
  const row =
    "grid min-h-14 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-xl bg-secondary/60 px-4 py-2.5 active:bg-secondary";
  return (
    <FormDialog
      open={!!date}
      onOpenChange={(o) => !o && onClose()}
      title={date ? fmtDayMonth(date) : ""}
      description="Escolha o treino ou a corrida deste dia."
    >
      <div className="space-y-2">
        {workouts.map((w) => (
          <Link key={w.id} to="/historico/$treinoId" params={{ treinoId: w.id }} className={row}>
            <Dumbbell className="size-5 text-primary" strokeWidth={1.75} />
            <span className="min-w-0">
              <span className="block truncate font-semibold">{w.template_name}</span>
              <span className="block text-xs text-muted-foreground">
                {workoutTotals(w).sets} séries
              </span>
            </span>
            <ChevronRight className="size-4 text-muted-foreground" />
          </Link>
        ))}
        {runs.map((r) => (
          <Link
            key={r.id}
            to="/corrida"
            search={{ aba: "calendario", mes: r.date.slice(0, 7), dia: r.date }}
            className={row}
          >
            <Runner className="size-5" strokeWidth={1.75} />
            <span className="min-w-0">
              <span className="block truncate font-semibold">{r.title}</span>
              <span className="block text-xs text-muted-foreground">
                {fmtNum(r.distance_km)} km • {fmtDuration(r.duration_s)}
              </span>
            </span>
            <ChevronRight className="size-4 text-muted-foreground" />
          </Link>
        ))}
      </div>
    </FormDialog>
  );
}

function MonthRow({
  label,
  cur,
  prev,
  unit = "",
}: {
  label: string;
  cur: number;
  prev: number;
  unit?: string;
}) {
  const diff = cur - prev;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-3 py-2.5">
      <div className="min-w-0">
        <p className="truncate text-sm">{label}</p>
        <p className="truncate text-xs text-subtle">
          mês anterior: {fmtNum(prev, 0)}
          {unit}
        </p>
      </div>
      <p className="text-lg font-bold tabular-nums">
        {fmtNum(cur, 0)}
        {unit}
      </p>
      <DeltaBadge tone={toneOf(diff)}>
        {fmtSigned(diff, 0)}
        {unit}
        {prev > 0 ? ` (${fmtSigned((diff / prev) * 100, 0)}%)` : ""}
      </DeltaBadge>
    </div>
  );
}

/** Nível e XP, com atalho para o Hall of Fame. */
function LevelCard() {
  return (
    <Link to="/conquistas" aria-label="Abrir Conquistas" className="block min-w-0">
      <Card className="px-4 py-3">
        <LevelHero a={useAchievements()} compact />
      </Card>
    </Link>
  );
}

function WeekStat({
  value,
  label,
  sub,
}: {
  value: number;
  label: string;
  sub?: string | undefined;
}) {
  return (
    <div className="flex min-w-0 flex-col-reverse justify-end px-1">
      <dt className="mt-0.5 text-xs leading-tight text-muted-foreground">
        {label}
        {sub ? <span className="block text-subtle">{sub}</span> : null}
      </dt>
      <dd className="text-xl font-bold">{fmtNum(value)}</dd>
    </div>
  );
}
