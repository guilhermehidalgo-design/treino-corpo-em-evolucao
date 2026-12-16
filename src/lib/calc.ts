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
