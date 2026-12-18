// Conquistas, XP e níveis do My Training.
// Tudo é derivado dos registros reais (treinos, pesagens, refeições, doses): nada é guardado à parte.
// Assim uma medalha nunca é dada duas vezes, e editar ou excluir um registro recalcula tudo sozinho.
// Coberto por src/test/achievements.test.ts.

import {
  addDays,
  ageOn,
  monthRange,
  shiftMonth,
  DEFAULT_WEEKLY_GOAL,
  dosesForDay,
  goalForWeek,
  indexDoses,
  isLoadRecord,
  MEAL_LABELS,
  MEALS,
  mealGoalsForWeek,
  sessionMetrics,
  summarizeDoses,
  weekdayOf,
  weekIndex,
  weekStart,
  type DoseLog,
  type GoalEntry,
  type MealGoals,
  type MealKey,
  type MealLog,
  type ScheduleVersion,
  type SupplementInfo,
} from "./calc";
import type { Workout } from "./data";
import {
  fmtDuration,
  matchesDistance,
  RUN_DISTANCES,
  runGoalForWeek,
  type Run,
  type RunDistance,
  type RunGoal,
  type RunRecords,
} from "./runs";
import { buildHistory } from "./derive";

// ---------- Catálogo ----------

export type Rarity = "bronze" | "silver" | "gold" | "platinum" | "diamond" | "legendary";
export const RARITY_LABEL: Record<Rarity, string> = {
  bronze: "Bronze",
  silver: "Prata",
  gold: "Ouro",
  platinum: "Platina",
  diamond: "Diamante",
  legendary: "Lendária",
};

export type Category =
  | "inicio"
  | "consistencia"
  | "forca"
  | "corpo"
  | "marcos"
  | "secretas"
  | "alimentacao"
  | "suplementacao"
  | "corrida";
export const CATEGORIES: { id: Category; label: string }[] = [
  { id: "inicio", label: "Primeiros Passos" },
  { id: "consistencia", label: "Consistência" },
  { id: "forca", label: "Força e Performance" },
  { id: "corrida", label: "Corrida" },
  { id: "corpo", label: "Evolução Corporal" },
  { id: "marcos", label: "Grandes Marcos" },
  { id: "secretas", label: "Conquistas Secretas" },
  { id: "alimentacao", label: "Alimentação" },
  { id: "suplementacao", label: "Suplementação" },
];

export interface Progress {
  /** Dia local em que a conquista foi alcançada; nulo = bloqueada. */
  date: string | null;
  current: number;
  target: number;
  /** Texto do progresso, ex.: "72 / 100 treinos". */
  label?: string;
  /** Motivo quando ainda não dá para conquistar (ex.: falta a data de nascimento). */
  unavailable?: string;
}

export interface MedalDef {
  id: number;
  name: string;
  category: Category;
  rarity: Rarity;
  xp: number;
  description: string;
  condition: string;
  icon: string;
  secret?: boolean;
  evaluate: (f: Facts) => Progress;
}

// ---------- Fatos derivados dos registros ----------

export interface AchievementInput {
  workouts: Workout[];
  weights: { entry_date: string; weight_kg: number }[];
  templates: { created_at: string }[];
  goals: GoalEntry[];
  supplements: (SupplementInfo & { name?: string; created_at: string })[];
  versions: ScheduleVersion[];
  doseLogs: DoseLog[];
  meals: MealLog[];
  mealGoals: MealGoals[];
  birthDate: string | null;
  today: string;
  runs?: Run[];
  runGoals?: RunGoal[];
  runRecords?: RunRecords;
}

interface Dated {
  date: string;
}
export interface RecordEvent extends Dated {
  key: string;
  name: string;
  weight: number;
}
/** Recorde de corrida numa distância: cada vez que o melhor tempo dela melhorou. */
export interface RunPR extends Dated {
  distance: RunDistance;
  label: string;
  seconds: number;
  /** Superou um recorde que já existia (o primeiro tempo de cada distância não conta). */
  improved: boolean;
  source: "manual" | "run";
}
interface WeekResult {
  monday: string;
  /** Dia em que a meta da semana foi atingida (nulo = não atingida). */
  reached: string | null;
  done: number;
  goal: number;
}
interface SuppWeek {
  monday: string;
  scheduled: number;
  taken: number;
  percent: number | null;
}
interface MealWeek {
  monday: string;
  hasGoals: boolean;
  anyMet: string | null;
  allMet: string | null;
  metCount: number;
  goalCount: number;
}

export interface Facts {
  today: string;
  workoutDates: string[]; // treinos válidos em ordem cronológica
  workouts: Workout[]; // treinos válidos em ordem cronológica
  records: RecordEvent[];
  volumeSteps: { date: string; total: number }[];
  totalVolume: number;
  positiveEvolution: string[]; // dia em que cada exercício superou a 1ª carga
  weeks: WeekResult[]; // da 1ª semana com treino até a atual
  weightDays: string[];
  weightWeeks: number[]; // índice de semana de cada semana com pesagem (ordem)
  weightWeekDates: string[];
  templateDates: string[];
  mealDays: string[]; // dias com ao menos uma refeição registrada
  mealDayCount: Map<string, number>;
  mealFirst: Partial<Record<MealKey, string>>;
  firstMeal: string | null;
  mealWeeks: MealWeek[];
  suppCreated: string[];
  takenDoses: string[]; // dia de cada dose tomada, em ordem
  doseDays: { date: string; scheduled: number; taken: number }[]; // dias com doses vencidas
  suppWeeks: SuppWeek[]; // semanas já encerradas
  dayDoses: Map<string, { total: number; taken: number }>;
  firstActivity: string | null;
  birthDate: string | null;
  runs: Run[]; // corridas em ordem cronológica
  runDates: string[];
  runKmSteps: { date: string; total: number }[];
  runTotalKm: number;
  runWeeks: { monday: string; goal: number | null; reached: string | null }[];
  runPRs: RunPR[];
  runGoalSet: string | null;
  runGoals: RunGoal[];
}

const sortDates = (a: string[]) => [...a].sort();
const nth = (dates: string[], n: number): string | null => dates[n - 1] ?? null;
const uniq = (a: string[]) => [...new Set(a)];

/** Dia local de um horário ISO. */
export function localDay(iso: string): string {
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
function monthsAfter(date: string, n: number): string {
  const [y, m, d] = date.split("-").map(Number);
  const t = new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1 + n, 1));
  const last = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate();
  return `${t.toISOString().slice(0, 7)}-${String(Math.min(d ?? 1, last)).padStart(2, "0")}`;
}
const mondayOf = (wi: number) => new Date((wi * 7 - 3) * 86400000).toISOString().slice(0, 10);
const isLastDayOfMonth = (date: string) => addDays(date, 1).slice(8) === "01";
const hourOf = (iso: string) => new Date(iso).getHours();

export function isValidWorkout(w: Workout): boolean {
  return w.exercises.some((e) => e.sets.length > 0);
}

export function buildFacts(input: AchievementInput): Facts {
  const { today } = input;
  const ws = input.workouts
    .filter(isValidWorkout)
    .sort(
      (a, b) =>
        a.workout_date.localeCompare(b.workout_date) ||
        a.performed_at.localeCompare(b.performed_at),
    );
  const workoutDates = ws.map((w) => w.workout_date);

  // Recordes e evolução por exercício (mesma regra da Progressão).
  const history = buildHistory([...ws].reverse(), []);
  const records: RecordEvent[] = [];
  const positiveEvolution: string[] = [];
  for (const h of history.values()) {
    const first = h.sessions[0] ? sessionMetrics(h.sessions[0].sets) : null;
    let evolved = false;
    h.sessions.forEach((s, i) => {
      const m = sessionMetrics(s.sets);
      if (isLoadRecord(h.sessions, i))
        records.push({ date: s.date, key: h.key, name: h.name, weight: m?.maxLoad ?? 0 });
      if (!evolved && first && m && i > 0 && m.maxLoad > first.maxLoad) {
        evolved = true;
        positiveEvolution.push(s.date);
      }
    });
  }
  records.sort((a, b) => a.date.localeCompare(b.date));
  positiveEvolution.sort();

  let totalVolume = 0;
  const volumeSteps: { date: string; total: number }[] = [];
  for (const w of ws) {
    for (const e of w.exercises) for (const s of e.sets) totalVolume += s.reps * s.weight_kg;
    volumeSteps.push({ date: w.workout_date, total: totalVolume });
  }

  // Semanas de treino: meta da semana (a que valia nela) e o dia em que foi atingida.
  const weeks: WeekResult[] = [];
  if (ws.length) {
    const byWeek = new Map<number, string[]>();
    for (const d of workoutDates)
      byWeek.set(weekIndex(d), [...(byWeek.get(weekIndex(d)) ?? []), d]);
    const last = weekIndex(today);
    for (let wi = weekIndex(workoutDates[0] ?? today); wi <= last; wi++) {
      const monday = mondayOf(wi);
      const goal = goalForWeek(input.goals, monday) || DEFAULT_WEEKLY_GOAL;
      const days = byWeek.get(wi) ?? [];
      weeks.push({ monday, goal, done: days.length, reached: nth(days, goal) });
    }
  }

  // Peso.
  const weightDays = uniq(sortDates(input.weights.map((w) => w.entry_date)));
  const weightWeeks: number[] = [];
  const weightWeekDates: string[] = [];
  for (const d of weightDays) {
    const wi = weekIndex(d);
    if (weightWeeks[weightWeeks.length - 1] !== wi) {
      weightWeeks.push(wi);
      weightWeekDates.push(d);
    }
  }

  // Alimentação: só refeições com classificação (pendentes não contam).
  const reg = input.meals.filter((m) => m.status !== null);
  const mealDayCount = new Map<string, number>();
  const mealFirst: Partial<Record<MealKey, string>> = {};
  for (const m of reg) {
    mealDayCount.set(m.log_date, (mealDayCount.get(m.log_date) ?? 0) + 1);
    const f = mealFirst[m.meal];
    if (!f || m.log_date < f) mealFirst[m.meal] = m.log_date;
  }
  const mealDays = sortDates([...mealDayCount.keys()]);

  // Metas alimentares por semana: só refeição correta cumpre a meta.
  const mealWeeks: MealWeek[] = [];
  const goalStarts = input.mealGoals.map((g) => g.week_start).sort();
  if (goalStarts[0]) {
    const correct = new Map<string, string[]>(); // "semana|refeição" -> dias
    for (const m of reg) {
      if (m.status !== "correct") continue;
      const k = `${weekStart(m.log_date)}|${m.meal}`;
      correct.set(k, uniq([...(correct.get(k) ?? []), m.log_date]).sort());
    }
    for (let wi = weekIndex(goalStarts[0]); wi <= weekIndex(today); wi++) {
      const monday = mondayOf(wi);
      const g = mealGoalsForWeek(input.mealGoals, monday);
      if (!g) {
        mealWeeks.push({
          monday,
          hasGoals: false,
          anyMet: null,
          allMet: null,
          metCount: 0,
          goalCount: 0,
        });
        continue;
      }
      let anyMet: string | null = null;
      let allMet: string | null = null;
      let all = true;
      let metCount = 0;
      let goalCount = 0;
      for (const meal of MEALS) {
        const goal = g[meal];
        if (goal <= 0) continue;
        goalCount++;
        const d = nth(correct.get(`${monday}|${meal}`) ?? [], goal);
        if (!d) {
          all = false;
          continue;
        }
        metCount++;
        if (!anyMet || d < anyMet) anyMet = d;
        if (!allMet || d > allMet) allMet = d;
      }
      mealWeeks.push({
        monday,
        hasGoals: goalCount > 0,
        anyMet,
        allMet: all && goalCount > 0 ? allMet : null,
        metCount,
        goalCount,
      });
    }
  }

  // Suplementação: doses de cada dia já vencido (as pendentes de hoje ficam de fora).
  const index = indexDoses(input.doseLogs);
  const dayDoses = new Map<string, { total: number; taken: number }>();
  const doseDays: { date: string; scheduled: number; taken: number }[] = [];
  const starts = input.supplements.map((s) => s.start_date).sort();
  if (starts[0]) {
    for (let d = starts[0]; d <= today; d = addDays(d, 1)) {
      const doses = dosesForDay(input.supplements, input.versions, index, d, today);
      const s = summarizeDoses(doses);
      dayDoses.set(d, { total: s.total, taken: s.taken });
      const due = s.taken + s.missed;
      if (due > 0) doseDays.push({ date: d, scheduled: due, taken: s.taken });
    }
  }
  const suppWeeks: SuppWeek[] = [];
  if (starts[0]) {
    const byWeek = new Map<number, { scheduled: number; taken: number }>();
    for (const d of doseDays) {
      const wi = weekIndex(d.date);
      const c = byWeek.get(wi) ?? { scheduled: 0, taken: 0 };
      c.scheduled += d.scheduled;
      c.taken += d.taken;
      byWeek.set(wi, c);
    }
    // Só semanas encerradas: a adesão de uma semana em andamento ainda pode mudar.
    for (let wi = weekIndex(starts[0]); wi < weekIndex(today); wi++) {
      const c = byWeek.get(wi) ?? { scheduled: 0, taken: 0 };
      suppWeeks.push({
        monday: mondayOf(wi),
        ...c,
        percent: c.scheduled ? Math.round((c.taken / c.scheduled) * 1000) / 10 : null,
      });
    }
  }
  const takenDoses = sortDates(
    input.doseLogs.filter((l) => l.status === "taken").map((l) => l.log_date),
  );
  const suppCreated = sortDates(input.supplements.map((s) => localDay(s.created_at)));
  const templateDates = sortDates(input.templates.map((t) => localDay(t.created_at)));

  // Corrida.
  const runs = [...(input.runs ?? [])]
    .filter((r) => r.distance_km > 0 && r.duration_s > 0)
    .sort((a, b) => a.date.localeCompare(b.date) || a.performed_at.localeCompare(b.performed_at));
  const runDates = runs.map((r) => r.date);
  let runTotalKm = 0;
  const runKmSteps: { date: string; total: number }[] = [];
  for (const r of runs) {
    runTotalKm += r.distance_km;
    runKmSteps.push({ date: r.date, total: runTotalKm });
  }
  const runGoals = input.runGoals ?? [];
  const runGoalSet =
    runGoals
      .filter((g) => g.km > 0)
      .map((g) => g.week_start)
      .sort()[0] ?? null;
  const runWeeks: Facts["runWeeks"] = [];
  const runStart = [runDates[0], runGoalSet].filter((d): d is string => !!d).sort()[0];
  if (runStart) {
    const byWeek = new Map<number, Run[]>();
    for (const r of runs)
      byWeek.set(weekIndex(r.date), [...(byWeek.get(weekIndex(r.date)) ?? []), r]);
    for (let wi = weekIndex(runStart); wi <= weekIndex(today); wi++) {
      const monday = mondayOf(wi);
      const goal = runGoalForWeek(runGoals, monday);
      let km = 0;
      let reached: string | null = null;
      if (goal)
        for (const r of byWeek.get(wi) ?? []) {
          km += r.distance_km;
          if (!reached && km >= goal - 1e-9) reached = r.date;
        }
      runWeeks.push({ monday, goal, reached });
    }
  }
  // Recordes por distância: o informado pela pessoa e as corridas na distância, em ordem de data.
  const runPRs: RunPR[] = [];
  const runRecords = input.runRecords ?? {};
  for (const d of RUN_DISTANCES) {
    const items: { date: string; seconds: number; source: "manual" | "run" }[] = [];
    const m = runRecords[d.id];
    if (m) items.push({ date: m.date ?? m.set_on ?? today, seconds: m.seconds, source: "manual" });
    for (const r of runs)
      if (matchesDistance(r.distance_km, d.km))
        items.push({ date: r.date, seconds: r.duration_s, source: "run" });
    items.sort((a, b) => a.date.localeCompare(b.date));
    let best = Infinity;
    for (const it of items)
      if (it.seconds < best) {
        runPRs.push({ ...it, distance: d.id, label: d.label, improved: best !== Infinity });
        best = it.seconds;
      }
  }
  runPRs.sort((a, b) => a.date.localeCompare(b.date));

  const firsts = [
    runDates[0],
    workoutDates[0],
    weightDays[0],
    mealDays[0],
    suppCreated[0],
    templateDates[0],
    takenDoses[0],
  ].filter((d): d is string => !!d);

  return {
    today,
    workoutDates,
    workouts: ws,
    records,
    volumeSteps,
    totalVolume,
    positiveEvolution,
    weeks,
    weightDays,
    weightWeeks,
    weightWeekDates,
    templateDates,
    mealDays,
    mealDayCount,
    mealFirst,
    firstMeal: mealDays[0] ?? null,
    mealWeeks,
    suppCreated,
    takenDoses,
    doseDays,
    suppWeeks,
    dayDoses,
    firstActivity: firsts.sort()[0] ?? null,
    birthDate: input.birthDate,
    runs,
    runDates,
    runKmSteps,
    runTotalKm,
    runWeeks,
    runPRs,
    runGoalSet,
    runGoals,
  };
}

