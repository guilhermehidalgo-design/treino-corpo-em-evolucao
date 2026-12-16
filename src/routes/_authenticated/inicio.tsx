import { createFileRoute, Link } from "@tanstack/react-router";
import { ChevronRight, ClipboardList, Dumbbell, History, Layers, Flag, LineChart, PlusCircle, Scale, Target, Trophy } from "lucide-react";
import { useMemo } from "react";
import { Sparkline } from "@/components/line-chart";
import { Card, DeltaBadge, toneOf } from "@/components/mt";
import { WorkoutCalendar } from "@/components/workout-calendar";
import { useCommitments, useGoals, useHistory, useProfile, useWeights, useWorkouts } from "@/hooks/use-app-data";
import { daysUntil, goalForWeek, isLoadRecord, sessionMetrics, splitCommitments, weekIndex, weeklyGoalProgress, weekStreaks } from "@/lib/calc";
import { groupByDate, sumTotals, workoutTotals } from "@/lib/derive";
import { addDaysStr, dayStr, fmtDayMonth, fmtKg, fmtNum, fmtShort, fmtSigned, fmtWeekdayLong, parseDay, todayStr } from "@/lib/format";
import { pageHead } from "@/lib/head";

export const Route = createFileRoute("/_authenticated/inicio")({
  head: () => pageHead("Início", "Seu painel de treinos, peso e evolução."),
  component: Inicio,
});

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
      <header className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 border-b border-border pt-4 pb-6">
        <div>
          <p className="text-3xl leading-none font-extrabold tracking-tight">MY TRAINING</p>
          <p className="mt-1.5 text-sm tracking-wide text-muted-foreground">YOUR PERSONAL PERFORMANCE</p>
        </div>
        <Link
          to="/progressao"
          aria-label="Ver progressão de cargas"
          className="flex size-12 items-center justify-center rounded-2xl bg-primary text-primary-foreground"
        >
          <LineChart className="size-5" strokeWidth={2} />
        </Link>
      </header>

      <section className="pt-2 pb-1">
        <p className="label-caps">{fmtWeekdayLong(today)}</p>
        <h1 className="mt-2 text-4xl font-extrabold tracking-tight">Vamos evoluir{firstName ? `, ${firstName}` : ""}.</h1>
        <p className="mt-2 text-lg text-muted-foreground">Acompanhe seu desempenho e mantenha a consistência.</p>
      </section>

      <div className="grid grid-cols-2 gap-3">
        <BigStat icon={<Dumbbell className="size-5" strokeWidth={1.75} />} value={d.month.workouts} label="Treinos no mês" />
        <BigStat icon={<Layers className="size-5" strokeWidth={1.75} />} value={d.totalSets} label="Séries realizadas" />
        <BigStat value={d.weekCount} label="Treinos nesta semana" />
        <BigStat
          value={d.streak.current}
          label={d.streak.current === 1 ? "Semana seguida" : "Semanas seguidas"}
          sub={`Maior sequência: ${d.streak.longest}`}
        />
      </div>

      <Card className={goal.reached ? "bg-primary-soft ring-1 ring-primary" : ""}>
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
          <p className={goal.reached ? "label-caps text-primary" : "label-caps"}>
            {goal.reached ? "Meta semanal concluída!" : "Meta semanal"}
          </p>
          <Target className="size-5 text-primary" strokeWidth={1.75} />
        </div>
        <p className="mt-3 text-4xl font-bold">
          <span className="text-primary">{goal.done}</span> / {goal.goal}{" "}
          <span className="text-base font-semibold tracking-wide text-muted-foreground">{goal.goal === 1 ? "TREINO" : "TREINOS"}</span>
        </p>
        <div
          role="progressbar"
          aria-label="Progresso da meta semanal"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={goal.percent}
          className="mt-4 h-2.5 overflow-hidden rounded-full bg-secondary"
        >
          <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${goal.percent}%` }} />
        </div>
        <p className="mt-3 text-sm text-muted-foreground">
          {goal.reached
            ? `${goal.done} de ${goal.goal} ${goal.goal === 1 ? "treino realizado" : "treinos realizados"}.`
            : goal.remaining === 1
              ? "Falta 1 treino para atingir sua meta."
              : `Faltam ${goal.remaining} treinos para atingir sua meta.`}
        </p>
      </Card>

      <Link to="/perfil" hash="compromissos" className="block">
        <Card>
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
            <p className="label-caps">Próximo desafio</p>
            <Flag className="size-5 text-primary" strokeWidth={1.75} />
          </div>
          {next ? (
            <>
              <p className="mt-3 text-xl leading-tight font-bold break-words uppercase">{next.name}</p>
              {next.distance ? <p className="mt-1 font-semibold tracking-wide text-muted-foreground uppercase">{next.distance}</p> : null}
              <p className="mt-3 text-2xl font-bold tracking-wide text-primary">
                {nextDays === 0 ? "É HOJE!" : nextDays === 1 ? "FALTA 1 DIA" : `FALTAM ${nextDays} DIAS`}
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
            <p className="text-lg font-semibold">Meu peso atual</p>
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

      <Link
        to="/registrar"
        className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-2xl bg-primary p-5 text-primary-foreground active:scale-[0.99]"
      >
        <div>
          <p className="text-xl font-bold tracking-wide">REGISTRAR TREINO</p>
          <p className="mt-0.5">Comece uma nova sessão</p>
        </div>
        <PlusCircle className="size-7" strokeWidth={1.75} />
      </Link>

      <Card>
        <p className="text-lg font-semibold">Último treino</p>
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
          <p className="text-lg font-semibold">Progressão de cargas</p>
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
            <p className="label-caps">Recordes nos últimos 30 dias</p>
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
          <p className="text-lg font-semibold">Mês contra mês</p>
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

function BigStat({ icon, value, label, sub }: { icon?: React.ReactNode; value: number; label: string; sub?: string }) {
  return (
    <Card>
      {icon ? <div className="mb-3 text-primary">{icon}</div> : null}
      <p className="text-4xl font-bold">{fmtNum(value, 0)}</p>
      <p className="mt-2 text-muted-foreground">{label}</p>
      {sub ? <p className="mt-0.5 text-xs text-subtle">{sub}</p> : null}
    </Card>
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
