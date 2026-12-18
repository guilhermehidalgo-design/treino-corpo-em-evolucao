import { createFileRoute, Link } from "@tanstack/react-router";
import { Check, ChevronRight, ClipboardList, Dumbbell, Footprints, History, Flag, LineChart, Pill, PlusCircle, Scale, Target, Trophy, Utensils, X } from "lucide-react";
import { useMemo } from "react";
import { Sparkline } from "@/components/line-chart";
import { Card, DeltaBadge, toneOf } from "@/components/mt";
import { WorkoutCalendar } from "@/components/workout-calendar";
import { ProgressBar } from "@/components/rotina";
import { ToneDot } from "@/components/tone-calendar";
import { LevelHero } from "@/components/level";
import { Medal } from "@/components/medal";
import { useAchievements, useCommitments, useGoals, useHistory, useMealData, useProfile, useRuns, useSupplementData, useWeights, useWorkouts } from "@/hooks/use-app-data";
import { fmtPace, paceOf, weekKm } from "@/lib/runs";
import {
  daysUntil,
  dosesForDay,
  goalForWeek,
  isLoadRecord,
  MEAL_LABELS,
  MEAL_STATUS_LABELS,
  mealGoalProgress,
  mealGoalsForWeek,
  MEALS,
  mealStats,
  sessionMetrics,
  splitCommitments,
  summarizeDoses,
  weekIndex,
  weeklyGoalProgress,
  weekStreaks,
} from "@/lib/calc";
import { groupByDate, sumTotals, workoutTotals } from "@/lib/derive";
import { addDaysStr, dayStr, fmtDayMonth, fmtKg, fmtNum, fmtShort, fmtSigned, fmtWeekdayLong, parseDay, todayStr } from "@/lib/format";
import { pageHead } from "@/lib/head";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/inicio")({
  head: () => pageHead("Início", "Seu painel de treinos, peso e evolução."),
  component: Inicio,
});