// ---------- Avaliadores reutilizáveis ----------

function count(dates: string[], target: number, unit: string): Progress {
  return {
    date: nth(dates, target),
    current: Math.min(dates.length, target),
    target,
    label: `${Math.min(dates.length, target)} / ${target} ${unit}`,
  };
}
function first(date: string | null | undefined, label: string): Progress {
  return { date: date ?? null, current: date ? 1 : 0, target: 1, label };
}
/** Dia em que uma sequência de `n` itens seguidos (com data) foi alcançada pela primeira vez; progresso = sequência atual. */
function streak(
  items: (string | null)[],
  n: number,
  unit: string,
  inProgressLast = false,
): Progress {
  let run = 0;
  let date: string | null = null;
  items.forEach((d) => {
    run = d ? run + 1 : 0;
    if (!date && run >= n) date = d;
  });
  // A semana em andamento não quebra a sequência atual enquanto não terminar.
  let current = 0;
  const list = inProgressLast && items[items.length - 1] === null ? items.slice(0, -1) : items;
  for (let i = list.length - 1; i >= 0 && list[i]; i--) current++;
  const c = date ? n : Math.min(current, n);
  return { date, current: c, target: n, label: `${c} / ${n} ${unit} seguidas` };
}
function daysSince(start: string | null, days: number, today: string, label: string): Progress {
  if (!start) return { date: null, current: 0, target: days, label: `0 / ${days} ${label}` };
  const goal = addDays(start, days);
  const passed = Math.max(0, Math.round((Date.parse(today) - Date.parse(start)) / 86400000));
  return {
    date: goal <= today ? goal : null,
    current: Math.min(passed, days),
    target: days,
    label: `${Math.min(passed, days)} / ${days} ${label}`,
  };
}
/** Primeiro período (mês/semana) em que `n` eventos caíram juntos. */
function inSamePeriod(
  dates: string[],
  key: (d: string) => string | number,
  n: number,
  unit: string,
): Progress {
  const groups = new Map<string | number, string[]>();
  let date: string | null = null;
  let best = 0;
  for (const d of sortDates(dates)) {
    const k = key(d);
    const g = [...(groups.get(k) ?? []), d];
    groups.set(k, g);
    best = Math.max(best, g.length);
    if (!date && g.length >= n) date = d;
  }
  const c = Math.min(best, n);
  return { date, current: c, target: n, label: `${c} / ${n} ${unit}` };
}
function thresholdSteps(
  steps: { date: string; total: number }[],
  total: number,
  target: number,
  unit: string,
): Progress {
  const hit = steps.find((s) => s.total >= target);
  const c = Math.min(Math.round(total), target);
  return {
    date: hit?.date ?? null,
    current: c,
    target,
    label: `${c.toLocaleString("pt-BR")} / ${target.toLocaleString("pt-BR")} ${unit}`,
  };
}
/** Janela móvel de `n` dias com doses: adesão ≥ `min`% nos últimos `n` dias acompanhados. */
function rollingAdherence(
  days: { date: string; scheduled: number; taken: number }[],
  n: number,
  min: number,
): Progress {
  let date: string | null = null;
  for (let i = n - 1; i < days.length && !date; i++) {
    let s = 0;
    let t = 0;
    for (let j = i - n + 1; j <= i; j++) {
      s += days[j]?.scheduled ?? 0;
      t += days[j]?.taken ?? 0;
    }
    if (s > 0 && (t / s) * 100 >= min) date = days[i]?.date ?? null;
  }
  const c = Math.min(days.length, n);
  return {
    date,
    current: date ? n : c,
    target: n,
    label: `${date ? n : c} / ${n} dias acompanhados (mínimo ${min}% de adesão)`,
  };
}
const weekEnd = (monday: string) => addDays(monday, 6);
const suppWeekOk = (w: SuppWeek | undefined, min: number) =>
  w && w.percent !== null && w.percent >= min ? weekEnd(w.monday) : null;

// ---------- As medalhas ----------

const N = (n: number) => n.toLocaleString("pt-BR");

// ---------- Corrida ----------

const runMedal = (
  id: number,
  name: string,
  rarity: Rarity,
  xp: number,
  icon: string,
  description: string,
  condition: string,
  evaluate: (f: Facts) => Progress,
  secret = false,
): MedalDef => ({
  id,
  name,
  category: secret ? "secretas" : "corrida",
  rarity,
  xp,
  icon,
  description,
  condition,
  evaluate,
  ...(secret ? { secret: true } : {}),
});
const firstRun = (f: Facts, pred: (r: Run) => boolean, label: string) =>
  first(f.runs.find(pred)?.date, label);
/** Maior distância já corrida (para mostrar o progresso das medalhas de distância). */
function longestRun(f: Facts, km: number, label: string): Progress {
  const target = km * 0.995;
  const hit = f.runs.find((r) => r.distance_km >= target);
  const best = Math.max(0, ...f.runs.map((r) => r.distance_km));
  const c = hit ? km : Math.min(Math.floor(best * 10) / 10, km);
  return {
    date: hit?.date ?? null,
    current: c,
    target: km,
    label: hit
      ? label
      : `Maior corrida: ${c.toLocaleString("pt-BR")} / ${km.toLocaleString("pt-BR")} km`,
  };
}
/** Primeiro esforço (corrida ou recorde informado) abaixo de um tempo, numa distância. */
function underTime(f: Facts, d: RunDistance, seconds: number): Progress {
  const hit = f.runPRs.find((p) => p.distance === d && p.seconds < seconds);
  const best = f.runPRs.filter((p) => p.distance === d).pop();
  return {
    date: hit?.date ?? null,
    current: hit ? 1 : 0,
    target: 1,
    label: best ? `Seu melhor: ${fmtDuration(best.seconds)}` : "Sem tempo nesta distância",
  };
}
/** Dia em que `n` dias seguidos de corrida foram alcançados; progresso = sequência atual. */
function dayStreak(dates: string[], n: number, today: string): Progress {
  let run = 0;
  let prev: string | null = null;
  let date: string | null = null;
  for (const d of uniq(sortDates(dates))) {
    run = prev && addDays(prev, 1) === d ? run + 1 : 1;
    prev = d;
    if (!date && run >= n) date = d;
  }
  const current = prev && (prev === today || addDays(prev, 1) === today) ? run : 0;
  const c = date ? n : Math.min(current, n);
  return { date, current: c, target: n, label: `${c} / ${n} dias seguidos` };
}
/** Dia em que um mês passou a ter mais km que todos os meses anteriores. */
function recordMonth(f: Facts): Progress {
  let best = 0;
  let month = "";
  let acc = 0;
  let date: string | null = null;
  for (const r of f.runs) {
    const m = r.date.slice(0, 7);
    if (m !== month) {
      best = Math.max(best, acc);
      month = m;
      acc = 0;
    }
    acc += r.distance_km;
    if (!date && best > 0 && acc > best + 1e-9) date = r.date;
  }
  return first(date, "Mês com mais km que todos os anteriores");
}
/** Último dia do primeiro mês encerrado com pace médio melhor que o do mês anterior. */
function fasterMonth(f: Facts): Progress {
  const months = new Map<string, { km: number; s: number }>();
  for (const r of f.runs) {
    const m = r.date.slice(0, 7);
    const c = months.get(m) ?? { km: 0, s: 0 };
    c.km += r.distance_km;
    c.s += r.duration_s;
    months.set(m, c);
  }
  let date: string | null = null;
  for (const m of [...months.keys()].sort()) {
    const cur = months.get(m);
    const prev = months.get(shiftMonth(m, -1));
    const end = monthRange(m).to;
    if (!cur || !prev || end >= f.today) continue;
    if (cur.s / cur.km < prev.s / prev.km) {
      date = end;
      break;
    }
  }
  return first(date, "Mês com pace melhor que o anterior");
}

const fmtLimit = (s: number) =>
  s >= 3600
    ? `${Math.floor(s / 3600)}h${s % 3600 ? String((s % 3600) / 60).padStart(2, "0") : ""}`
    : `${s / 60} minutos`;
/** Primeiro período (semana, mês) em que a soma de km chegou a `km`. */
function kmInPeriod(
  f: Facts,
  key: (d: string) => string | number,
  km: number,
  unit: string,
): Progress {
  const acc = new Map<string | number, number>();
  let best = 0;
  let date: string | null = null;
  for (const r of f.runs) {
    const k = key(r.date);
    const t = (acc.get(k) ?? 0) + r.distance_km;
    acc.set(k, t);
    best = Math.max(best, t);
    if (!date && t >= km - 1e-9) date = r.date;
  }
  const c = Math.min(Math.floor(best), km);
  return { date, current: c, target: km, label: `${c} / ${km} km ${unit}` };
}
/** Semanas com pelo menos uma corrida (da primeira até a atual): dia da primeira corrida de cada semana ou nulo. */
function activeWeeks(f: Facts): (string | null)[] {
  if (!f.runDates[0]) return [];
  const byWeek = new Map<number, string>();
  for (const d of f.runDates) if (!byWeek.has(weekIndex(d))) byWeek.set(weekIndex(d), d);
  const out: (string | null)[] = [];
  for (let wi = weekIndex(f.runDates[0]); wi <= weekIndex(f.today); wi++)
    out.push(byWeek.get(wi) ?? null);
  return out;
}
/** Dia em que `n` itens diferentes foram vistos pela primeira vez. */
function distinctBy<T>(items: { date: string; key: T }[], n: number, unit: string): Progress {
  const seen = new Set<T>();
  let date: string | null = null;
  for (const it of items) {
    seen.add(it.key);
    if (!date && seen.size >= n) date = it.date;
  }
  const c = Math.min(seen.size, n);
  return { date, current: c, target: n, label: `${c} / ${n} ${unit}` };
}

