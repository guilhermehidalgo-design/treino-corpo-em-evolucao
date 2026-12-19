// Regras de cálculo do My Training. Funções puras, cobertas por src/test/calc.test.ts.

export interface SetData {
  reps: number;
  weight: number;
}
export interface Session {
  workoutId: string;
  date: string; // yyyy-MM-dd (local)
  performedAt: string;
  sets: SetData[];
}
export interface SessionMetrics {
  maxLoad: number;
  avgLoad: number;
  volume: number;
  repsAtMax: number;
  e1rm: number;
  sets: number;
}
export type MetricKey = "maxLoad" | "avgLoad" | "volume" | "repsAtMax" | "e1rm";

/** 1RM estimada (Epley). Séries com 1 repetição usam o próprio peso. */
export function epley(weight: number, reps: number): number {
  return reps <= 1 ? weight : weight * (1 + reps / 30);
}

export function sessionMetrics(sets: SetData[]): SessionMetrics | null {
  if (sets.length === 0) return null;
  let maxLoad = -Infinity;
  let repsAtMax = 0;
  let volume = 0;
  let sum = 0;
  let e1rm = 0;
  for (const s of sets) {
    if (s.weight > maxLoad) {
      maxLoad = s.weight;
      repsAtMax = s.reps;
    } else if (s.weight === maxLoad && s.reps > repsAtMax) {
      repsAtMax = s.reps;
    }
    volume += s.reps * s.weight;
    sum += s.weight;
    e1rm = Math.max(e1rm, epley(s.weight, s.reps));
  }
  return { maxLoad, avgLoad: sum / sets.length, volume, repsAtMax, e1rm, sets: sets.length };
}

export interface Comparison {
  load: number;
  volume: number;
  e1rm: number;
}
export function compareMetrics(curr: SessionMetrics, prev: SessionMetrics): Comparison {
  return {
    load: curr.maxLoad - prev.maxLoad,
    volume: curr.volume - prev.volume,
    e1rm: curr.e1rm - prev.e1rm,
  };
}

export const REP_RANGES = [
  { label: "1 a 5 reps", min: 1, max: 5 },
  { label: "6 a 8 reps", min: 6, max: 8 },
  { label: "9 a 12 reps", min: 9, max: 12 },
  { label: "13+ reps", min: 13, max: Infinity },
] as const;

export interface RangeRecord {
  label: string;
  weight: number | null;
  date: string | null;
}
/** Melhor carga em cada faixa de repetições (a data é a da primeira vez que foi atingida). */
export function repRangeRecords(sessions: Session[]): RangeRecord[] {
  return REP_RANGES.map((r) => {
    let weight: number | null = null;
    let date: string | null = null;
    for (const s of sessions) {
      for (const set of s.sets) {
        if (set.reps >= r.min && set.reps <= r.max && (weight === null || set.weight > weight)) {
          weight = set.weight;
          date = s.date;
        }
      }
    }
    return { label: r.label, weight, date };
  });
}

function better(a: SessionMetrics, b: SessionMetrics): boolean {
  return a.maxLoad > b.maxLoad || (a.maxLoad === b.maxLoad && a.repsAtMax > b.repsAtMax);
}

/**
 * Estagnado: os 4 últimos treinos não superaram (em carga máxima, nem em repetições
 * na maior carga) o melhor resultado anterior a eles. `sessions` em ordem cronológica.
 */
export function isStagnant(sessions: Session[]): boolean {
  const ms = sessions.map((s) => sessionMetrics(s.sets)).filter((m): m is SessionMetrics => !!m);
  if (ms.length < 5) return false;
  const prior = ms.slice(0, -4);
  let best = prior[0];
  if (!best) return false;
  for (const p of prior) if (better(p, best)) best = p;
  const b = best;
  return ms.slice(-4).every((m) => !better(m, b));
}