/** Meta semanal de km: o mesmo cartão da corrida, em versão curta. */
function RunWeek() {
  const runs = useRuns();
  const profile = useProfile();
  const w = weekKm(runs, profile.run_goals, todayStr());
  const n = (x: number) => fmtNum(x, x >= 10 ? 1 : 2);
  if (!w.goal && runs.length === 0) return null;
  return (
    <Link to="/corrida" className="block">
      <Card className={cn("transition-colors duration-500", w.reached && "bg-primary-soft ring-1 ring-primary")}>
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
          <p className={cn("card-title", w.reached && "text-primary")}>
            {w.reached ? "Meta de km batida!" : "Corrida da semana"}
          </p>
          <Footprints className="size-5 text-primary" strokeWidth={1.75} />
        </div>
        <p className="mt-2 text-4xl font-bold tabular-nums">
          <span className="text-primary">{n(w.km)}</span>
          {w.goal ? ` / ${n(w.goal)}` : ""}{" "}
          <span className="text-base font-medium text-muted-foreground">km</span>
        </p>
        {w.goal ? (
          <div
            role="progressbar"
            aria-label="Progresso da meta semanal de km"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(w.percent)}
            className="mt-3 h-2 overflow-hidden rounded-full bg-secondary"
          >
            <div className="h-full rounded-full bg-primary" style={{ width: `${w.percent}%` }} />
          </div>
        ) : null}
        <p className="mt-2.5 text-sm text-muted-foreground">
          {!w.goal
            ? "Defina uma meta de km no Perfil."
            : w.reached
              ? `${w.runs} ${w.runs === 1 ? "corrida" : "corridas"} nesta semana.`
              : `Faltam ${n(w.goal - w.km)} km para a meta.`}
          {w.km ? ` Pace médio ${fmtPace(paceOf(w.seconds, w.km))} /km.` : ""}
        </p>
      </Card>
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
      (profile.last_progress_exercise_key ? history.get(profile.last_progress_exercise_key) : undefined) ??
      all.reduce<(typeof all)[number] | undefined>((b, h) => (!b || h.sessions.length > b.sessions.length ? h : b), undefined);
    const since = addDaysStr(today, -30);
    const records: { key: string; name: string; weight: number; date: string }[] = [];
    for (const h of all) {
      for (let i = h.sessions.length - 1; i > 0; i--) {
        const s = h.sessions[i];
        if (!s || s.date < since) break;
        if (isLoadRecord(h.sessions, i)) {
          records.push({ key: h.key, name: h.name, weight: sessionMetrics(s.sets)?.maxLoad ?? 0, date: s.date });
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
      streak: weekStreaks(workouts.map((w) => w.workout_date), today),
      featured,
      records: records.slice(0, 3),
      byDate: groupByDate(workouts),
    };
  }, [workouts, history, profile.last_progress_exercise_key, today]);

  const current = weights[0];
  const previous = weights[1];
  const first = weights[weights.length - 1];
  const last = workouts[0];
  const firstName = profile.full_name.trim().split(/\s+/)[0];

  const openDay = (date: string) => {
    const list = d.byDate.get(date) ?? [];
    const only = list.length === 1 ? list[0] : undefined;
    if (only) void navigate({ to: "/historico/$treinoId", params: { treinoId: only.id } });
    else void navigate({ to: "/historico", search: { dia: date } });
  };

  return (
    <div className="space-y-4">
      <header className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 pt-4 pb-2">
        <div>
          <p className="text-2xl leading-none font-extrabold tracking-tight">MY TRAINING</p>
          <p className="mt-1 text-xs tracking-[0.12em] text-muted-foreground">YOUR PERSONAL PERFORMANCE</p>
        </div>
        <Link
          to="/progressao"
          aria-label="Ver progressão de cargas"
          className="flex size-11 items-center justify-center rounded-xl bg-secondary text-primary"
        >
          <LineChart className="size-5" strokeWidth={2} />
        </Link>
      </header>

      <section className="pt-1">
        <h1 className="text-[2rem] leading-tight font-extrabold tracking-tight text-balance">
          Vamos evoluir{firstName ? `, ${firstName}` : ""}.
        </h1>
        <p className="mt-1 text-muted-foreground first-letter:uppercase">{fmtWeekdayLong(today)}</p>
      </section>

      <LevelCard />

      <Card className={cn("transition-colors duration-500", goal.reached && "bg-primary-soft ring-1 ring-primary")}>
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
          <p className={cn("card-title", goal.reached && "text-primary")}>
            {goal.reached ? "Meta semanal concluída!" : "Meta semanal"}
          </p>
          <Target className="size-5 text-primary" strokeWidth={1.75} />
        </div>
        <p className="mt-2 text-4xl font-bold">
          <span className="text-primary">{goal.done}</span> / {goal.goal}{" "}
          <span className="text-base font-medium text-muted-foreground">{goal.goal === 1 ? "treino" : "treinos"}</span>
        </p>
        <div
          role="progressbar"
          aria-label="Progresso da meta semanal"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={goal.percent}
          className="mt-3 h-2 overflow-hidden rounded-full bg-secondary"
        >
          <div className="h-full rounded-full bg-primary" style={{ width: `${goal.percent}%` }} />
        </div>
        <p className="mt-2.5 text-sm text-muted-foreground">
          {goal.reached
            ? `${goal.done} de ${goal.goal} ${goal.goal === 1 ? "treino realizado" : "treinos realizados"}.`
            : goal.remaining === 1
              ? "Falta 1 treino para atingir sua meta."
              : `Faltam ${goal.remaining} treinos para atingir sua meta.`}
        </p>
        <dl className="mt-4 grid grid-cols-3 divide-x divide-border border-t border-border pt-4 text-center">
          <WeekStat value={d.month.workouts} label="treinos no mês" />
          <WeekStat value={d.totalSets} label="séries no total" />
          <WeekStat
            value={d.streak.current}
            label={d.streak.current === 1 ? "semana seguida" : "semanas seguidas"}
            sub={d.streak.longest > d.streak.current ? `recorde: ${d.streak.longest}` : undefined}
          />
        </dl>
      </Card>

      <Link
        to="/registrar"
        className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-2xl bg-primary px-5 py-4 text-primary-foreground"
      >
        <div>
          <p className="text-lg font-bold tracking-wide">REGISTRAR TREINO</p>
          <p className="text-sm opacity-80">Comece uma nova sessão</p>
        </div>
        <PlusCircle className="size-7" strokeWidth={1.75} />
      </Link>

      <RunWeek />
      <SupplementToday />
      <MealToday />

      <Link to="/perfil" hash="compromissos" className="block">
        <Card>
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
            <p className="card-title">Próximo desafio</p>
            <Flag className="size-5 text-primary" strokeWidth={1.75} />
          </div>
          {next ? (
            <>
              <p className="mt-2 text-xl leading-tight font-bold break-words">{next.name}</p>
              {next.distance ? <p className="mt-0.5 font-medium text-muted-foreground">{next.distance}</p> : null}
              <p className="mt-3 text-2xl font-bold text-primary">
                {nextDays === 0 ? "É hoje!" : nextDays === 1 ? "Falta 1 dia" : `Faltam ${nextDays} dias`}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                {fmtDayMonth(next.event_date)}
                {next.personal_goal ? ` • Objetivo: ${next.personal_goal}` : ""}
              </p>
            </>
          ) : (
            <p className="mt-2 text-muted-foreground">Nenhum compromisso cadastrado. Toque para adicionar seu próximo desafio.</p>
          )}
        </Card>
      </Link>

      <Link to="/peso" className="block">
        <Card>
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
            <p className="card-title">Meu peso atual</p>
            {current && previous ? (
              <DeltaBadge tone={current.weight_kg === previous.weight_kg ? "flat" : "up"}>
                {fmtSigned(current.weight_kg - previous.weight_kg)} kg
              </DeltaBadge>
            ) : null}
          </div>
          {current ? (
            <>
              <p className="mt-2 text-4xl font-bold">
                {fmtNum(current.weight_kg)} <span className="text-xl font-normal text-muted-foreground">kg</span>
              </p>
              <p className="mt-2 text-sm text-muted-foreground">
                {previous ? "Comparação com a última pesagem" : "Primeira pesagem registrada"}
                {first && first.id !== current.id
                  ? ` • ${fmtSigned(current.weight_kg - first.weight_kg)} kg desde o primeiro registro`
                  : ""}
              </p>
            </>
          ) : (
            <p className="mt-2 text-muted-foreground">Nenhuma pesagem ainda. Toque para registrar seu peso.</p>
          )}
        </Card>
      </Link>

      <Card>
        <p className="card-title">Último treino</p>
        {last ? (
          <Link
            to="/historico/$treinoId"
            params={{ treinoId: last.id }}
            className="mt-3 grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3"
          >
            <span className="flex size-12 items-center justify-center rounded-xl bg-secondary text-primary">
              <Dumbbell className="size-5" strokeWidth={1.75} />
            </span>
            <span className="min-w-0">
              <span className="block truncate text-lg font-semibold">{last.template_name}</span>
              <span className="block text-sm text-muted-foreground">
                {fmtDayMonth(last.workout_date)} • {workoutTotals(last).exercises} exercícios
              </span>
            </span>
            <ChevronRight className="size-5 text-muted-foreground" />
          </Link>
        ) : (
          <p className="mt-2 text-muted-foreground">Você ainda não registrou nenhum treino.</p>
        )}
      </Card>

      <div className="grid grid-cols-4 gap-2">
        <Shortcut to="/treinos" label="Fichas" icon={<ClipboardList className="size-5" strokeWidth={1.5} />} />
        <Link to="/peso" search={{ novo: true }} className={shortcutCls}>
          <Scale className="size-5" strokeWidth={1.5} />
          Peso
        </Link>
        <Shortcut to="/historico" label="Histórico" icon={<History className="size-5" strokeWidth={1.5} />} />
        <Shortcut to="/progressao" label="Progressão" icon={<LineChart className="size-5" strokeWidth={1.5} />} />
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
                  {fmtKg(sessionMetrics(d.featured.sessions[d.featured.sessions.length - 1]?.sets ?? [])?.maxLoad ?? 0)}
                </p>
              </div>
              <p className="text-xs text-muted-foreground">maior carga por treino</p>
            </div>
            <Sparkline values={d.featured.sessions.map((s) => sessionMetrics(s.sets)?.maxLoad ?? 0)} />
          </Link>
        ) : (
          <p className="mt-2 text-muted-foreground">O gráfico aparece depois do seu primeiro treino.</p>
        )}
        {d.records.length > 0 ? (
          <div className="mt-4 border-t border-border pt-4">
            <p className="text-sm font-medium text-muted-foreground">Recordes nos últimos 30 dias</p>
            <ul className="mt-2 space-y-2">
              {d.records.map((r) => (
                <li key={r.key} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2">
                  <Trophy className="size-4 text-primary" strokeWidth={1.75} />
                  <span className="truncate">{r.name}</span>
                  <span className="text-sm text-muted-foreground">
                    <span className="font-semibold text-foreground">{fmtKg(r.weight)}</span> • {fmtShort(r.date)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </Card>

      <Card>
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
          <p className="card-title">Mês contra mês</p>
          <span className="text-xs text-muted-foreground">mês atual até hoje</span>
        </div>
        <div className="mt-2 divide-y divide-border">
          <MonthRow label="Treinos realizados" cur={d.month.workouts} prev={d.prevMonth.workouts} />
          <MonthRow label="Séries realizadas" cur={d.month.sets} prev={d.prevMonth.sets} />
          <MonthRow label="Volume levantado" cur={d.month.volume} prev={d.prevMonth.volume} unit=" kg" />
        </div>
      </Card>

      <Card>
        <WorkoutCalendar days={new Set(d.byDate.keys())} onDay={openDay} />
      </Card>
    </div>
  );
}

const shortcutCls =
  "flex min-h-18 flex-col items-center justify-center gap-1.5 rounded-2xl bg-card px-1 py-3 text-xs text-muted-foreground active:bg-secondary";

function Shortcut({ to, label, icon }: { to: "/treinos" | "/historico" | "/progressao"; label: string; icon: React.ReactNode }) {
  return (
    <Link to={to} className={shortcutCls}>
      {icon}
      {label}
    </Link>
  );
}

function MonthRow({ label, cur, prev, unit = "" }: { label: string; cur: number; prev: number; unit?: string }) {
  const diff = cur - prev;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-3">
      <div className="min-w-0">
        <p className="text-sm text-muted-foreground">{label}</p>
        <p className="text-xl font-bold">
          {fmtNum(cur, 0)}
          {unit}
        </p>
        <p className="text-xs text-subtle">
          mês anterior: {fmtNum(prev, 0)}
          {unit}
        </p>
      </div>
      <DeltaBadge tone={toneOf(diff)}>
        {fmtSigned(diff, 0)}
        {unit}
        {prev > 0 ? ` (${fmtSigned((diff / prev) * 100, 0)}%)` : ""}
      </DeltaBadge>
    </div>
  );
}

function SupplementToday() {
  const { supplements, versions, index } = useSupplementData();
  const today = todayStr();
  const doses = dosesForDay(supplements, versions, index, today, today);
  const s = summarizeDoses(doses);
  const done = s.total > 0 && s.taken === s.total;
  return (
    <Link to="/suplementacao" className="block">
      <Card className={cn("transition-colors duration-500", done && "bg-primary-soft ring-1 ring-primary")}>
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
          <p className={cn("card-title", done && "text-primary")}>
            {done ? "Rotina concluída!" : "Suplementação de hoje"}
          </p>
          <Pill className="size-5 text-primary" strokeWidth={1.75} />
        </div>
        {s.total === 0 ? (
          <>
            <p className="mt-2 text-xl font-bold">Dia sem suplementação</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {supplements.some((x) => !x.deleted_on)
                ? "Nenhum suplemento programado para hoje."
                : "Toque para cadastrar seus suplementos e acompanhar a rotina."}
            </p>
          </>
        ) : (
          <>
            <p className="mt-3 text-4xl font-bold">
              <span className="text-primary">{s.taken}</span> / {s.total}{" "}
              <span className="text-base font-medium text-muted-foreground">
                tomados
              </span>
            </p>
            <ProgressBar
              percent={(s.taken / s.total) * 100}
              label="Suplementos tomados hoje"
              className="mt-4 h-2.5"
            />
            <p className="mt-3 text-sm text-muted-foreground">
              {done
                ? "Todos os suplementos programados para hoje foram registrados."
                : `${s.total} ${s.total === 1 ? "suplemento programado" : "suplementos programados"} • ${
                    s.pending > 0
                      ? `${s.pending === 1 ? "falta 1" : `faltam ${s.pending}`}`
                      : `${s.missed} não ${s.missed === 1 ? "tomado" : "tomados"}`
                  }`}
            </p>
            <ul className="mt-3 flex flex-wrap gap-2">
              {doses.map((d) => (
                <li
                  key={d.supplement.id}
                  className={
                    d.status === "taken"
                      ? "flex items-center gap-1 rounded-full bg-primary-soft px-3 py-1 text-sm text-primary"
                      : "flex items-center gap-1 rounded-full bg-secondary px-3 py-1 text-sm text-muted-foreground"
                  }
                >
                  {d.status === "taken" ? (
                    <Check className="size-3.5" strokeWidth={2.5} />
                  ) : d.status === "missed" ? (
                    <X className="size-3.5" strokeWidth={2} />
                  ) : null}
                  {d.supplement.name}
                </li>
              ))}
            </ul>
          </>
        )}
      </Card>
    </Link>
  );
}

const MEAL_TONE = { correct: "good", free: "warn", off: "bad" } as const;

function MealToday() {
  const { index, logs, goals } = useMealData();
  const today = todayStr();
  const day = MEALS.map((m) => ({ meal: m, log: index.get(`${today}|${m}`) }));
  const s = mealStats(logs, today, today);
  const pending = 4 - s.registered;
  const g = mealGoalsForWeek(goals, today);
  const p = g ? mealGoalProgress(logs, g, today) : null;
  const week = p
    ? MEALS.reduce(
        (a, m) => ({ done: a.done + Math.min(p[m].done, p[m].goal), goal: a.goal + p[m].goal }),
        { done: 0, goal: 0 },
      )
    : null;
  return (
    <Link to="/alimentacao" className="block">
      <Card>
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
          <p className="card-title">Alimentação de hoje</p>
          <Utensils className="size-5 text-primary" strokeWidth={1.75} />
        </div>
        <div className="mt-3 grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3">
          <p className="text-4xl font-bold">
            <span className="text-primary">{s.registered}</span> / 4{" "}
            <span className="text-base font-medium text-muted-foreground">
              refeições
            </span>
          </p>
          {s.percent !== null ? (
            <p className="text-right text-sm text-muted-foreground">
              <span className="text-lg font-bold text-foreground">{fmtNum(s.percent, 0)}%</span>
              <br />
              consistência
            </p>
          ) : null}
        </div>
        <ul className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1.5 text-sm">
          {day.map(({ meal, log }) => (
            <li key={meal} className="flex min-w-0 items-center gap-2">
              {log?.status ? (
                <ToneDot tone={MEAL_TONE[log.status]} />
              ) : (
                <span className="size-3 shrink-0 rounded-full ring-1 ring-subtle ring-inset" />
              )}
              <span
                className="truncate text-muted-foreground"
                title={log?.status ? MEAL_STATUS_LABELS[log.status] : "Pendente"}
              >
                {MEAL_LABELS[meal]}
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-sm text-muted-foreground">
          {pending === 0
            ? "Todas as refeições de hoje foram registradas."
            : pending === 1
              ? "Falta registrar 1 refeição."
              : `Faltam registrar ${pending} refeições.`}
        </p>
        {week && week.goal > 0 ? (
          <div className="mt-4 border-t border-border pt-3">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 text-sm">
              <span className="text-muted-foreground">Metas da semana</span>
              <span>
                <span className="font-semibold text-primary">{week.done}</span> de {week.goal} refeições corretas
              </span>
            </div>
            <ProgressBar
              percent={(week.done / week.goal) * 100}
              label="Metas alimentares da semana"
            />
          </div>
        ) : null}
      </Card>
    </Link>
  );
}

/** Nível, XP e a última medalha, com atalho para o Hall of Fame. */
function LevelCard() {
  const a = useAchievements();
  const last = useMemo(() => {
    let best: (typeof a.medals)[number] | undefined;
    for (const m of a.medals) if (m.unlocked && (!best || (m.progress.date ?? "") > (best.progress.date ?? ""))) best = m;
    return best;
  }, [a.medals]);
  return (
    <Link to="/conquistas" aria-label="Abrir Conquistas" className="block">
      <Card className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-4">
        <LevelHero a={a} compact />
        <div className="flex items-center gap-1">
          {last ? <Medal rarity={last.def.rarity} icon={last.def.icon} unlocked size={36} /> : null}
          <ChevronRight className="size-5 text-muted-foreground" />
        </div>
      </Card>
    </Link>
  );
}

function WeekStat({ value, label, sub }: { value: number; label: string; sub?: string | undefined }) {
  return (
    <div className="flex min-w-0 flex-col-reverse justify-end px-1">
      <dt className="mt-0.5 text-xs leading-tight text-muted-foreground">
        {label}
        {sub ? <span className="block text-subtle">{sub}</span> : null}
      </dt>
      <dd className="text-2xl font-bold">{fmtNum(value)}</dd>
    </div>
  );
}