export const RUN_MEDALS_2: MedalDef[] = [
  // Distância e longão
  runMedal(
    254,
    "3K",
    "bronze",
    20,
    "num:3K",
    "Três quilômetros: o começo de tudo.",
    "Correr 3 km ou mais em uma única corrida.",
    (f) => longestRun(f, 3, "3 km completos"),
  ),
  runMedal(
    255,
    "15K",
    "silver",
    100,
    "num:15K",
    "Quinze quilômetros de rua.",
    "Correr 15 km ou mais em uma única corrida.",
    (f) => longestRun(f, 15, "15 km completos"),
  ),
  runMedal(
    256,
    "30K",
    "platinum",
    250,
    "num:30K",
    "Trinta quilômetros. Treino de quem pensa em maratona.",
    "Correr 30 km ou mais em uma única corrida.",
    (f) => longestRun(f, 30, "30 km completos"),
  ),
  runMedal(
    257,
    "Longão de Domingo",
    "gold",
    120,
    "SunMedium",
    "Domingo é dia de longão.",
    "Correr 15 km ou mais num domingo.",
    (f) =>
      firstRun(
        f,
        (r) => weekdayOf(r.date) === 6 && r.distance_km >= 14.925,
        "Longão de 15 km no domingo",
      ),
  ),
  runMedal(
    258,
    "Sempre Mais Longe",
    "silver",
    80,
    "ChevronsUp",
    "Cada vez um pouco mais longe.",
    "Superar a sua maior distância 5 vezes.",
    (f) => {
      let max = 0;
      const dates: string[] = [];
      for (const r of f.runs) {
        if (max > 0 && r.distance_km > max + 1e-9) dates.push(r.date);
        max = Math.max(max, r.distance_km);
      }
      return count(dates, 5, "vezes mais longe");
    },
  ),
  runMedal(
    259,
    "Resistência",
    "gold",
    150,
    "Hourglass",
    "Mais de duas horas correndo sem parar.",
    "Fazer uma corrida de mais de 2 horas.",
    (f) => firstRun(f, (r) => r.duration_s > 7200, "Corrida de mais de 2 horas"),
  ),

  // Quilômetros e horas acumulados
  runMedal(
    260,
    "Uma Maratona Somada",
    "bronze",
    40,
    "Footprints",
    "Somando tudo, você já correu uma maratona.",
    "Somar 42,2 km em corridas.",
    (f) => thresholdSteps(f.runKmSteps, f.runTotalKm, 42.195, "km"),
  ),
  runMedal(
    261,
    "250 km na Conta",
    "gold",
    150,
    "Route",
    "Duzentos e cinquenta quilômetros de rua.",
    "Somar 250 km em corridas.",
    (f) => thresholdSteps(f.runKmSteps, f.runTotalKm, 250, "km"),
  ),
  runMedal(
    262,
    "Dois Mil Km",
    "legendary",
    600,
    "Globe",
    "Dois mil quilômetros. Uma vida inteira de rua.",
    "Somar 2.000 km em corridas.",
    (f) => thresholdSteps(f.runKmSteps, f.runTotalKm, 2000, "km"),
  ),
  ...(
    [
      [263, 10, "silver", 70, "10 Horas de Rua", "Dez horas de tênis no pé."],
      [264, 24, "gold", 150, "Um Dia Inteiro Correndo", "Somando tudo, um dia inteiro correndo."],
      [
        265,
        100,
        "diamond",
        400,
        "100 Horas de Rua",
        "Cem horas correndo atrás da sua melhor versão.",
      ],
    ] as const
  ).map(([id, h, rarity, xp, name, description]) =>
    runMedal(id, name, rarity, xp, "Clock", description, `Somar ${h} horas correndo.`, (f) => {
      let t = 0;
      const steps = f.runs.map((r) => ({ date: r.date, total: (t += r.duration_s) / 3600 }));
      return thresholdSteps(steps, t / 3600, h, "horas");
    }),
  ),

  // Semana e mês fortes
  runMedal(
    266,
    "Semana Ativa",
    "bronze",
    40,
    "Activity",
    "Três corridas na mesma semana.",
    "Fazer 3 corridas na mesma semana.",
    (f) => inSamePeriod(f.runDates, weekIndex, 3, "corridas na mesma semana"),
  ),
  runMedal(
    267,
    "Semana Cheia",
    "silver",
    80,
    "CalendarDays",
    "Cinco corridas numa semana só.",
    "Fazer 5 corridas na mesma semana.",
    (f) => inSamePeriod(f.runDates, weekIndex, 5, "corridas na mesma semana"),
  ),
  runMedal(
    268,
    "Semana de 50",
    "gold",
    200,
    "num:50",
    "Cinquenta quilômetros em sete dias.",
    "Correr 50 km numa mesma semana (segunda a domingo).",
    (f) => kmInPeriod(f, weekIndex, 50, "na mesma semana"),
  ),
  runMedal(
    269,
    "Mês de 100",
    "gold",
    150,
    "num:100",
    "Cem quilômetros num mês.",
    "Correr 100 km num mesmo mês.",
    (f) => kmInPeriod(f, (d) => d.slice(0, 7), 100, "no mesmo mês"),
  ),
  runMedal(
    270,
    "Mês de 200",
    "diamond",
    350,
    "num:200",
    "Duzentos quilômetros num mês. Rotina de atleta.",
    "Correr 200 km num mesmo mês.",
    (f) => kmInPeriod(f, (d) => d.slice(0, 7), 200, "no mesmo mês"),
  ),
  runMedal(
    271,
    "12 no Mês",
    "gold",
    120,
    "CalendarRange",
    "Doze corridas num mês só.",
    "Fazer 12 corridas num mesmo mês.",
    (f) => inSamePeriod(f.runDates, (d) => d.slice(0, 7), 12, "corridas no mesmo mês"),
  ),
  runMedal(
    272,
    "Meta em Dobro",
    "gold",
    150,
    "Target",
    "Planejou X, correu o dobro.",
    "Correr o dobro da meta semanal de km numa semana.",
    (f) => {
      const acc = new Map<number, number>();
      let date: string | null = null;
      for (const r of f.runs) {
        const t = (acc.get(weekIndex(r.date)) ?? 0) + r.distance_km;
        acc.set(weekIndex(r.date), t);
        const goal = runGoalForWeek(f.runGoals, r.date);
        if (!date && goal && t >= 2 * goal - 1e-9) date = r.date;
      }
      return first(date, "O dobro da meta de km");
    },
  ),

  // Constância
  runMedal(
    273,
    "Um Mês Sem Parar",
    "silver",
    70,
    "Flame",
    "Quatro semanas seguidas com corrida.",
    "Correr pelo menos 1 vez por semana durante 4 semanas seguidas.",
    (f) => streak(activeWeeks(f), 4, "semanas", true),
  ),
  runMedal(
    274,
    "Três Meses na Rua",
    "platinum",
    250,
    "Repeat",
    "Doze semanas seguidas sem deixar de correr.",
    "Correr pelo menos 1 vez por semana durante 12 semanas seguidas.",
    (f) => streak(activeWeeks(f), 12, "semanas", true),
  ),
  runMedal(
    275,
    "Um Ano na Rua",
    "legendary",
    600,
    "Infinity",
    "Um ano inteiro sem uma semana parada.",
    "Correr pelo menos 1 vez por semana durante 52 semanas seguidas.",
    (f) => streak(activeWeeks(f), 52, "semanas", true),
  ),
  runMedal(
    276,
    "Dez Metas de Km",
    "gold",
    150,
    "ListChecks",
    "Dez semanas com a meta de km batida.",
    "Bater a meta semanal de km em 10 semanas (não precisam ser seguidas).",
    (f) =>
      count(
        f.runWeeks.flatMap((w) => (w.reached ? [w.reached] : [])),
        10,
        "metas de km",
      ),
  ),
  runMedal(
    277,
    "Dando a Virada",
    "silver",
    60,
    "RotateCcw",
    "Ficou para trás numa semana e virou o jogo na outra.",
    "Bater a meta de km logo depois de uma semana em que não bateu.",
    (f) =>
      first(
        f.runWeeks.find(
          (w, i) => i > 0 && w.reached && f.runWeeks[i - 1]?.goal && !f.runWeeks[i - 1]?.reached,
        )?.reached,
        "Meta batida depois de uma semana sem",
      ),
  ),
  runMedal(
    278,
    "Todos os Dias da Semana",
    "silver",
    70,
    "Grid2x2",
    "De segunda a domingo, todo dia já foi dia de correr.",
    "Ter corrido pelo menos uma vez em cada dia da semana.",
    (f) =>
      distinctBy(
        f.runs.map((r) => ({ date: r.date, key: weekdayOf(r.date) })),
        7,
        "dias da semana",
      ),
  ),

  // Velocidade
  runMedal(
    281,
    "Abaixo de 4:30",
    "platinum",
    250,
    "Zap",
    "Pace abaixo de 4:30 por quilômetro.",
    "Correr 5 km ou mais com pace abaixo de 4:30/km.",
    (f) =>
      firstRun(
        f,
        (r) => r.distance_km >= 4.975 && r.duration_s / r.distance_km < 270,
        "Pace abaixo de 4:30",
      ),
  ),
  runMedal(
    282,
    "Recordista da Rua",
    "silver",
    80,
    "Award",
    "Recorde em três distâncias diferentes.",
    "Ter recorde em 3 distâncias diferentes.",
    (f) =>
      distinctBy(
        f.runPRs.map((p) => ({ date: p.date, key: p.distance })),
        3,
        "distâncias com recorde",
      ),
  ),
  runMedal(
    283,
    "Coleção Completa",
    "platinum",
    300,
    "Trophy",
    "Recorde em todas as distâncias.",
    "Ter recorde nas 6 distâncias (1, 3, 5, 10, 21 e 42 km).",
    (f) =>
      distinctBy(
        f.runPRs.map((p) => ({ date: p.date, key: p.distance })),
        6,
        "distâncias com recorde",
      ),
  ),

  // Corrida + musculação
  runMedal(
    284,
    "10 Dias Duplos",
    "gold",
    150,
    "Dumbbell",
    "Dez dias de força e fôlego juntos.",
    "Treinar e correr no mesmo dia, 10 vezes.",
    (f) => {
      const ws = new Set(f.workoutDates);
      return count(uniq(f.runDates.filter((d) => ws.has(d))), 10, "dias duplos");
    },
  ),
  runMedal(
    285,
    "Mês Equilibrado",
    "gold",
    150,
    "Scale",
    "Academia e rua lado a lado no mesmo mês.",
    "Fazer 8 treinos e 8 corridas no mesmo mês.",
    (f) => {
      const events = [
        ...f.workoutDates.map((d) => ({ d, run: false })),
        ...f.runDates.map((d) => ({ d, run: true })),
      ].sort((a, b) => a.d.localeCompare(b.d));
      const acc = new Map<string, { w: number; r: number }>();
      let date: string | null = null;
      for (const e of events) {
        const c = acc.get(e.d.slice(0, 7)) ?? { w: 0, r: 0 };
        if (e.run) c.r++;
        else c.w++;
        acc.set(e.d.slice(0, 7), c);
        if (!date && c.w >= 8 && c.r >= 8) date = e.d;
      }
      return first(date, "8 treinos e 8 corridas no mês");
    },
  ),

  // Secretas
  runMedal(
    286,
    "Corrida do Almoço",
    "bronze",
    30,
    "Utensils",
    "Trocou o almoço longo por uns quilômetros.",
    "Registrar uma corrida entre 11h e 14h.",
    (f) =>
      firstRun(
        f,
        (r) => hourOf(r.performed_at) >= 11 && hourOf(r.performed_at) < 14,
        "Corrida na hora do almoço",
      ),
    true,
  ),
  runMedal(
    287,
    "Dobradinha",
    "silver",
    60,
    "Repeat",
    "Duas corridas no mesmo dia.",
    "Fazer duas corridas no mesmo dia.",
    (f) => inSamePeriod(f.runDates, (d) => d, 2, "corridas no mesmo dia"),
    true,
  ),
  runMedal(
    288,
    "Fim de Semana na Rua",
    "bronze",
    40,
    "Sun",
    "Sábado e domingo de tênis no pé.",
    "Correr no sábado e no domingo da mesma semana.",
    (f) => {
      const days = new Set(f.runDates);
      return firstRun(
        f,
        (r) => weekdayOf(r.date) === 6 && days.has(addDays(r.date, -1)),
        "Sábado e domingo correndo",
      );
    },
    true,
  ),
  runMedal(
    289,
    "Primeiro Km do Ano",
    "silver",
    80,
    "PartyPopper",
    "O ano começou com quilômetros.",
    "Correr no dia 1º de janeiro.",
    (f) => firstRun(f, (r) => r.date.slice(5) === "01-01", "Corrida no dia 1º de janeiro"),
    true,
  ),
  runMedal(
    290,
    "Sexta-Feira 13",
    "bronze",
    40,
    "Moon",
    "Superstição nenhuma segura você.",
    "Correr numa sexta-feira 13.",
    (f) =>
      firstRun(
        f,
        (r) => weekdayOf(r.date) === 4 && r.date.slice(8) === "13",
        "Corrida na sexta-feira 13",
      ),
    true,
  ),
  runMedal(
    291,
    "Aniversário na Rua",
    "silver",
    70,
    "Cake",
    "Comemorou o seu dia correndo.",
    "Correr no dia do seu aniversário (qualquer distância).",
    (f) => {
      if (!f.birthDate)
        return {
          date: null,
          current: 0,
          target: 1,
          unavailable: "Cadastre sua data de nascimento no Perfil.",
        };
      const md = f.birthDate.slice(5);
      return firstRun(f, (r) => r.date.slice(5) === md, "Corrida no aniversário");
    },
    true,
  ),
  runMedal(
    292,
    "Dia Raro",
    "legendary",
    600,
    "Gem",
    "Um dia que só aparece a cada quatro anos.",
    "Correr num 29 de fevereiro.",
    (f) => firstRun(f, (r) => r.date.slice(5) === "02-29", "Corrida no dia 29 de fevereiro"),
    true,
  ),
];