/** Recorde de carga: maior carga do treino supera todas as anteriores (o 1º registro não conta). */
export function isLoadRecord(sessions: Session[], index: number): boolean {
  const cur = sessions[index];
  const m = cur ? sessionMetrics(cur.sets) : null;
  if (!m || index === 0) return false;
  let prevMax = -Infinity;
  for (let i = 0; i < index; i++) {
    const p = sessions[i];
    const pm = p ? sessionMetrics(p.sets) : null;
    if (pm) prevMax = Math.max(prevMax, pm.maxLoad);
  }
  return prevMax > -Infinity && m.maxLoad > prevMax;
}

/** Índice da semana (segunda a domingo) de uma data local yyyy-MM-dd. */
export function weekIndex(date: string): number {
  const [y, m, d] = date.split("-").map(Number);
  const day = Math.round(Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1) / 86400000);
  return Math.floor((day + 3) / 7); // 1970-01-01 foi quinta-feira
}

/** Semanas seguidas com ao menos 1 treino. A semana em andamento não quebra a sequência. */
export function weekStreaks(dates: string[], today: string): { current: number; longest: number } {
  const weeks = [...new Set(dates.map(weekIndex))].sort((a, b) => a - b);
  const set = new Set(weeks);
  let longest = 0;
  let run = 0;
  let prev: number | null = null;
  for (const w of weeks) {
    run = prev !== null && w === prev + 1 ? run + 1 : 1;
    longest = Math.max(longest, run);
    prev = w;
  }
  const thisWeek = weekIndex(today);
  let w = set.has(thisWeek) ? thisWeek : thisWeek - 1;
  let current = 0;
  while (set.has(w)) {
    current++;
    w--;
  }
  return { current, longest };
}

// ---------- Meta semanal ----------

export const DEFAULT_WEEKLY_GOAL = 3;

/** Idade completa em anos numa data (yyyy-MM-dd). */
export function ageOn(birth: string, date: string): number {
  const years = Number(date.slice(0, 4)) - Number(birth.slice(0, 4));
  return date.slice(5) < birth.slice(5) ? years - 1 : years;
}

/** Segunda-feira (yyyy-MM-dd) da semana de uma data local. */
export function weekStart(date: string): string {
  return new Date((weekIndex(date) * 7 - 3) * 86400000).toISOString().slice(0, 10);
}

export interface GoalEntry {
  week_start: string;
  goal: number;
}
/**
 * Meta usada em uma semana: a definição mais recente feita até aquela semana.
 * Uma mudança posterior não altera semanas anteriores; sem definição vale o padrão (3).
 */
export function goalForWeek(entries: GoalEntry[], date: string): number {
  const week = weekStart(date);
  let best: GoalEntry | undefined;
  for (const e of entries) {
    if (e.week_start <= week && (!best || e.week_start > best.week_start)) best = e;
  }
  return best?.goal ?? DEFAULT_WEEKLY_GOAL;
}

export interface WeeklyGoalProgress {
  done: number;
  goal: number;
  remaining: number;
  percent: number;
  reached: boolean;
}
/** Progresso da meta na semana (segunda a domingo) de `today`. Cada treino conta uma vez. */
export function weeklyGoalProgress(workouts: { id: string; workout_date: string }[], goal: number, today: string): WeeklyGoalProgress {
  const week = weekIndex(today);
  const ids = new Set<string>();
  for (const w of workouts) if (weekIndex(w.workout_date) === week) ids.add(w.id);
  const done = ids.size;
  return {
    done,
    goal,
    remaining: Math.max(0, goal - done),
    percent: goal > 0 ? Math.min(100, Math.round((done / goal) * 100)) : 0,
    reached: done >= goal,
  };
}

// ---------- Compromissos ----------

/** Dias entre duas datas locais (0 = hoje, negativo = já passou). */
export function daysUntil(date: string, today: string): number {
  const n = (s: string) => {
    const [y, m, d] = s.split("-").map(Number);
    return Math.round(Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1) / 86400000);
  };
  return n(date) - n(today);
}

