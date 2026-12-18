import { NutritionSwitch } from "@/components/nutrition-switch";
import { createFileRoute } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight, Minus, Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { TrendChart, type ChartPoint } from "@/components/line-chart";
import {
  btnPrimary,
  Card,
  Chip,
  DeltaBadge,
  iconBtn,
  PageHeader,
  toneOf as deltaTone,
} from "@/components/mt";
import { MiniStat, MonthNav, ProgressBar } from "@/components/rotina";
import { TONE_CLS, ToneCalendar, ToneDot } from "@/components/tone-calendar";
import { useAction, useMealData } from "@/hooks/use-app-data";
import {
  addDays,
  goalsFulfilment,
  MEAL_LABELS,
  MEAL_STATUS_LABELS,
  mealDayTone,
  mealGoalProgress,
  mealGoalsForWeek,
  MEALS,
  mealStats,
  monthRange,
  pointsDiff,
  shiftMonth,
  weekStart,
  type MealKey,
  type MealLog,
  type MealStats,
  type MealStatus,
  type Tone,
} from "@/lib/calc";
import { saveMealGoals, setMeal } from "@/lib/data";
import { fmtNum, fmtShort, fmtSigned, fmtWeekdayShort, todayStr } from "@/lib/format";
import { clean, isDay, pageHead } from "@/lib/head";
import { cn } from "@/lib/utils";

type Aba = "calendario" | "metas" | "indicadores";
interface Search {
  aba?: Aba;
  dia?: string;
  mes?: string;
  semana?: string;
}

export const Route = createFileRoute("/_authenticated/alimentacao")({
  validateSearch: (s: Record<string, unknown>): Search => {
    const a = s["aba"];
    const m = s["mes"];
    return clean<Search>({
      aba: a === "calendario" || a === "metas" || a === "indicadores" ? a : undefined,
      dia: isDay(s["dia"]) ? s["dia"] : undefined,
      mes: typeof m === "string" && /^\d{4}-\d{2}$/.test(m) ? m : undefined,
      semana: isDay(s["semana"]) ? s["semana"] : undefined,
    });
  },
  head: () =>
    pageHead(
      "Alimentação",
      "Registro diário das refeições, metas da semana e consistência alimentar.",
    ),
  component: Alimentacao,
});

const TABS: { id: Aba | undefined; label: string }[] = [
  { id: undefined, label: "Registro" },
  { id: "calendario", label: "Calendário" },
  { id: "metas", label: "Metas da semana" },
  { id: "indicadores", label: "Indicadores" },
];

const MEAL_LEGEND: { tone: Tone; label: string }[] = [
  { tone: "good", label: "Tudo correto" },
  { tone: "warn", label: "Teve refeição livre" },
  { tone: "bad", label: "Fora do planejado" },
  { tone: "none", label: "Sem registro" },
];

const STATUS_TONE: Record<MealStatus, Tone> = { correct: "good", free: "warn", off: "bad" };
const STATUS_ORDER: MealStatus[] = ["correct", "free", "off"];
const STATUS_SHORT: Record<MealStatus, string> = {
  correct: "Correta",
  free: "Livre",
  off: "Fora do plano",
};

type SetSearch = (patch: Partial<{ [K in keyof Search]: Search[K] | undefined }>) => void;

function Alimentacao() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const set: SetSearch = (patch) =>
    void navigate({ to: ".", search: clean<Search>({ ...search, ...patch }), replace: true });

  return (
    <div>
      <PageHeader title="Nutrição" back={false} />
      <NutritionSwitch current="/alimentacao" />
      <div className="-mx-5 mb-4 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none]">
        {TABS.map((t) => (
          <Chip
            key={t.label}
            active={search.aba === t.id}
            onClick={() => set({ aba: t.id, semana: undefined })}
          >
            {t.label}
          </Chip>
        ))}
      </div>
      <div key={search.aba ?? "registro"} className="animate-page">
        {search.aba === "calendario" ? (
          <CalendarView search={search} set={set} />
        ) : search.aba === "metas" ? (
          <GoalsView search={search} set={set} />
        ) : search.aba === "indicadores" ? (
          <StatsView search={search} set={set} />
        ) : (
          <DayView search={search} set={set} />
        )}
      </div>
    </div>
  );
}

// ---------- Registro do dia ----------