export const RUN_MEDALS: MedalDef[] = [
  runMedal(
    201,
    "Primeira Passada",
    "bronze",
    30,
    "Footprints",
    "A primeira corrida de muitas.",
    "Registrar a primeira corrida.",
    (f) => first(f.runs[0]?.date, "Primeira corrida"),
  ),
  runMedal(
    202,
    "Meta Traçada",
    "bronze",
    20,
    "Target",
    "Quem sabe aonde quer chegar corre melhor.",
    "Definir a primeira meta semanal de km no Perfil.",
    (f) => first(f.runGoalSet, "Meta de km definida"),
  ),
  runMedal(
    203,
    "Primeiro Recorde na Rua",
    "bronze",
    30,
    "Trophy",
    "Sua primeira marca para bater.",
    "Ter o primeiro recorde em uma das distâncias (1, 3, 5, 10, 21 ou 42 km).",
    (f) => first(f.runPRs[0]?.date, "Primeiro recorde de corrida"),
  ),
  runMedal(
    204,
    "5K",
    "bronze",
    40,
    "num:5K",
    "Cinco quilômetros sem parar de evoluir.",
    "Correr 5 km ou mais em uma única corrida.",
    (f) => longestRun(f, 5, "5 km completos"),
  ),
  runMedal(
    205,
    "10K",
    "silver",
    70,
    "num:10K",
    "Dez quilômetros de determinação.",
    "Correr 10 km ou mais em uma única corrida.",
    (f) => longestRun(f, 10, "10 km completos"),
  ),
  runMedal(
    206,
    "21K",
    "gold",
    150,
    "num:21K",
    "Meia maratona: metade do caminho, o dobro de orgulho.",
    "Correr 21,1 km ou mais em uma única corrida.",
    (f) => longestRun(f, 21.0975, "Meia maratona completa"),
  ),
  runMedal(
    207,
    "42K",
    "diamond",
    400,
    "num:42K",
    "42,195 km. Poucos chegam aqui.",
    "Correr 42,2 km ou mais em uma única corrida.",
    (f) => longestRun(f, 42.195, "Maratona completa"),
  ),
  ...(
    [
      [
        208,
        50,
        "silver",
        60,
        "Route",
        "50 km na Conta",
        "Cinquenta quilômetros deixados para trás.",
      ],
      [209, 100, "gold", 120, "MapPin", "100 km na Conta", "Cem quilômetros de chão."],
      [
        210,
        500,
        "platinum",
        250,
        "Mountain",
        "500 km na Conta",
        "Quinhentos quilômetros. Uma estrada inteira.",
      ],
      [
        211,
        1000,
        "diamond",
        400,
        "Globe",
        "Mil Quilômetros",
        "Mil quilômetros correndo atrás da sua melhor versão.",
      ],
    ] as const
  ).map(([id, km, rarity, xp, icon, name, description]) =>
    runMedal(id, name, rarity, xp, icon, description, `Somar ${N(km)} km em corridas.`, (f) =>
      thresholdSteps(f.runKmSteps, f.runTotalKm, km, "km"),
    ),
  ),
  ...(
    [
      [212, 10, "bronze", 40, "Dez corridas. O hábito está nascendo."],
      [213, 25, "silver", 70, "Vinte e cinco vezes na rua."],
      [214, 50, "gold", 150, "Cinquenta corridas. Correr já faz parte de você."],
      [215, 100, "platinum", 250, "Cem corridas registradas."],
    ] as const
  ).map(([id, n, rarity, xp, description]) =>
    runMedal(
      id,
      `${n} Corridas`,
      rarity,
      xp,
      `num:${n}`,
      description,
      `Registrar ${n} corridas.`,
      (f) => count(f.runDates, n, "corridas"),
    ),
  ),
  runMedal(
    216,
    "Semana Cumprida",
    "bronze",
    50,
    "CalendarCheck",
    "A meta de km saiu do papel.",
    "Bater a meta semanal de km em uma semana.",
    (f) => first(f.runWeeks.find((w) => w.reached)?.reached, "Meta de km batida"),
  ),
  runMedal(
    217,
    "Quatro Semanas no Ritmo",
    "gold",
    150,
    "Flame",
    "Um mês inteiro no ritmo certo.",
    "Bater a meta semanal de km por 4 semanas seguidas.",
    (f) =>
      streak(
        f.runWeeks.map((w) => w.reached),
        4,
        "semanas",
        true,
      ),
  ),
  runMedal(
    218,
    "Doze Semanas no Ritmo",
    "platinum",
    250,
    "Repeat",
    "Três meses sem perder o passo.",
    "Bater a meta semanal de km por 12 semanas seguidas.",
    (f) =>
      streak(
        f.runWeeks.map((w) => w.reached),
        12,
        "semanas",
        true,
      ),
  ),
  runMedal(
    219,
    "Três Dias na Rua",
    "bronze",
    40,
    "Activity",
    "Três dias seguidos de tênis no pé.",
    "Correr 3 dias seguidos.",
    (f) => dayStreak(f.runDates, 3, f.today),
  ),
  runMedal(
    220,
    "Semana Inteira na Rua",
    "gold",
    150,
    "CalendarRange",
    "Sete dias, sete corridas.",
    "Correr 7 dias seguidos.",
    (f) => dayStreak(f.runDates, 7, f.today),
  ),
  runMedal(
    221,
    "Mês Recorde",
    "silver",
    70,
    "TrendingUp",
    "Seu mês com mais quilômetros até hoje.",
    "Correr mais km num mês do que em qualquer mês anterior.",
    recordMonth,
  ),
  runMedal(
    222,
    "Mais Rápido que Ontem",
    "bronze",
    40,
    "Timer",
    "Você superou a sua própria marca.",
    "Bater um recorde de distância que você já tinha.",
    (f) => first(f.runPRs.find((p) => p.improved)?.date, "Recorde superado"),
  ),
  runMedal(
    223,
    "Pace em Evolução",
    "silver",
    80,
    "LineChart",
    "Cada 5 km mais rápido que o anterior.",
    "Bater o seu recorde dos 5 km 3 vezes.",
    (f) =>
      count(
        f.runPRs.filter((p) => p.distance === "5k" && p.improved).map((p) => p.date),
        3,
        "recordes nos 5 km",
      ),
  ),
  runMedal(
    224,
    "Mês Mais Veloz",
    "silver",
    60,
    "Gauge",
    "O mês fechou mais rápido que o anterior.",
    "Terminar um mês com pace médio melhor que o do mês anterior.",
    fasterMonth,
  ),
  runMedal(
    225,
    "Abaixo de 6",
    "silver",
    70,
    "Zap",
    "Pace abaixo de 6 minutos por quilômetro.",
    "Correr 5 km ou mais com pace abaixo de 6:00/km.",
    (f) =>
      firstRun(
        f,
        (r) => r.distance_km >= 4.975 && r.duration_s / r.distance_km < 360,
        "Pace abaixo de 6:00",
      ),
  ),
  runMedal(
    226,
    "Abaixo de 5",
    "gold",
    150,
    "Rocket",
    "Pace abaixo de 5 minutos por quilômetro.",
    "Correr 5 km ou mais com pace abaixo de 5:00/km.",
    (f) =>
      firstRun(
        f,
        (r) => r.distance_km >= 4.975 && r.duration_s / r.distance_km < 300,
        "Pace abaixo de 5:00",
      ),
  ),
  // Escadas de tempo: cada degrau é uma medalha (vale corrida registrada ou recorde informado).
  ...(
    [
      // 5 km
      [
        239,
        "5k",
        30 * 60,
        "Sub-30 nos 5K",
        "num:30'",
        "silver",
        70,
        "Menos de meia hora para fechar 5 km.",
      ],
      [
        227,
        "5k",
        25 * 60,
        "Sub-25 nos 5K",
        "num:25'",
        "gold",
        150,
        "Cinco quilômetros em menos de 25 minutos.",
      ],
      [
        240,
        "5k",
        20 * 60,
        "Sub-20 nos 5K",
        "num:20'",
        "platinum",
        250,
        "Abaixo de 20 nos 5 km. Ritmo de gente rápida.",
      ],
      [
        241,
        "5k",
        19 * 60,
        "Sub-19 nos 5K",
        "num:19'",
        "platinum",
        300,
        "Cada minuto a menos custa caro. Você pagou.",
      ],
      [
        242,
        "5k",
        18 * 60,
        "Sub-18 nos 5K",
        "num:18'",
        "diamond",
        350,
        "Menos de 18 minutos. Poucos chegam aqui.",
      ],
      [
        243,
        "5k",
        17 * 60,
        "Sub-17 nos 5K",
        "num:17'",
        "diamond",
        400,
        "Abaixo de 17: velocidade de elite amadora.",
      ],
      [
        244,
        "5k",
        16 * 60,
        "Sub-16 nos 5K",
        "num:16'",
        "legendary",
        600,
        "Menos de 16 minutos nos 5 km. Raríssimo.",
      ],
      [
        245,
        "5k",
        15 * 60,
        "Sub-15 nos 5K",
        "num:15'",
        "legendary",
        800,
        "Abaixo de 15. O topo da rua.",
      ],
      // 10 km
      [
        246,
        "10k",
        60 * 60,
        "Sub-1h nos 10K",
        "num:1h",
        "silver",
        80,
        "Dez quilômetros em menos de uma hora.",
      ],
      [
        228,
        "10k",
        50 * 60,
        "Sub-50 nos 10K",
        "num:50'",
        "gold",
        200,
        "Dez quilômetros em menos de 50 minutos.",
      ],
      [
        247,
        "10k",
        45 * 60,
        "Sub-45 nos 10K",
        "num:45'",
        "platinum",
        250,
        "Abaixo de 45 nos 10 km.",
      ],
      [
        248,
        "10k",
        40 * 60,
        "Sub-40 nos 10K",
        "num:40'",
        "diamond",
        350,
        "Menos de 40 minutos. Ritmo de respeito.",
      ],
      [
        249,
        "10k",
        39 * 60,
        "Sub-39 nos 10K",
        "num:39'",
        "diamond",
        400,
        "Mais um minuto arrancado do relógio.",
      ],
      [
        250,
        "10k",
        38 * 60,
        "Sub-38 nos 10K",
        "num:38'",
        "diamond",
        400,
        "Abaixo de 38. Cada segundo foi suado.",
      ],
      [
        251,
        "10k",
        37 * 60,
        "Sub-37 nos 10K",
        "num:37'",
        "legendary",
        600,
        "Menos de 37 minutos nos 10 km.",
      ],
      [
        252,
        "10k",
        36 * 60,
        "Sub-36 nos 10K",
        "num:36'",
        "legendary",
        600,
        "Abaixo de 36. Pouquíssimos chegam.",
      ],
      [
        253,
        "10k",
        35 * 60,
        "Sub-35 nos 10K",
        "num:35'",
        "legendary",
        800,
        "Abaixo de 35 nos 10 km. O topo da rua.",
      ],
      // Meia maratona
      [
        229,
        "21k",
        120 * 60,
        "Sub-2h na Meia",
        "num:2h",
        "platinum",
        250,
        "Meia maratona abaixo de duas horas.",
      ],
      [
        279,
        "21k",
        105 * 60,
        "Sub-1h45 na Meia",
        "num:1h45",
        "diamond",
        350,
        "Meia maratona abaixo de 1h45.",
      ],
      [
        293,
        "21k",
        100 * 60,
        "Sub-1h40 na Meia",
        "num:1h40",
        "diamond",
        400,
        "Meia maratona abaixo de 1h40.",
      ],
      [
        294,
        "21k",
        95 * 60,
        "Sub-1h35 na Meia",
        "num:1h35",
        "legendary",
        600,
        "Meia maratona abaixo de 1h35.",
      ],
      [
        295,
        "21k",
        90 * 60,
        "Sub-1h30 na Meia",
        "num:1h30",
        "legendary",
        800,
        "Meia maratona abaixo de 1h30. Nível raro.",
      ],
      // Maratona
      [
        230,
        "42k",
        240 * 60,
        "Sub-4h na Maratona",
        "num:4h",
        "diamond",
        400,
        "Maratona abaixo de quatro horas.",
      ],
      [
        280,
        "42k",
        210 * 60,
        "Sub-3h30 na Maratona",
        "num:3h30",
        "diamond",
        400,
        "Maratona abaixo de 3h30.",
      ],
      [
        296,
        "42k",
        200 * 60,
        "Sub-3h20 na Maratona",
        "num:3h20",
        "diamond",
        400,
        "Maratona abaixo de 3h20.",
      ],
      [
        297,
        "42k",
        195 * 60,
        "Sub-3h15 na Maratona",
        "num:3h15",
        "legendary",
        600,
        "Maratona abaixo de 3h15.",
      ],
      [
        298,
        "42k",
        190 * 60,
        "Sub-3h10 na Maratona",
        "num:3h10",
        "legendary",
        600,
        "Maratona abaixo de 3h10.",
      ],
      [
        299,
        "42k",
        185 * 60,
        "Sub-3h05 na Maratona",
        "num:3h05",
        "legendary",
        700,
        "Maratona abaixo de 3h05. Quase lá.",
      ],
      [
        300,
        "42k",
        180 * 60,
        "Sub-3h na Maratona",
        "num:3h",
        "legendary",
        800,
        "Maratona abaixo de três horas. O sonho de todo corredor de rua.",
      ],
    ] as const
  ).map(([id, d, seconds, name, icon, rarity, xp, description]) =>
    runMedal(
      id,
      name,
      rarity,
      xp,
      icon,
      description,
      `Fazer ${RUN_DISTANCES.find((x) => x.id === d)?.label ?? d} em menos de ${fmtLimit(seconds)}.`,
      (f) => underTime(f, d, seconds),
    ),
  ),
  runMedal(
    231,
    "Dia Duplo",
    "silver",
    60,
    "Dumbbell",
    "Força e fôlego no mesmo dia.",
    "Fazer musculação e correr no mesmo dia.",
    (f) => {
      const ws = new Set(f.workoutDates);
      return firstRun(f, (r) => ws.has(r.date), "Treino e corrida no mesmo dia");
    },
  ),
  runMedal(
    232,
    "Atleta Híbrido",
    "gold",
    150,
    "Shuffle",
    "Academia e rua andando juntas.",
    "Bater na mesma semana a meta de treinos e a meta de km.",
    (f) => {
      const train = new Map(f.weeks.map((w) => [w.monday, w.reached]));
      let date: string | null = null;
      for (const w of f.runWeeks) {
        const t = train.get(w.monday);
        if (w.reached && t) {
          date = w.reached > t ? w.reached : t;
          break;
        }
      }
      return first(date, "As duas metas na mesma semana");
    },
  ),
  runMedal(
    233,
    "Corrida ao Amanhecer",
    "bronze",
    40,
    "Sunrise",
    "A cidade ainda dormia e você já estava correndo.",
    "Registrar uma corrida antes das 6h.",
    (f) => firstRun(f, (r) => hourOf(r.performed_at) < 6, "Corrida antes das 6h"),
    true,
  ),
  runMedal(
    234,
    "Corrida da Meia-Noite",
    "bronze",
    40,
    "Moon",
    "O dia acabou, a corrida não.",
    "Registrar uma corrida depois das 22h.",
    (f) => firstRun(f, (r) => hourOf(r.performed_at) >= 22, "Corrida depois das 22h"),
    true,
  ),
  runMedal(
    235,
    "Minha São Silvestre",
    "silver",
    80,
    "PartyPopper",
    "Fechou o ano correndo, como manda a tradição.",
    "Correr no dia 31 de dezembro.",
    (f) => firstRun(f, (r) => r.date.slice(5) === "12-31", "Corrida no dia 31/12"),
    true,
  ),
  runMedal(
    236,
    "Natal na Rua",
    "silver",
    60,
    "Gift",
    "Até no Natal você saiu para correr.",
    "Correr no dia 25 de dezembro.",
    (f) => firstRun(f, (r) => r.date.slice(5) === "12-25", "Corrida no Natal"),
    true,
  ),
  runMedal(
    237,
    "Um Km por Ano",
    "legendary",
    600,
    "Cake",
    "Um quilômetro para cada ano de vida, no seu dia.",
    "No seu aniversário, correr pelo menos 1 km para cada ano de idade.",
    (f) => {
      if (!f.birthDate)
        return {
          date: null,
          current: 0,
          target: 1,
          unavailable: "Cadastre sua data de nascimento no Perfil.",
        };
      const b = f.birthDate;
      return firstRun(
        f,
        (r) => r.date.slice(5) === b.slice(5) && r.distance_km >= ageOn(b, r.date),
        "Um km por ano no aniversário",
      );
    },
    true,
  ),
  runMedal(
    238,
    "Além da Maratona",
    "legendary",
    600,
    "Infinity",
    "Mais longe que os 42 km. Território de ultramaratonista.",
    "Correr mais de 42,2 km em uma única corrida.",
    (f) => firstRun(f, (r) => r.distance_km > 42.3, "Ultramaratona"),
    true,
  ),
];