/** Próximos (hoje em diante, o mais próximo primeiro) e realizados (data já passou, o mais recente primeiro). */
export function splitCommitments<T extends { event_date: string }>(list: T[], today: string): { upcoming: T[]; past: T[] } {
  const upcoming = list.filter((c) => c.event_date >= today).sort((a, b) => a.event_date.localeCompare(b.event_date));
  const past = list.filter((c) => c.event_date < today).sort((a, b) => b.event_date.localeCompare(a.event_date));
  return { upcoming, past };
}

// ---------- Datas das rotinas (suplementação e alimentação) ----------

function dayNum(date: string): number {
  const [y, m, d] = date.split("-").map(Number);
  return Math.round(Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1) / 86400000);
}
export function addDays(date: string, n: number): string {
  return new Date((dayNum(date) + n) * 86400000).toISOString().slice(0, 10);
}
/** Dia da semana de uma data local: 0 = segunda ... 6 = domingo. */
export function weekdayOf(date: string): number {
  return (((dayNum(date) + 3) % 7) + 7) % 7;
}
/** Primeiro e último dia de um mês "yyyy-MM". */
export function monthRange(ym: string): { from: string; to: string } {
  const [y, m] = ym.split("-").map(Number);
  const last = new Date(Date.UTC(y ?? 1970, m ?? 1, 0)).getUTCDate();
  return { from: `${ym}-01`, to: `${ym}-${String(last).padStart(2, "0")}` };
}
export function shiftMonth(ym: string, n: number): string {
  const [y, m] = ym.split("-").map(Number);
  return new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1 + n, 1)).toISOString().slice(0, 7);
}
/** Diferença em pontos percentuais; sem comparação quando um dos lados não tem dados. */
export function pointsDiff(cur: number | null, prev: number | null): number | null {
  return cur === null || prev === null ? null : Math.round((cur - prev) * 10) / 10;
}

/** Cor de um dia no calendário: verde, amarelo, vermelho, cinza (nada programado/registrado) ou sem marca. */
export type Tone = "good" | "warn" | "bad" | "none" | "plain";

// ---------- Suplementação ----------

export interface SupplementInfo {
  id: string;
  start_date: string;
  end_date: string | null;
  deleted_on: string | null;
}
export interface ScheduleVersion {
  supplement_id: string;
  valid_from: string;
  weekdays: number[];
  active: boolean;
}
export interface DoseLog {
  supplement_id: string;
  log_date: string;
  status: "taken" | "missed";
  confirmed_at: string;
}

/** Programação mais recente cadastrada (a que vale daqui para frente). */
export function latestSchedule(versions: ScheduleVersion[], supplementId: string): ScheduleVersion | undefined {
  let best: ScheduleVersion | undefined;
  for (const v of versions) if (v.supplement_id === supplementId && (!best || v.valid_from > best.valid_from)) best = v;
  return best;
}
/** Programação que valia em um dia: a mais recente definida até ele. Mudanças posteriores não alteram dias anteriores. */
export function scheduleFor(versions: ScheduleVersion[], supplementId: string, date: string): ScheduleVersion | undefined {
  let best: ScheduleVersion | undefined;
  let earliest: ScheduleVersion | undefined;
  for (const v of versions) {
    if (v.supplement_id !== supplementId) continue;
    if (!earliest || v.valid_from < earliest.valid_from) earliest = v;
    if (v.valid_from <= date && (!best || v.valid_from > best.valid_from)) best = v;
  }
  return best ?? earliest;
}
/** O suplemento gera uma dose nesse dia? Pausados, encerrados e excluídos não geram novas doses. */
export function isScheduled(s: SupplementInfo, versions: ScheduleVersion[], date: string): boolean {
  if (date < s.start_date) return false;
  if (s.end_date && date > s.end_date) return false;
  if (s.deleted_on && date >= s.deleted_on) return false;
  const v = scheduleFor(versions, s.id, date);
  return !!v && v.active && v.weekdays.includes(weekdayOf(date));
}