function DayView({ search, set }: { search: Search; set: SetSearch }) {
  const { index, byDate } = useMealData();
  const today = todayStr();
  const day = search.dia && search.dia <= today ? search.dia : today;
  const logs = byDate.get(day) ?? [];
  const s = mealStats(logs, day, day);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between rounded-2xl bg-card px-2 py-1">
        <button
          type="button"
          aria-label="Dia anterior"
          className={iconBtn}
          onClick={() => set({ dia: addDays(day, -1) })}
        >
          <ChevronLeft className="size-5" strokeWidth={1.75} />
        </button>
        <div className="text-center">
          <p className="font-semibold">{day === today ? "Hoje" : fmtWeekdayShort(day)}</p>
          <p className="text-xs text-muted-foreground">
            {s.registered} de 4 registradas
            {s.percent !== null ? ` • ${fmtNum(s.percent, 0)}% de consistência` : ""}
          </p>
        </div>
        <button
          type="button"
          aria-label="Próximo dia"
          className={iconBtn}
          disabled={day >= today}
          onClick={() => set({ dia: addDays(day, 1) === today ? undefined : addDays(day, 1) })}
        >
          <ChevronRight className="size-5" strokeWidth={1.75} />
        </button>
      </div>
      {MEALS.map((m) => (
        <MealCard key={`${day}-${m}`} date={day} meal={m} log={index.get(`${day}|${m}`)} />
      ))}
      <p className="px-1 text-xs text-subtle">
        Tudo é salvo na hora. Toque de novo na opção marcada para voltar a pendente.
      </p>
    </div>
  );
}

function MealCard({ date, meal, log }: { date: string; meal: MealKey; log: MealLog | undefined }) {
  const saved = log?.note ?? "";
  const [note, setNote] = useState(saved);
  const [noteOpen, setNoteOpen] = useState(!!saved);
  const act = useAction(setMeal, ["meals"]);
  // Mostra a escolha na hora; se a gravação falhar, volta ao que está salvo.
  const status = act.isPending && act.variables ? act.variables.status : (log?.status ?? null);

  const pick = (st: MealStatus) =>
    act.mutate({ date, meal, status: status === st ? null : st, note: saved || null });
  const saveNote = () => {
    const n = note.trim();
    if (n !== saved) act.mutate({ date, meal, status, note: n || null });
  };

  return (
    <Card className="p-4">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <p className="text-lg font-semibold">{MEAL_LABELS[meal]}</p>
        <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
          {status ? <ToneDot key={status} tone={STATUS_TONE[status]} className="animate-pop" /> : null}
          {status ? MEAL_STATUS_LABELS[status] : "Pendente"}
        </span>
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2">
        {STATUS_ORDER.map((st) => (
          <button
            key={st}
            type="button"
            aria-pressed={status === st}
            disabled={act.isPending}
            onClick={() => pick(st)}
            className={cn(
              "min-h-12 rounded-xl px-1 text-sm font-semibold transition duration-200",
              status === st ? TONE_CLS[STATUS_TONE[st]] : "bg-secondary text-muted-foreground",
            )}
          >
            {STATUS_SHORT[st]}
          </button>
        ))}
      </div>
      {noteOpen ? (
        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          onBlur={saveNote}
          autoFocus={!saved}
          maxLength={280}
          rows={2}
          placeholder="Observação (opcional)"
          aria-label={`Observação do ${MEAL_LABELS[meal].toLowerCase()}`}
          className="mt-3 w-full rounded-xl bg-secondary px-4 py-3 text-base text-foreground outline-hidden placeholder:text-muted-foreground/50 focus-visible:ring-2 focus-visible:ring-primary"
        />
      ) : (
        <button
          type="button"
          className="mt-3 text-sm font-semibold text-primary"
          onClick={() => setNoteOpen(true)}
        >
          + Adicionar observação
        </button>
      )}
    </Card>
  );
}

// ---------- Calendário ----------