export const MEDALS: MedalDef[] = [
  // 01 — Primeiros Passos
  {
    id: 1,
    name: "O Primeiro Passo",
    category: "inicio",
    rarity: "bronze",
    xp: 50,
    icon: "Footprints",
    description: "Toda grande jornada começa com uma decisão.",
    condition: "Registrar o primeiro treino.",
    evaluate: (f) => first(f.workoutDates[0], "Primeiro treino"),
  },
  {
    id: 2,
    name: "Primeira Pesagem",
    category: "inicio",
    rarity: "bronze",
    xp: 20,
    icon: "Scale",
    description: "O primeiro registro de uma evolução que está apenas começando.",
    condition: "Registrar o primeiro peso corporal.",
    evaluate: (f) => first(f.weightDays[0], "Primeira pesagem"),
  },
  {
    id: 3,
    name: "Primeira Rotina",
    category: "inicio",
    rarity: "bronze",
    xp: 20,
    icon: "ClipboardList",
    description: "Organização é o primeiro passo para a evolução.",
    condition: "Criar a primeira ficha de treino.",
    evaluate: (f) => first(f.templateDates[0], "Primeira ficha"),
  },
  {
    id: 4,
    name: "Primeira Semana",
    category: "inicio",
    rarity: "bronze",
    xp: 30,
    icon: "CalendarCheck",
    description: "Uma semana concluída. Uma nova história começou.",
    condition: "Concluir uma semana (segunda a domingo) com pelo menos 1 treino.",
    evaluate: (f) => {
      const w = f.weeks.find((x) => x.done > 0);
      const end = w ? weekEnd(w.monday) : null;
      return {
        date: end && end < f.today ? end : null,
        current: w ? (end && end < f.today ? 1 : 0) : 0,
        target: 1,
        label: w ? "Semana em andamento" : "Nenhum treino ainda",
      };
    },
  },
  {
    id: 5,
    name: "Primeiro Recorde",
    category: "inicio",
    rarity: "silver",
    xp: 50,
    icon: "Trophy",
    description: "Hoje você superou uma marca que antes parecia distante.",
    condition: "Registrar o primeiro recorde pessoal em um exercício.",
    evaluate: (f) => first(f.records[0]?.date, "Primeiro recorde"),
  },

  // 02 — Consistência
  {
    id: 6,
    name: "Ritmo de Iniciante",
    category: "consistencia",
    rarity: "bronze",
    xp: 40,
    icon: "Activity",
    description: "O ritmo começa a fazer parte da sua rotina.",
    condition: "Realizar 3 treinos em uma mesma semana.",
    evaluate: (f) => inSamePeriod(f.workoutDates, weekIndex, 3, "treinos na mesma semana"),
  },
  {
    id: 7,
    name: "Sem Desculpas",
    category: "consistencia",
    rarity: "silver",
    xp: 70,
    icon: "Flame",
    description: "A consistência começa quando você transforma intenção em hábito.",
    condition: "Atingir a meta semanal de treinos por 2 semanas seguidas.",
    evaluate: (f) =>
      streak(
        f.weeks.map((w) => w.reached),
        2,
        "semanas",
        true,
      ),
  },
  {
    id: 8,
    name: "Disciplina em Construção",
    category: "consistencia",
    rarity: "gold",
    xp: 120,
    icon: "Shield",
    description: "Quatro semanas mostrando que você está comprometido.",
    condition: "Atingir a meta semanal de treinos por 4 semanas seguidas.",
    evaluate: (f) =>
      streak(
        f.weeks.map((w) => w.reached),
        4,
        "semanas",
        true,
      ),
  },
  {
    id: 9,
    name: "Um Mês de Compromisso",
    category: "consistencia",
    rarity: "gold",
    xp: 150,
    icon: "CalendarDays",
    description: "Um mês inteiro de dedicação registrado.",
    condition: "Realizar pelo menos 12 treinos em um mesmo mês.",
    evaluate: (f) => inSamePeriod(f.workoutDates, (d) => d.slice(0, 7), 12, "treinos no mesmo mês"),
  },
  {
    id: 10,
    name: "Frequência Impecável",
    category: "consistencia",
    rarity: "platinum",
    xp: 200,
    icon: "Target",
    description: "A disciplina deixou de ser uma escolha ocasional.",
    condition: "Atingir a meta semanal de treinos por 8 semanas seguidas.",
    evaluate: (f) =>
      streak(
        f.weeks.map((w) => w.reached),
        8,
        "semanas",
        true,
      ),
  },
  {
    id: 11,
    name: "100 Dias de Jornada",
    category: "consistencia",
    rarity: "gold",
    xp: 150,
    icon: "Hourglass",
    description: "Cem dias de uma jornada que merece ser lembrada.",
    condition: "Completar 100 dias desde o primeiro treino (não exige treinar todos os dias).",
    evaluate: (f) => daysSince(f.workoutDates[0] ?? null, 100, f.today, "dias"),
  },
  {
    id: 12,
    name: "Meio Ano de Evolução",
    category: "consistencia",
    rarity: "platinum",
    xp: 250,
    icon: "CalendarRange",
    description: "Seis meses de história, esforço e evolução.",
    condition: "Completar 6 meses desde o primeiro treino.",
    evaluate: (f) => {
      const s = f.workoutDates[0];
      if (!s) return { date: null, current: 0, target: 6, label: "0 / 6 meses" };
      const goal = monthsAfter(s, 6);
      let m = 0;
      while (m < 6 && monthsAfter(s, m + 1) <= f.today) m++;
      return {
        date: goal <= f.today ? goal : null,
        current: m,
        target: 6,
        label: `${m} / 6 meses`,
      };
    },
  },
  {
    id: 13,
    name: "Um Ano de Dedicação",
    category: "consistencia",
    rarity: "diamond",
    xp: 400,
    icon: "Award",
    description: "Um ano inteiro desde o início da sua transformação.",
    condition: "Completar 365 dias desde o primeiro treino.",
    evaluate: (f) => daysSince(f.workoutDates[0] ?? null, 365, f.today, "dias"),
  },

  // 03 — Força e Performance
  {
    id: 14,
    name: "Quebrando Limites",
    category: "forca",
    rarity: "silver",
    xp: 70,
    icon: "Zap",
    description: "Cada recorde é uma prova da sua evolução.",
    condition: "Alcançar 3 recordes pessoais.",
    evaluate: (f) =>
      count(
        f.records.map((r) => r.date),
        3,
        "recordes",
      ),
  },
  {
    id: 15,
    name: "Em Evolução",
    category: "forca",
    rarity: "gold",
    xp: 120,
    icon: "TrendingUp",
    description: "Você está construindo uma versão mais forte de si mesmo.",
    condition: "Alcançar 5 recordes pessoais.",
    evaluate: (f) =>
      count(
        f.records.map((r) => r.date),
        5,
        "recordes",
      ),
  },
  {
    id: 16,
    name: "Máquina de Recordes",
    category: "forca",
    rarity: "platinum",
    xp: 200,
    icon: "Cog",
    description: "Dez marcas superadas. Dez motivos para continuar.",
    condition: "Alcançar 10 recordes pessoais.",
    evaluate: (f) =>
      count(
        f.records.map((r) => r.date),
        10,
        "recordes",
      ),
  },
  {
    id: 17,
    name: "Recordista",
    category: "forca",
    rarity: "diamond",
    xp: 350,
    icon: "Medal",
    description: "Sua evolução está registrada em cada novo recorde.",
    condition: "Alcançar 25 recordes pessoais.",
    evaluate: (f) =>
      count(
        f.records.map((r) => r.date),
        25,
        "recordes",
      ),
  },
  {
    id: 18,
    name: "Lenda dos Recordes",
    category: "forca",
    rarity: "legendary",
    xp: 600,
    icon: "Crown",
    description: "Uma coleção de marcas que representa sua dedicação.",
    condition: "Alcançar 50 recordes pessoais.",
    evaluate: (f) =>
      count(
        f.records.map((r) => r.date),
        50,
        "recordes",
      ),
  },
  {
    id: 19,
    name: "Volume de Respeito",
    category: "forca",
    rarity: "bronze",
    xp: 50,
    icon: "Dumbbell",
    description: "Cada repetição contribui para a construção do resultado.",
    condition: `Acumular ${N(10000)} kg de volume (carga × repetições).`,
    evaluate: (f) => thresholdSteps(f.volumeSteps, f.totalVolume, 10000, "kg"),
  },
  {
    id: 20,
    name: "Toneladas de Esforço",
    category: "forca",
    rarity: "silver",
    xp: 100,
    icon: "Weight",
    description: "Cem toneladas movimentadas ao longo da sua jornada.",
    condition: `Acumular ${N(100000)} kg de volume.`,
    evaluate: (f) => thresholdSteps(f.volumeSteps, f.totalVolume, 100000, "kg"),
  },
  {
    id: 21,
    name: "Meio Milhão",
    category: "forca",
    rarity: "gold",
    xp: 200,
    icon: "Mountain",
    description: "Meio milhão de quilos movimentados. Uma marca impressionante.",
    condition: `Acumular ${N(500000)} kg de volume.`,
    evaluate: (f) => thresholdSteps(f.volumeSteps, f.totalVolume, 500000, "kg"),
  },
  {
    id: 22,
    name: "Um Milhão de Quilos",
    category: "forca",
    rarity: "diamond",
    xp: 400,
    icon: "Rocket",
    description: "Um milhão de quilos. Sua dedicação ganhou números impressionantes.",
    condition: `Acumular ${N(1000000)} kg de volume.`,
    evaluate: (f) => thresholdSteps(f.volumeSteps, f.totalVolume, 1000000, "kg"),
  },
  {
    id: 23,
    name: "Especialista em Evolução",
    category: "forca",
    rarity: "platinum",
    xp: 200,
    icon: "LineChart",
    description: "A evolução não está em um único exercício, mas no conjunto.",
    condition: "Superar a carga do primeiro registro em 5 exercícios diferentes.",
    evaluate: (f) => count(f.positiveEvolution, 5, "exercícios"),
  },

  // 04 — Evolução Corporal
  {
    id: 24,
    name: "Ponto de Partida",
    category: "corpo",
    rarity: "bronze",
    xp: 20,
    icon: "MapPin",
    description: "Conhecer seu ponto de partida é parte da evolução.",
    condition: "Registrar o primeiro peso corporal.",
    evaluate: (f) => first(f.weightDays[0], "Primeira pesagem"),
  },
  {
    id: 25,
    name: "Acompanhamento Ativo",
    category: "corpo",
    rarity: "bronze",
    xp: 50,
    icon: "Eye",
    description: "Acompanhar sua evolução é um compromisso consigo mesmo.",
    condition: "Registrar 5 pesagens em datas diferentes.",
    evaluate: (f) => count(f.weightDays, 5, "pesagens"),
  },
  {
    id: 26,
    name: "Olho na Evolução",
    category: "corpo",
    rarity: "silver",
    xp: 80,
    icon: "Binoculars",
    description: "Dez registros que ajudam a contar sua história.",
    condition: "Registrar 10 pesagens em datas diferentes.",
    evaluate: (f) => count(f.weightDays, 10, "pesagens"),
  },
  {
    id: 27,
    name: "Constância no Acompanhamento",
    category: "corpo",
    rarity: "gold",
    xp: 150,
    icon: "Repeat",
    description: "Sua evolução também merece ser acompanhada.",
    condition: "Registrar peso em 12 semanas diferentes.",
    evaluate: (f) => count(f.weightWeekDates, 12, "semanas"),
  },
  {
    id: 28,
    name: "Um Ano de Registros",
    category: "corpo",
    rarity: "diamond",
    xp: 350,
    icon: "BookOpen",
    description: "Um ano acompanhando de perto sua trajetória.",
    condition: "Registrar peso em 40 semanas diferentes dentro de 52 semanas.",
    evaluate: (f) => {
      let date: string | null = null;
      let best = 0;
      f.weightWeeks.forEach((wi, i) => {
        const inWindow = f.weightWeeks.filter((x) => x > wi - 52 && x <= wi).length;
        best = Math.max(best, inWindow);
        if (!date && inWindow >= 40) date = f.weightWeekDates[i] ?? null;
      });
      const c = Math.min(best, 40);
      return { date, current: c, target: 40, label: `${c} / 40 semanas` };
    },
  },

  // 05 — Grandes Marcos
  ...(
    [
      [29, 10, "bronze", 50, "Dez treinos registrados. O começo de uma grande coleção."],
      [30, 25, "silver", 80, "Vinte e cinco vezes em que você escolheu evoluir."],
      [31, 50, "gold", 150, "Cinquenta capítulos da sua história."],
      [32, 100, "platinum", 250, "Cem treinos. Uma marca que merece ser eternizada."],
      [33, 200, "diamond", 400, "Duzentas sessões construindo sua melhor versão."],
      [34, 500, "legendary", 800, "Quinhentos capítulos de dedicação. Uma jornada extraordinária."],
    ] as const
  ).map(([id, n, rarity, xp, description]): MedalDef => ({
    id,
    name: `${n} Treinos`,
    category: "marcos",
    rarity,
    xp,
    icon: `num:${n}`,
    description,
    condition: `Completar ${n} sessões de treino.`,
    evaluate: (f) => count(f.workoutDates, n, "treinos"),
  })),
  {
    id: 35,
    name: "Presença Garantida",
    category: "marcos",
    rarity: "diamond",
    xp: 350,
    icon: "Infinity",
    description: "Doze meses mantendo a atividade como parte da sua vida.",
    condition: "Treinar pelo menos uma vez por mês durante 12 meses seguidos.",
    evaluate: (f) => {
      const months = uniq(f.workoutDates.map((d) => d.slice(0, 7)));
      const firstDay = new Map<string, string>();
      for (const d of f.workoutDates)
        if (!firstDay.has(d.slice(0, 7))) firstDay.set(d.slice(0, 7), d);
      const items: (string | null)[] = [];
      if (months[0]) {
        for (let m = months[0]; m <= f.today.slice(0, 7); m = monthsAfter(`${m}-01`, 1).slice(0, 7))
          items.push(firstDay.get(m) ?? null);
      }
      const p = streak(items, 12, "meses", true);
      return { ...p, label: `${p.current} / 12 meses seguidos` };
    },
  },

  // 06 — Conquistas Secretas
  {
    id: 36,
    name: "Domingo Também Conta",
    category: "secretas",
    rarity: "silver",
    xp: 80,
    icon: "Sun",
    secret: true,
    description: "O compromisso não conhece calendário.",
    condition: "Treinar em 5 domingos diferentes.",
    evaluate: (f) => count(uniq(f.workoutDates.filter((d) => weekdayOf(d) === 6)), 5, "domingos"),
  },
  {
    id: 37,
    name: "Madrugador",
    category: "secretas",
    rarity: "gold",
    xp: 120,
    icon: "Sunrise",
    secret: true,
    description: "Enquanto muitos ainda estão dormindo, você já começou.",
    condition: "Registrar 10 treinos iniciados antes das 7h.",
    evaluate: (f) =>
      count(
        f.workouts.filter((w) => hourOf(w.performed_at) < 7).map((w) => w.workout_date),
        10,
        "treinos",
      ),
  },
  {
    id: 38,
    name: "Coruja da Academia",
    category: "secretas",
    rarity: "gold",
    xp: 120,
    icon: "Moon",
    secret: true,
    description: "A evolução também acontece quando o dia termina.",
    condition: "Registrar 10 treinos iniciados depois das 20h.",
    evaluate: (f) =>
      count(
        f.workouts.filter((w) => hourOf(w.performed_at) >= 20).map((w) => w.workout_date),
        10,
        "treinos",
      ),
  },
  {
    id: 39,
    name: "Semana Histórica",
    category: "secretas",
    rarity: "diamond",
    xp: 250,
    icon: "Star",
    secret: true,
    description: "Uma semana que merece entrar para a história.",
    condition: "Bater 3 recordes pessoais na mesma semana.",
    evaluate: (f) =>
      inSamePeriod(
        f.records.map((r) => r.date),
        weekIndex,
        3,
        "recordes na mesma semana",
      ),
  },
  {
    id: 40,
    name: "Mês Extraordinário",
    category: "secretas",
    rarity: "platinum",
    xp: 200,
    icon: "Sparkles",
    secret: true,
    description: "Um mês de dedicação acima da sua própria rotina.",
    condition: "Completar 16 treinos no mesmo mês.",
    evaluate: (f) => inSamePeriod(f.workoutDates, (d) => d.slice(0, 7), 16, "treinos no mesmo mês"),
  },
  {
    id: 41,
    name: "Além da Rotina",
    category: "secretas",
    rarity: "gold",
    xp: 120,
    icon: "Shuffle",
    secret: true,
    description: "Variar também faz parte da jornada.",
    condition: "Treinar 3 fichas diferentes no mesmo mês.",
    evaluate: (f) => {
      const seen = new Map<string, Set<string>>();
      let date: string | null = null;
      let best = 0;
      for (const w of f.workouts) {
        const m = w.workout_date.slice(0, 7);
        const s = seen.get(m) ?? new Set<string>();
        s.add(w.template_id ?? w.template_name);
        seen.set(m, s);
        best = Math.max(best, s.size);
        if (!date && s.size >= 3) date = w.workout_date;
      }
      return {
        date,
        current: Math.min(best, 3),
        target: 3,
        label: `${Math.min(best, 3)} / 3 fichas no mesmo mês`,
      };
    },
  },
  {
    id: 42,
    name: "A Jornada Continua",
    category: "secretas",
    rarity: "gold",
    xp: 150,
    icon: "RotateCcw",
    secret: true,
    description: "Recomeçar também é uma conquista.",
    condition: "Voltar a treinar depois de 30 dias ou mais sem treino.",
    evaluate: (f) => {
      const d = f.workoutDates.find(
        (x, i) => i > 0 && Date.parse(x) - Date.parse(f.workoutDates[i - 1] ?? x) >= 30 * 86400000,
      );
      return first(d, "Retorno após 30 dias");
    },
  },
  {
    id: 43,
    name: "Três Metas, Um Mês",
    category: "secretas",
    rarity: "diamond",
    xp: 300,
    icon: "ListChecks",
    secret: true,
    description: "Um mês em que seus objetivos se transformaram em resultados.",
    condition:
      "Concluir 3 metas semanais (treino, km de corrida, alimentação ou suplementação) no mesmo mês.",
    evaluate: (f) =>
      inSamePeriod(
        goalCompletions(f).map((g) => g.date),
        (d) => d.slice(0, 7),
        3,
        "metas no mesmo mês",
      ),
  },
  {
    id: 44,
    name: "A Primeira Página",
    category: "secretas",
    rarity: "silver",
    xp: 70,
    icon: "BookMarked",
    secret: true,
    description: "Trinta dias desde que você começou a escrever sua história.",
    condition: "Completar 30 dias desde o primeiro registro no app.",
    evaluate: (f) => daysSince(f.firstActivity, 30, f.today, "dias"),
  },
  {
    id: 45,
    name: "Primeiro Dia do Mês",
    category: "secretas",
    rarity: "silver",
    xp: 70,
    icon: "CalendarPlus",
    secret: true,
    description: "Um novo mês começa, e você já escolheu evoluir.",
    condition: "Treinar no primeiro dia de um mês.",
    evaluate: (f) =>
      first(
        f.workoutDates.find((d) => d.slice(8) === "01"),
        "Treino no dia 1º",
      ),
  },
  {
    id: 46,
    name: "Último Dia do Mês",
    category: "secretas",
    rarity: "silver",
    xp: 70,
    icon: "CalendarMinus",
    secret: true,
    description: "Você encerra o mês da mesma forma que constrói sua evolução: em movimento.",
    condition: "Treinar no último dia de um mês.",
    evaluate: (f) => first(f.workoutDates.find(isLastDayOfMonth), "Treino no último dia do mês"),
  },
  {
    id: 47,
    name: "Domingo em Movimento",
    category: "secretas",
    rarity: "bronze",
    xp: 40,
    icon: "SunMedium",
    secret: true,
    description: "Enquanto o mundo desacelera, sua jornada continua.",
    condition: "Treinar pela primeira vez em um domingo.",
    evaluate: (f) =>
      first(
        f.workoutDates.find((d) => weekdayOf(d) === 6),
        "Treino no domingo",
      ),
  },
  {
    id: 48,
    name: "Meu Dia, Minha Conquista",
    category: "secretas",
    rarity: "gold",
    xp: 150,
    icon: "Cake",
    secret: true,
    description: "Seu dia especial também é uma oportunidade de celebrar sua evolução.",
    condition: "Treinar no dia do seu aniversário.",
    evaluate: (f) => {
      if (!f.birthDate)
        return {
          date: null,
          current: 0,
          target: 1,
          unavailable: "Cadastre sua data de nascimento no Perfil.",
        };
      const md = f.birthDate.slice(5);
      return first(
        f.workoutDates.find((d) => d.slice(5) === md),
        "Treino no aniversário",
      );
    },
  },
  {
    id: 49,
    name: "Natal em Movimento",
    category: "secretas",
    rarity: "gold",
    xp: 150,
    icon: "Gift",
    secret: true,
    description: "Até no Natal, sua dedicação faz parte da sua história.",
    condition: "Treinar no dia 25 de dezembro.",
    evaluate: (f) =>
      first(
        f.workoutDates.find((d) => d.slice(5) === "12-25"),
        "Treino no Natal",
      ),
  },
  {
    id: 50,
    name: "Ano Novo, Mesma Determinação",
    category: "secretas",
    rarity: "platinum",
    xp: 200,
    icon: "PartyPopper",
    secret: true,
    description: "Um novo ano começa, mas seu compromisso com a evolução continua.",
    condition: "Treinar no dia 1º de janeiro.",
    evaluate: (f) =>
      first(
        f.workoutDates.find((d) => d.slice(5) === "01-01"),
        "Treino no Ano Novo",
      ),
  },

  // 07 — Alimentação
  {
    id: 51,
    name: "Primeiro Registro Alimentar",
    category: "alimentacao",
    rarity: "bronze",
    xp: 20,
    icon: "Utensils",
    description: "Toda evolução começa com o primeiro registro.",
    condition: "Registrar a primeira refeição.",
    evaluate: (f) => first(f.firstMeal, "Primeira refeição"),
  },
  {
    id: 52,
    name: "Dia Completo",
    category: "alimentacao",
    rarity: "bronze",
    xp: 30,
    icon: "UtensilsCrossed",
    description: "Um dia inteiro acompanhado, refeição por refeição.",
    condition: "Registrar as quatro refeições de um mesmo dia.",
    evaluate: (f) => {
      const d = f.mealDays.find((x) => (f.mealDayCount.get(x) ?? 0) >= 4);
      const best = Math.max(0, ...f.mealDayCount.values());
      return {
        date: d ?? null,
        current: d ? 4 : Math.min(best, 4),
        target: 4,
        label: `${d ? 4 : Math.min(best, 4)} / 4 refeições no mesmo dia`,
      };
    },
  },
  {
    id: 53,
    name: "Uma Semana de Consciência",
    category: "alimentacao",
    rarity: "bronze",
    xp: 40,
    icon: "Salad",
    description: "Sete dias prestando atenção aos seus hábitos.",
    condition: "Registrar refeições em 7 dias diferentes.",
    evaluate: (f) => count(f.mealDays, 7, "dias"),
  },
  {
    id: 54,
    name: "Meta no Prato",
    category: "alimentacao",
    rarity: "silver",
    xp: 50,
    icon: "Apple",
    description: "Planejamento e consistência caminhando juntos.",
    condition: "Cumprir a meta semanal de pelo menos uma refeição.",
    evaluate: (f) =>
      first(
        sortDates(f.mealWeeks.map((w) => w.anyMet).filter((d): d is string => !!d))[0],
        "Uma meta de refeição cumprida",
      ),
  },
  {
    id: 55,
    name: "Semana Equilibrada",
    category: "alimentacao",
    rarity: "gold",
    xp: 120,
    icon: "Wheat",
    description: "Uma semana em que seu planejamento virou resultado.",
    condition: "Cumprir na mesma semana as metas de todas as refeições com meta.",
    evaluate: (f) => {
      const w = f.mealWeeks.find((x) => x.allMet);
      const cur = f.mealWeeks[f.mealWeeks.length - 1];
      return w
        ? { date: w.allMet, current: 1, target: 1, label: "Semana completa" }
        : {
            date: null,
            current: cur?.metCount ?? 0,
            target: cur?.goalCount || 4,
            label: cur
              ? `${cur.metCount} / ${cur.goalCount} metas nesta semana`
              : "Defina suas metas da semana",
          };
    },
  },
  {
    id: 56,
    name: "Consistência Alimentar",
    category: "alimentacao",
    rarity: "platinum",
    xp: 200,
    icon: "Leaf",
    description: "Bons hábitos são construídos com continuidade.",
    condition: "Cumprir todas as metas alimentares por 4 semanas seguidas.",
    evaluate: (f) =>
      streak(
        f.mealWeeks.map((w) => w.allMet),
        4,
        "semanas",
        true,
      ),
  },
  {
    id: 57,
    name: "Um Mês de Organização",
    category: "alimentacao",
    rarity: "gold",
    xp: 150,
    icon: "NotebookPen",
    description: "Um mês inteiro acompanhando suas escolhas.",
    condition: "Registrar refeições em 25 dias de um mesmo mês.",
    evaluate: (f) => inSamePeriod(f.mealDays, (d) => d.slice(0, 7), 25, "dias no mesmo mês"),
  },
  {
    id: 58,
    name: "Mestre do Planejamento",
    category: "alimentacao",
    rarity: "diamond",
    xp: 400,
    icon: "ChefHat",
    description: "Sua organização se transformou em um hábito consistente.",
    condition: "Cumprir todas as metas alimentares por 12 semanas seguidas.",
    evaluate: (f) =>
      streak(
        f.mealWeeks.map((w) => w.allMet),
        12,
        "semanas",
        true,
      ),
  },
  {
    id: 59,
    name: "Quatro Refeições, Uma Rotina",
    category: "alimentacao",
    rarity: "bronze",
    xp: 30,
    icon: "Grid2x2",
    description: "Todas as etapas da sua alimentação fazem parte da jornada.",
    condition: "Registrar ao menos uma vez cada tipo de refeição.",
    evaluate: (f) => {
      const ds = MEALS.map((m) => f.mealFirst[m]).filter((d): d is string => !!d);
      return {
        date: ds.length === 4 ? (sortDates(ds)[3] ?? null) : null,
        current: ds.length,
        target: 4,
        label: `${ds.length} / 4 tipos (${
          MEALS.filter((m) => !f.mealFirst[m])
            .map((m) => MEAL_LABELS[m].toLowerCase())
            .join(", ") || "todos"
        })`,
      };
    },
  },
  {
    id: 60,
    name: "Cem Dias de Consistência",
    category: "alimentacao",
    rarity: "diamond",
    xp: 350,
    icon: "Carrot",
    description: "Cem dias acompanhando sua evolução alimentar.",
    condition: "Registrar refeições em 100 dias diferentes.",
    evaluate: (f) => count(f.mealDays, 100, "dias"),
  },

  // 08 — Suplementação
  {
    id: 61,
    name: "Primeiro Suplemento",
    category: "suplementacao",
    rarity: "bronze",
    xp: 20,
    icon: "Pill",
    description: "Sua rotina de suplementação começa a ganhar forma.",
    condition: "Cadastrar o primeiro suplemento.",
    evaluate: (f) => first(f.suppCreated[0], "Primeiro suplemento"),
  },
  {
    id: 62,
    name: "Primeira Dose",
    category: "suplementacao",
    rarity: "bronze",
    xp: 20,
    icon: "Droplet",
    description: "O primeiro passo de uma nova rotina.",
    condition: "Registrar a primeira dose como tomada.",
    evaluate: (f) => first(f.takenDoses[0], "Primeira dose tomada"),
  },
  {
    id: 63,
    name: "Uma Semana de Rotina",
    category: "suplementacao",
    rarity: "silver",
    xp: 60,
    icon: "CalendarCheck2",
    description: "Uma semana de organização e compromisso.",
    condition: "Tomar pelo menos 80% das doses programadas de uma semana.",
    evaluate: (f) => {
      const w = f.suppWeeks.find((x) => suppWeekOk(x, 80));
      const last = f.suppWeeks[f.suppWeeks.length - 1];
      return {
        date: w ? weekEnd(w.monday) : null,
        current: w ? 80 : Math.min(80, Math.round(last?.percent ?? 0)),
        target: 80,
        label: w
          ? "80% em uma semana"
          : `Última semana: ${(last?.percent ?? 0).toLocaleString("pt-BR")}% de adesão (meta 80%)`,
      };
    },
  },
  {
    id: 64,
    name: "Suplementação em Dia",
    category: "suplementacao",
    rarity: "gold",
    xp: 150,
    icon: "ShieldCheck",
    description: "Sua rotina está cada vez mais consistente.",
    condition: "Manter pelo menos 90% de adesão por 4 semanas seguidas.",
    evaluate: (f) =>
      streak(
        f.suppWeeks.map((w) => suppWeekOk(w, 90)),
        4,
        "semanas",
      ),
  },
  {
    id: 65,
    name: "Trinta Dias de Compromisso",
    category: "suplementacao",
    rarity: "gold",
    xp: 150,
    icon: "Clock",
    description: "Trinta dias de uma rotina acompanhada.",
    condition: "Completar 30 dias de acompanhamento com pelo menos 85% de adesão.",
    evaluate: (f) => rollingAdherence(f.doseDays, 30, 85),
  },
  {
    id: 66,
    name: "Sessenta Dias de Disciplina",
    category: "suplementacao",
    rarity: "platinum",
    xp: 250,
    icon: "Timer",
    description: "A consistência já faz parte da sua rotina.",
    condition: "Completar 60 dias de acompanhamento com pelo menos 85% de adesão.",
    evaluate: (f) => rollingAdherence(f.doseDays, 60, 85),
  },
  {
    id: 67,
    name: "Cem Doses Registradas",
    category: "suplementacao",
    rarity: "gold",
    xp: 150,
    icon: "FlaskConical",
    description: "Cem registros de compromisso com sua rotina.",
    condition: "Registrar 100 doses programadas como tomadas.",
    evaluate: (f) => count(f.takenDoses, 100, "doses"),
  },
  {
    id: 68,
    name: "Duzentas Doses",
    category: "suplementacao",
    rarity: "diamond",
    xp: 350,
    icon: "TestTubes",
    description: "Sua dedicação está registrada em cada etapa.",
    condition: "Registrar 200 doses programadas como tomadas.",
    evaluate: (f) => count(f.takenDoses, 200, "doses"),
  },
  {
    id: 69,
    name: "Rotina Impecável",
    category: "suplementacao",
    rarity: "diamond",
    xp: 400,
    icon: "BadgeCheck",
    description: "Organização e consistência em alto nível.",
    condition: "Manter pelo menos 95% de adesão por 8 semanas seguidas.",
    evaluate: (f) =>
      streak(
        f.suppWeeks.map((w) => suppWeekOk(w, 95)),
        8,
        "semanas",
      ),
  },
  {
    id: 70,
    name: "Mestre da Consistência",
    category: "suplementacao",
    rarity: "legendary",
    xp: 600,
    icon: "Gem",
    description: "Uma rotina construída com dedicação e continuidade.",
    condition: "Manter pelo menos 90% de adesão por 12 semanas seguidas.",
    evaluate: (f) =>
      streak(
        f.suppWeeks.map((w) => suppWeekOk(w, 90)),
        12,
        "semanas",
      ),
  },

  // Secretas que unem treino, alimentação e suplementação
  {
    id: 71,
    name: "Rotina Completa",
    category: "secretas",
    rarity: "gold",
    xp: 150,
    icon: "CircleCheckBig",
    secret: true,
    description: "Treino, alimentação e suplementação fazem parte de uma rotina completa.",
    condition: "Registrar as quatro refeições e tomar todas as doses programadas no mesmo dia.",
    evaluate: (f) => {
      const d = f.mealDays.find((x) => {
        const s = f.dayDoses.get(x);
        return (f.mealDayCount.get(x) ?? 0) >= 4 && !!s && s.total > 0 && s.taken === s.total;
      });
      return first(d, "Dia completo");
    },
  },
  {
    id: 72,
    name: "Semana de Ouro",
    category: "secretas",
    rarity: "diamond",
    xp: 350,
    icon: "HeartPulse",
    secret: true,
    description: "Uma semana em que planejamento e consistência caminharam juntos.",
    condition:
      "Cumprir todas as metas alimentares e ter 90% de adesão à suplementação na mesma semana.",
    evaluate: (f) =>
      first(
        combinedWeeks(f, false).find((x): x is string => !!x),
        "Semana de ouro",
      ),
  },
  {
    id: 73,
    name: "Corpo em Construção",
    category: "secretas",
    rarity: "legendary",
    xp: 600,
    icon: "PersonStanding",
    secret: true,
    description: "Uma evolução construída com dedicação em todas as áreas.",
    condition:
      "Por 4 semanas seguidas: metas alimentares cumpridas, 90% de adesão à suplementação e meta semanal de treinos atingida.",
    evaluate: (f) => streak(combinedWeeks(f, true), 4, "semanas"),
  },
  ...RUN_MEDALS,
  ...RUN_MEDALS_2,
];