export const doseKey = (supplementId: string, date: string) => `${supplementId}|${date}`;
/** Um registro por suplemento e dia: um segundo clique nunca conta de novo. */
export function indexDoses(logs: DoseLog[]): Map<string, DoseLog> {
  const m = new Map<string, DoseLog>();
  for (const l of logs) m.set(doseKey(l.supplement_id, l.log_date), l);
  return m;
}

export interface Dose<S> {
  supplement: S;
  status: "taken" | "missed" | "pending";
  /** false quando o dia passou sem nenhum registro (conta como não tomada). */
  recorded: boolean;
  confirmedAt: string | null;
}
/** Doses de um dia: as programadas e as que têm registro. Sem registro: pendente hoje, não tomada em dias passados. */
export function dosesForDay<S extends SupplementInfo>(
  supplements: S[],
  versions: ScheduleVersion[],
  index: Map<string, DoseLog>,
  date: string,
  today: string,
): Dose<S>[] {
  const out: Dose<S>[] = [];
  for (const s of supplements) {
    const log = index.get(doseKey(s.id, date));
    if (log) out.push({ supplement: s, status: log.status, recorded: true, confirmedAt: log.confirmed_at });
    else if (isScheduled(s, versions, date))
      out.push({ supplement: s, status: date < today ? "missed" : "pending", recorded: false, confirmedAt: null });
  }
  return out;
}

export function summarizeDoses(doses: { status: "taken" | "missed" | "pending" }[]) {
  let taken = 0;
  let missed = 0;
  let pending = 0;
  for (const d of doses) {
    if (d.status === "taken") taken++;
    else if (d.status === "missed") missed++;
    else pending++;
  }
  return { total: doses.length, taken, missed, pending };
}

/** Verde: todos tomados. Amarelo: parte. Vermelho: nenhum. Cinza: nada programado. Considera todos os suplementos do dia. */
export function supplementDayTone(doses: { status: "taken" | "missed" | "pending" }[], date: string, today: string): Tone {
  if (doses.length === 0) return "none";
  if (date > today) return "plain";
  const s = summarizeDoses(doses);
  if (s.taken === s.total) return "good";
  if (s.taken > 0) return "warn";
  if (s.pending === s.total) return "plain";
  return "bad";
}

export interface Adherence {
  scheduled: number;
  taken: number;
  missed: number;
  percent: number | null;
}
/** Adesão = doses tomadas ÷ doses programadas × 100. Datas futuras e doses ainda pendentes de hoje não entram. */
export function adherence(
  supplements: SupplementInfo[],
  versions: ScheduleVersion[],
  index: Map<string, DoseLog>,
  from: string,
  to: string,
  today: string,
): Adherence {
  let scheduled = 0;
  let taken = 0;
  const end = to < today ? to : today;
  for (let d = from; d <= end; d = addDays(d, 1)) {
    for (const dose of dosesForDay(supplements, versions, index, d, today)) {
      if (dose.status === "pending") continue;
      scheduled++;
      if (dose.status === "taken") taken++;
    }
  }
  return { scheduled, taken, missed: scheduled - taken, percent: scheduled ? Math.round((taken / scheduled) * 1000) / 10 : null };
}

// ---------- Alimentação ----------

export const MEALS = ["breakfast", "lunch", "snack", "dinner"] as const;
export type MealKey = (typeof MEALS)[number];
export type MealStatus = "correct" | "free" | "off";
export const MEAL_LABELS: Record<MealKey, string> = {
  breakfast: "Café da manhã",
  lunch: "Almoço",
  snack: "Café da tarde",
  dinner: "Jantar",
};
export const MEAL_STATUS_LABELS: Record<MealStatus, string> = {
  correct: "Correta",
  free: "Refeição livre",
  off: "Fora do planejado",
};
export const MEAL_STATUSES: MealStatus[] = ["correct", "free", "off"];
export const MEAL_STATUS_SHORT: Record<MealStatus, string> = {
  correct: "Correta",
  free: "Livre",
  off: "Fora do plano",
};
export const MEAL_STATUS_TONE: Record<MealStatus, Tone> = { correct: "good", free: "warn", off: "bad" };
export interface MealLog {
  log_date: string;
  meal: MealKey;
  status: MealStatus | null;
  note: string | null;
}