function CalendarView({ search, set }: { search: Search; set: SetSearch }) {
  const { index, byDate } = useMealData();
  const today = todayStr();
  const day = search.dia ?? today;
  const month = search.mes ?? day.slice(0, 7);

  return (
    <div className="space-y-4">
      <Card>
        <ToneCalendar
          month={month}
          onMonth={(mes) => set({ mes })}
          toneOf={(d) => mealDayTone(byDate.get(d) ?? [])}
          selected={day}
          onSelect={(dia) => set({ dia, mes: dia.slice(0, 7) })}
          legend={MEAL_LEGEND}
        />
      </Card>
      <Card>
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
          <p className="font-semibold">{day === today ? "Hoje" : fmtWeekdayShort(day)}</p>
          {day <= today ? (
            <button
              type="button"
              className="text-sm font-semibold text-primary"
              onClick={() =>
                set({ aba: undefined, dia: day === today ? undefined : day, mes: undefined })
              }
            >
              Editar este dia
            </button>
          ) : null}
        </div>
        <ul className="mt-3 divide-y divide-border">
          {MEALS.map((m) => {
            const l = index.get(`${day}|${m}`);
            return (
              <li key={m} className="py-3">
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
                  <span>{MEAL_LABELS[m]}</span>
                  <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
                    {l?.status ? <ToneDot tone={STATUS_TONE[l.status]} /> : null}
                    {l?.status ? MEAL_STATUS_LABELS[l.status] : day > today ? "—" : "Pendente"}
                  </span>
                </div>
                {l?.note ? (
                  <p className="mt-1 text-sm break-words text-subtle">“{l.note}”</p>
                ) : null}
              </li>
            );
          })}
        </ul>
      </Card>
    </div>
  );
}

// ---------- Metas da semana ----------

function GoalsView({ search, set }: { search: Search; set: SetSearch }) {
  const { logs, goals } = useMealData();
  const today = todayStr();
  const thisWeek = weekStart(today);
  const week =
    search.semana && weekStart(search.semana) < thisWeek ? weekStart(search.semana) : thisWeek;
  const g = mealGoalsForWeek(goals, week);
  const progress = g ? mealGoalProgress(logs, g, week) : null;
  const totals = progress
    ? MEALS.reduce(
        (a, m) => ({
          done: a.done + Math.min(progress[m].done, progress[m].goal),
          goal: a.goal + progress[m].goal,
        }),
        { done: 0, goal: 0 },
      )
    : null;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between rounded-2xl bg-card px-2 py-1">
        <button
          type="button"
          aria-label="Semana anterior"
          className={iconBtn}
          onClick={() => set({ semana: addDays(week, -7) })}
        >
          <ChevronLeft className="size-5" strokeWidth={1.75} />
        </button>
        <div className="text-center">
          <p className="font-semibold">
            {week === thisWeek ? "Esta semana" : `Semana de ${fmtShort(week)}`}
          </p>
          <p className="text-xs text-muted-foreground">
            {fmtShort(week)} a {fmtShort(addDays(week, 6))}
          </p>
        </div>
        <button
          type="button"
          aria-label="Próxima semana"
          className={iconBtn}
          disabled={week >= thisWeek}
          onClick={() =>
            set({ semana: addDays(week, 7) >= thisWeek ? undefined : addDays(week, 7) })
          }
        >
          <ChevronRight className="size-5" strokeWidth={1.75} />
        </button>
      </div>

      {progress && totals ? (
        <Card>
          <p className="card-title">Meta x resultado</p>
          <p className="mt-2 text-4xl font-bold">
            <span className="text-primary">{totals.done}</span> / {totals.goal}{" "}
            <span className="text-base font-medium text-muted-foreground">
              dias cumpridos
            </span>
          </p>
          <ProgressBar
            percent={totals.goal ? (totals.done / totals.goal) * 100 : 100}
            label="Progresso das metas da semana"
            className="h-2.5"
          />
          <ul className="mt-5 space-y-4">
            {MEALS.map((m) => {
              const p = progress[m];
              return (
                <li key={m}>
                  <div className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-2">
                    <span className="font-semibold">{MEAL_LABELS[m]}</span>
                    <span className="text-sm text-muted-foreground">
                      <span
                        className={cn(
                          "font-semibold",
                          p.reached ? "text-primary" : "text-foreground",
                        )}
                      >
                        {p.done}
                      </span>{" "}
                      de {p.goal} {p.goal === 1 ? "dia" : "dias"} • {p.percent}%
                    </span>
                  </div>
                  <ProgressBar
                    percent={p.percent}
                    label={`Meta do ${MEAL_LABELS[m].toLowerCase()}`}
                  />
                  {p.reached && p.goal > 0 ? (
                    <p className="mt-1 text-xs font-semibold text-primary">Meta atingida</p>
                  ) : null}
                </li>
              );
            })}
          </ul>
          <p className="mt-4 text-xs text-subtle">
            Conta só os dias em que a refeição foi correta. A refeição livre não cumpre a meta, mas também não conta como erro.
          </p>
        </Card>
      ) : week !== thisWeek ? (
        <Card>
          <p className="text-muted-foreground">Nenhuma meta estava definida nesta semana.</p>
        </Card>
      ) : null}

      {week === thisWeek ? (
        <GoalsForm key={JSON.stringify(g)} initial={g} weekStart={thisWeek} />
      ) : null}
    </div>
  );
}