/** Semanas encerradas com metas alimentares cumpridas e ≥ 90% de adesão (e, se pedido, meta de treino atingida). Valor = domingo da semana. */
function combinedWeeks(f: Facts, withTraining: boolean): (string | null)[] {
  const meal = new Map(f.mealWeeks.map((w) => [w.monday, w.allMet]));
  const train = new Map(f.weeks.map((w) => [w.monday, w.reached]));
  return f.suppWeeks.map((s) => {
    const ok = suppWeekOk(s, 90) && meal.get(s.monday) && (!withTraining || train.get(s.monday));
    return ok ? weekEnd(s.monday) : null;
  });
}

type GoalKind = "treino" | "corrida" | "alimentacao" | "suplementacao";
/** Metas semanais concluídas: treino (dia em que a meta foi atingida), alimentação (todas as metas) e suplementação (≥ 90%). */
export function goalCompletions(f: Facts): { date: string; kind: GoalKind; monday: string }[] {
  const out: { date: string; kind: GoalKind; monday: string }[] = [];
  for (const w of f.runWeeks)
    if (w.reached) out.push({ date: w.reached, kind: "corrida", monday: w.monday });
  for (const w of f.weeks)
    if (w.reached) out.push({ date: w.reached, kind: "treino", monday: w.monday });
  for (const w of f.mealWeeks)
    if (w.allMet) out.push({ date: w.allMet, kind: "alimentacao", monday: w.monday });
  for (const w of f.suppWeeks) {
    const d = suppWeekOk(w, 90);
    if (d) out.push({ date: d, kind: "suplementacao", monday: w.monday });
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

// ---------- XP e níveis ----------

export const LEVELS: { level: number; name: string; xp: number }[] = [
  [1, "Iniciante", 0],
  [2, "Comprometido", 300],
  [3, "Disciplinado", 800],
  [4, "Determinado", 1500],
  [5, "Evoluindo", 2500],
  [6, "Forte", 4000],
  [7, "Elite", 6000],
  [8, "Imparável", 9000],
  [9, "Lenda", 13000],
  [10, "Hall of Fame", 18000],
  [11, "Veterano", 25000],
  [12, "Experiente", 33000],
  [13, "Guerreiro", 42000],
  [14, "Ícone", 53000],
  [15, "Mestre", 66000],
  [16, "Lenda Viva", 82000],
  [17, "Imortal", 100000],
  [18, "Supremo", 125000],
  [19, "Ícone Imortal", 155000],
  [20, "Hall of Fame Elite", 200000],
].map(([level, name, xp]) => ({ level: level as number, name: name as string, xp: xp as number }));

export const XP = { workout: 50, weight: 20, record: 30, weeklyGoal: 100 } as const;
/** XP de uma corrida: 40 + 5 por km, até 150. */
export const runXp = (km: number) => Math.min(150, Math.round(40 + 5 * km));

export interface LevelInfo {
  level: number;
  name: string;
  xp: number;
  floor: number;
  next: number | null;
  nextName: string | null;
  percent: number;
}
export function levelFor(xp: number): LevelInfo {
  let cur = LEVELS[0] ?? { level: 1, name: "Iniciante", xp: 0 };
  for (const l of LEVELS) if (xp >= l.xp) cur = l;
  const next = LEVELS.find((l) => l.level === cur.level + 1) ?? null;
  return {
    level: cur.level,
    name: cur.name,
    xp,
    floor: cur.xp,
    next: next?.xp ?? null,
    nextName: next?.name ?? null,
    percent: next ? Math.min(100, ((xp - cur.xp) / (next.xp - cur.xp)) * 100) : 100,
  };
}

/** Medalha exclusiva do nível máximo (fora do catálogo). */
export const MAX_LEVEL_MEDAL = {
  id: 100,
  name: "Hall of Fame Elite",
  rarity: "legendary" as Rarity,
  icon: "Crown",
  description: "O reconhecimento máximo do My Training. Reservada a quem chegou ao nível 20.",
  condition: `Alcançar o nível 20 (${N(200000)} XP).`,
};

// ---------- Resultado final: medalhas, XP, níveis e jornada ----------

export type JourneyKind =
  | "treinos"
  | "corrida"
  | "recordes"
  | "corpo"
  | "alimentacao"
  | "suplementacao"
  | "medalhas"
  | "metas";
export interface JourneyEvent {
  date: string;
  kind: JourneyKind;
  title: string;
  description: string;
  icon: string;
  xp?: number;
  medalId?: number;
  rarity?: Rarity;
  order: number;
}
export interface MedalState {
  def: MedalDef;
  progress: Progress;
  unlocked: boolean;
}
export interface Achievements {
  medals: MedalState[];
  unlockedCount: number;
  xp: number;
  level: LevelInfo;
  levelHistory: { level: number; name: string; date: string }[];
  maxLevelDate: string | null;
  journey: JourneyEvent[];
  records: RecordEvent[];
  runPRs: RunPR[];
  totalVolume: number;
  workoutCount: number;
  runCount: number;
  runKm: number;
}

export function computeAchievements(input: AchievementInput): Achievements {
  const f = buildFacts(input);
  const medals: MedalState[] = MEDALS.map((def) => {
    const progress = def.evaluate(f);
    const unlocked = !!progress.date && progress.date <= f.today;
    return { def, progress: unlocked ? progress : { ...progress, date: null }, unlocked };
  });

  // XP: cada registro conta uma vez; medalhas só no primeiro desbloqueio.
  const xpEvents: { date: string; xp: number }[] = [];
  for (const d of f.workoutDates) xpEvents.push({ date: d, xp: XP.workout });
  for (const w of input.weights) xpEvents.push({ date: w.entry_date, xp: XP.weight });
  for (const r of f.records) xpEvents.push({ date: r.date, xp: XP.record });
  for (const w of f.weeks) if (w.reached) xpEvents.push({ date: w.reached, xp: XP.weeklyGoal });
  for (const r of f.runs) xpEvents.push({ date: r.date, xp: runXp(r.distance_km) });
  for (const p of f.runPRs) xpEvents.push({ date: p.date, xp: XP.record });
  for (const w of f.runWeeks) if (w.reached) xpEvents.push({ date: w.reached, xp: XP.weeklyGoal });
  for (const m of medals)
    if (m.unlocked && m.progress.date) xpEvents.push({ date: m.progress.date, xp: m.def.xp });
  xpEvents.sort((a, b) => a.date.localeCompare(b.date));

  let xp = 0;
  let lvl = 1;
  const levelHistory: { level: number; name: string; date: string }[] = [];
  for (const e of xpEvents) {
    xp += e.xp;
    const l = levelFor(xp);
    while (lvl < l.level) {
      lvl++;
      const def = LEVELS.find((x) => x.level === lvl);
      if (def) levelHistory.push({ level: lvl, name: def.name, date: e.date });
    }
  }
  const level = levelFor(xp);
  const maxLevelDate = levelHistory.find((l) => l.level === 20)?.date ?? null;

  return {
    medals,
    unlockedCount: medals.filter((m) => m.unlocked).length,
    xp,
    level,
    levelHistory,
    maxLevelDate,
    journey: buildJourney(f, input, medals, levelHistory),
    records: f.records,
    runPRs: f.runPRs,
    totalVolume: f.totalVolume,
    workoutCount: f.workoutDates.length,
    runCount: f.runs.length,
    runKm: f.runTotalKm,
  };
}

function buildJourney(
  f: Facts,
  input: AchievementInput,
  medals: MedalState[],
  levels: { level: number; name: string; date: string }[],
): JourneyEvent[] {
  const ev: JourneyEvent[] = [];
  let order = 0;
  const add = (e: Omit<JourneyEvent, "order">) => ev.push({ ...e, order: order++ });

  // Os "primeiros" (treino, pesagem, refeição, suplemento, dose) aparecem como as medalhas de cada um.
  f.records.forEach((r, i) =>
    add({
      date: r.date,
      kind: "recordes",
      title: i === 0 ? "Primeiro recorde pessoal" : `Novo recorde: ${r.name}`,
      description: `${r.name}: ${r.weight.toLocaleString("pt-BR")} kg, a maior carga até hoje.`,
      icon: "Trophy",
      xp: XP.record,
    }),
  );

  f.runPRs.forEach((p, i) =>
    add({
      date: p.date,
      kind: "corrida",
      title: i === 0 ? "Primeiro recorde de corrida" : `Novo recorde: ${p.label}`,
      description: `${p.label} em ${fmtDuration(p.seconds)}${p.source === "manual" ? " (informado por você)" : ""}.`,
      icon: "Timer",
      xp: XP.record,
    }),
  );
  // Corridas longas entram na jornada (10 km ou mais).
  for (const r of f.runs)
    if (r.distance_km >= 9.95)
      add({
        date: r.date,
        kind: "corrida",
        title: `${r.title}: ${r.distance_km.toLocaleString("pt-BR", { maximumFractionDigits: 2 })} km`,
        description: `Corrida longa em ${fmtDuration(r.duration_s)}.`,
        icon: "Footprints",
        xp: runXp(r.distance_km),
      });

  // Datas especiais: cada ocorrência entra na jornada (a medalha só vem na primeira).
  const bd = f.birthDate?.slice(5);
  for (const d of uniq(f.workoutDates)) {
    if (d.slice(5) === "12-25")
      add({
        date: d,
        kind: "treinos",
        title: "Treino no Natal",
        description: "Até no Natal você treinou.",
        icon: "Gift",
      });
    else if (d.slice(5) === "01-01")
      add({
        date: d,
        kind: "treinos",
        title: "Treino no Ano Novo",
        description: "O ano começou em movimento.",
        icon: "PartyPopper",
      });
    else if (d.slice(8) === "01")
      add({
        date: d,
        kind: "treinos",
        title: "Treino no primeiro dia do mês",
        description: "Começou o mês treinando.",
        icon: "CalendarPlus",
      });
    else if (isLastDayOfMonth(d))
      add({
        date: d,
        kind: "treinos",
        title: "Treino no último dia do mês",
        description: "Fechou o mês em movimento.",
        icon: "CalendarMinus",
      });
    if (bd && d.slice(5) === bd)
      add({
        date: d,
        kind: "treinos",
        title: "Treino no aniversário",
        description: "Comemorou o seu dia evoluindo.",
        icon: "Cake",
      });
    if (weekdayOf(d) === 6)
      add({
        date: d,
        kind: "treinos",
        title: "Treino no domingo",
        description: "O compromisso não tirou folga.",
        icon: "Sun",
      });
  }

  // Mudanças relevantes de peso: a cada 2 kg de diferença em relação à primeira pesagem.
  const ws = [...input.weights].sort((a, b) => a.entry_date.localeCompare(b.entry_date));
  const base = ws[0]?.weight_kg;
  if (base !== undefined) {
    let step = 0;
    for (const w of ws) {
      const s = Math.trunc((w.weight_kg - base) / 2);
      if (s !== 0 && Math.abs(s) > Math.abs(step)) {
        step = s;
        const diff = w.weight_kg - base;
        add({
          date: w.entry_date,
          kind: "corpo",
          title: `${diff > 0 ? "+" : "−"}${Math.abs(s * 2)} kg desde o início`,
          description: `Peso registrado: ${w.weight_kg.toLocaleString("pt-BR")} kg.`,
          icon: "Scale",
        });
      }
    }
  }

  for (const g of goalCompletions(f)) {
    if (g.kind === "treino")
      add({
        date: g.date,
        kind: "metas",
        title: "Meta semanal de treinos atingida",
        description: "Você cumpriu a meta de treinos da semana.",
        icon: "Target",
        xp: XP.weeklyGoal,
      });
    else if (g.kind === "corrida")
      add({
        date: g.date,
        kind: "corrida",
        title: "Meta semanal de km atingida",
        description: "Você correu os km que planejou para a semana.",
        icon: "Target",
        xp: XP.weeklyGoal,
      });
    else if (g.kind === "alimentacao")
      add({
        date: g.date,
        kind: "alimentacao",
        title: "Metas alimentares da semana cumpridas",
        description: "Todas as refeições com meta foram cumpridas na semana.",
        icon: "Wheat",
      });
    else
      add({
        date: g.date,
        kind: "suplementacao",
        title: "Semana de suplementação em dia",
        description: "Pelo menos 90% das doses da semana foram tomadas.",
        icon: "ShieldCheck",
      });
  }

  for (const m of medals)
    if (m.unlocked && m.progress.date)
      add({
        date: m.progress.date,
        kind: "medalhas",
        title: `Medalha: ${m.def.name}`,
        description: m.def.description,
        icon: m.def.icon,
        xp: m.def.xp,
        medalId: m.def.id,
        rarity: m.def.rarity,
      });

  for (const l of levels)
    add({
      date: l.date,
      kind: "medalhas",
      title: l.level === 20 ? `Nível máximo: ${l.name}` : `Nível ${l.level}: ${l.name}`,
      description: l.level === 20 ? "Você alcançou o topo do My Training." : "Você subiu de nível.",
      icon: l.level === 20 ? "Crown" : "ChevronsUp",
    });

  return ev.sort((a, b) => b.date.localeCompare(a.date) || b.order - a.order);
}