/** Verde: só corretas. Amarelo: alguma livre e nenhuma fora. Vermelho: alguma fora. Cinza: nada registrado. Pendentes não contam. */
export function mealDayTone(logs: { status: MealStatus | null }[]): Tone {
  const reg = logs.filter((l) => l.status !== null);
  if (reg.length === 0) return "none";
  if (reg.some((l) => l.status === "off")) return "bad";
  if (reg.some((l) => l.status === "free")) return "warn";
  return "good";
}

export interface MealCounts {
  correct: number;
  free: number;
  off: number;
}
export interface MealStats extends MealCounts {
  registered: number;
  /** Consistência: corretas + livres (a refeição livre conta como acerto) ÷ registradas. Pendentes ficam de fora. */
  percent: number | null;
  byMeal: Record<MealKey, MealCounts>;
}
export function mealStats(logs: MealLog[], from: string, to: string): MealStats {
  const zero = (): MealCounts => ({ correct: 0, free: 0, off: 0 });
  const byMeal: Record<MealKey, MealCounts> = { breakfast: zero(), lunch: zero(), snack: zero(), dinner: zero() };
  const t = zero();
  for (const l of logs) {
    if (!l.status || l.log_date < from || l.log_date > to) continue;
    t[l.status]++;
    byMeal[l.meal][l.status]++;
  }
  const registered = t.correct + t.free + t.off;
  return { ...t, registered, percent: registered ? Math.round(((t.correct + t.free) / registered) * 1000) / 10 : null, byMeal };
}

export interface MealGoals {
  week_start: string;
  breakfast: number;
  lunch: number;
  snack: number;
  dinner: number;
}
/** Metas usadas em uma semana: a definição mais recente feita até ela. Mudar depois não altera semanas anteriores. */
export function mealGoalsForWeek(entries: MealGoals[], date: string): MealGoals | null {
  const week = weekStart(date);
  let best: MealGoals | null = null;
  for (const e of entries) if (e.week_start <= week && (!best || e.week_start > best.week_start)) best = e;
  return best;
}

export interface MealGoalProgress {
  goal: number;
  done: number;
  percent: number;
  reached: boolean;
}
/** Dias da semana em que cada refeição foi correta, frente à meta. A refeição livre não cumpre a meta (mas também não é erro). */
export function mealGoalProgress(logs: MealLog[], goals: Record<MealKey, number>, date: string): Record<MealKey, MealGoalProgress> {
  const from = weekStart(date);
  const to = addDays(from, 6);
  const days: Record<MealKey, Set<string>> = { breakfast: new Set(), lunch: new Set(), snack: new Set(), dinner: new Set() };
  for (const l of logs) {
    if (l.log_date < from || l.log_date > to) continue;
    if (l.status === "correct") days[l.meal].add(l.log_date);
  }
  const one = (m: MealKey): MealGoalProgress => {
    const goal = goals[m];
    const done = days[m].size;
    return { goal, done, percent: goal > 0 ? Math.min(100, Math.round((done / goal) * 100)) : 100, reached: done >= goal };
  };
  return { breakfast: one("breakfast"), lunch: one("lunch"), snack: one("snack"), dinner: one("dinner") };
}

/** Quantas metas de refeição foram cumpridas nas semanas que começam dentro do período (até a semana atual). */
export function goalsFulfilment(logs: MealLog[], entries: MealGoals[], from: string, to: string, today: string): { met: number; total: number } {
  let met = 0;
  let total = 0;
  let w = weekStart(from);
  if (w < from) w = addDays(w, 7);
  for (; w <= to && w <= today; w = addDays(w, 7)) {
    const g = mealGoalsForWeek(entries, w);
    if (!g) continue;
    const p = mealGoalProgress(logs, g, w);
    for (const m of MEALS) {
      total++;
      if (p[m].reached) met++;
    }
  }
  return { met, total };
}