function GoalsForm({
  initial,
  weekStart: ws,
}: {
  initial: Record<MealKey, number> | null;
  weekStart: string;
}) {
  const [v, setV] = useState<Record<MealKey, number>>(
    initial
      ? {
          breakfast: initial.breakfast,
          lunch: initial.lunch,
          snack: initial.snack,
          dinner: initial.dinner,
        }
      : { breakfast: 7, lunch: 7, snack: 7, dinner: 7 },
  );
  const save = useAction(saveMealGoals, ["mealGoals"], { success: "Metas da semana salvas." });
  const changed = !initial || MEALS.some((m) => initial[m] !== v[m]);
  const step = (m: MealKey, n: number) =>
    setV((x) => ({ ...x, [m]: Math.max(0, Math.min(7, x[m] + n)) }));

  return (
    <Card>
      <p className="text-lg font-semibold">{initial ? "Ajustar metas" : "Defina suas metas"}</p>
      <p className="mt-1 text-sm text-muted-foreground">
        Em quantos dias da semana você quer cumprir o planejamento de cada refeição. Vale a partir
        desta semana; as semanas anteriores não mudam.
      </p>
      <ul className="mt-4 space-y-2">
        {MEALS.map((m) => (
          <li key={m} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
            <span>{MEAL_LABELS[m]}</span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label={`Diminuir meta do ${MEAL_LABELS[m].toLowerCase()}`}
                className={cn(iconBtn, "bg-secondary")}
                disabled={v[m] <= 0}
                onClick={() => step(m, -1)}
              >
                <Minus className="size-4" strokeWidth={2} />
              </button>
              <span className="w-16 text-center text-lg font-bold">
                {v[m]}{" "}
                <span className="text-xs font-normal text-muted-foreground">
                  {v[m] === 1 ? "dia" : "dias"}
                </span>
              </span>
              <button
                type="button"
                aria-label={`Aumentar meta do ${MEAL_LABELS[m].toLowerCase()}`}
                className={cn(iconBtn, "bg-secondary")}
                disabled={v[m] >= 7}
                onClick={() => step(m, 1)}
              >
                <Plus className="size-4" strokeWidth={2} />
              </button>
            </div>
          </li>
        ))}
      </ul>
      <button
        type="button"
        className={cn(btnPrimary, "mt-5")}
        disabled={!changed || save.isPending}
        onClick={() => save.mutate({ week_start: ws, ...v })}
      >
        {save.isPending ? "Salvando…" : "Salvar metas"}
      </button>
    </Card>
  );
}

// ---------- Indicadores ----------

function StatsView({ search, set }: { search: Search; set: SetSearch }) {
  const { logs, goals } = useMealData();
  const today = todayStr();
  const month = search.mes ?? today.slice(0, 7);

  const d = useMemo(() => {
    const w = weekStart(today);
    const pw = addDays(w, -7);
    const r = monthRange(month);
    const pr = monthRange(shiftMonth(month, -1));
    const weeks: ChartPoint[] = [];
    for (let i = 7; i >= 0; i--) {
      const ws = addDays(w, -7 * i);
      const s = mealStats(logs, ws, addDays(ws, 6));
      if (s.percent !== null) weeks.push({ label: fmtShort(ws), value: s.percent });
    }
    return {
      week: mealStats(logs, w, addDays(w, 6)),
      prevWeek: mealStats(logs, pw, addDays(pw, 6)),
      month: mealStats(logs, r.from, r.to),
      prevMonth: mealStats(logs, pr.from, pr.to),
      goalsMonth: goalsFulfilment(logs, goals, r.from, r.to, today),
      weeks,
    };
  }, [logs, goals, month, today]);

  return (
    <div className="space-y-4">
      <StatsCard
        title="Esta semana"
        s={d.week}
        prev={d.prevWeek}
        prevLabel="com a semana anterior"
      />
      <MonthNav month={month} onMonth={(mes) => set({ mes })} />
      <StatsCard
        title="Resultado do mês"
        s={d.month}
        prev={d.prevMonth}
        prevLabel="com o mês anterior"
      />

      <Card>
        <p className="text-lg font-semibold">Por refeição no mês</p>
        <ul className="mt-3 space-y-4">
          {MEALS.map((m) => {
            const c = d.month.byMeal[m];
            const total = c.correct + c.free + c.off;
            return (
              <li key={m}>
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-2">
                  <span className="font-semibold">{MEAL_LABELS[m]}</span>
                  <span className="text-sm text-muted-foreground">
                    <span className="font-semibold text-primary">{c.correct}</span> corretas •{" "}
                    {c.free} livres • {c.off} fora
                  </span>
                </div>
                <div className="mt-1.5 flex h-2 overflow-hidden rounded-full bg-secondary">
                  {total > 0
                    ? STATUS_ORDER.map((st) => (
                        <div
                          key={st}
                          className={TONE_CLS[STATUS_TONE[st]]}
                          style={{ width: `${(c[st] / total) * 100}%` }}
                        />
                      ))
                    : null}
                </div>
              </li>
            );
          })}
        </ul>
        <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-xs text-muted-foreground">
          {STATUS_ORDER.map((st) => (
            <li key={st} className="flex items-center gap-1.5">
              <ToneDot tone={STATUS_TONE[st]} />
              {MEAL_STATUS_LABELS[st]}
            </li>
          ))}
        </ul>
      </Card>

      <Card>
        <p className="text-lg font-semibold">Metas semanais no mês</p>
        {d.goalsMonth.total > 0 ? (
          <>
            <p className="mt-2 text-3xl font-bold">
              <span className="text-primary">{d.goalsMonth.met}</span> / {d.goalsMonth.total}
              <span className="text-base font-semibold text-muted-foreground">
                {" "}
                metas cumpridas
              </span>
            </p>
            <ProgressBar
              percent={(d.goalsMonth.met / d.goalsMonth.total) * 100}
              label="Metas cumpridas no mês"
            />
            <p className="mt-2 text-xs text-subtle">
              Cada semana tem uma meta por refeição (4 por semana). A semana atual ainda está em
              andamento.
            </p>
          </>
        ) : (
          <p className="mt-2 text-sm text-muted-foreground">
            Defina suas metas na aba Metas da semana para acompanhar aqui.
          </p>
        )}
      </Card>

      <Card>
        <p className="text-lg font-semibold">Consistência por semana</p>
        {d.weeks.length >= 2 ? (
          <div className="mt-3">
            <TrendChart data={d.weeks} height={180} />
          </div>
        ) : (
          <p className="mt-2 text-sm text-muted-foreground">
            O gráfico aparece depois de duas semanas com refeições registradas.
          </p>
        )}
      </Card>
    </div>
  );
}

function StatsCard({
  title,
  s,
  prev,
  prevLabel,
}: {
  title: string;
  s: MealStats;
  prev: MealStats;
  prevLabel: string;
}) {
  const diff = pointsDiff(s.percent, prev.percent);
  return (
    <Card>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <p className="card-title">{title}</p>
        {diff !== null ? (
          <DeltaBadge tone={deltaTone(diff)}>{fmtSigned(diff, 1)} p.p.</DeltaBadge>
        ) : null}
      </div>
      {s.percent === null ? (
        <p className="mt-2 text-muted-foreground">Nenhuma refeição registrada nesse período.</p>
      ) : (
        <>
          <p className="mt-2 text-4xl font-bold">
            <span className="text-primary">{fmtNum(s.percent, 1)}%</span>{" "}
            <span className="text-base font-medium text-muted-foreground">
              de consistência
            </span>
          </p>
          <ProgressBar percent={s.percent} label={`Consistência: ${title}`} />
          <div className="mt-4 grid grid-cols-3 gap-2">
            <MiniStat label="Corretas" value={s.correct} accent />
            <MiniStat label="Livres" value={s.free} />
            <MiniStat label="Fora do plano" value={s.off} />
          </div>
          <p className="mt-3 text-sm text-muted-foreground">
            {s.registered} {s.registered === 1 ? "refeição registrada" : "refeições registradas"}.{" "}
            {diff === null
              ? `Sem dados ${prevLabel} para comparar.`
              : `Comparação ${prevLabel}: ${fmtSigned(diff, 1)} pontos percentuais.`}
          </p>
        </>
      )}
    </Card>
  );
}
