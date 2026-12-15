import {
  compareMetrics,
  isLoadRecord,
  sessionMetrics,
  type Comparison,
  type Session,
  type SessionMetrics,
} from "./calc";
import type { Exercise, Workout, WorkoutExercise } from "./data";

/** Chave que une o histórico de um exercício entre fichas: o exercício original, ou o nome se não houver. */
export function exKey(e: { exercise_id: string | null; exercise_name: string }): string {
  return e.exercise_id ?? `nome:${e.exercise_name.trim().toLowerCase()}`;
}

export interface ExerciseHistory {
  key: string;
  name: string;
  sessions: Session[]; // ordem cronológica, só treinos com ao menos uma série
}
export type HistoryMap = Map<string, ExerciseHistory>;

export function buildHistory(workouts: Workout[], exercises: Exercise[]): HistoryMap {
  const names = new Map(exercises.map((e) => [e.id, e.name]));
  const map: HistoryMap = new Map();
  for (let i = workouts.length - 1; i >= 0; i--) {
    const w = workouts[i];
    if (!w) continue;
    for (const e of w.exercises) {
      if (e.sets.length === 0) continue;
      const key = exKey(e);
      let h = map.get(key);
      if (!h) {
        h = { key, name: e.exercise_name, sessions: [] };
        map.set(key, h);
      }
      h.name = (e.exercise_id && names.get(e.exercise_id)) || e.exercise_name;
      const sets = e.sets.map((s) => ({ reps: s.reps, weight: s.weight_kg }));
      const last = h.sessions[h.sessions.length - 1];
      // O mesmo exercício duas vezes no mesmo treino conta como uma sessão só.
      if (last && last.workoutId === w.id) last.sets.push(...sets);
      else h.sessions.push({ workoutId: w.id, date: w.workout_date, performedAt: w.performed_at, sets });
    }
  }
  return map;
}

export function workoutTotals(w: Workout): { exercises: number; sets: number; volume: number } {
  let exercises = 0;
  let sets = 0;
  let volume = 0;
  for (const e of w.exercises) {
    if (e.sets.length > 0) exercises++;
    for (const s of e.sets) {
      sets++;
      volume += s.reps * s.weight_kg;
    }
  }
  return { exercises, sets, volume };
}

export function sumTotals(ws: Workout[]): { workouts: number; sets: number; volume: number } {
  let sets = 0;
  let volume = 0;
  for (const w of ws) {
    const t = workoutTotals(w);
    sets += t.sets;
    volume += t.volume;
  }
  return { workouts: ws.length, sets, volume };
}

export interface ExerciseInsight {
  key: string;
  metrics: SessionMetrics;
  diff: Comparison | null; // null = primeiro registro
  record: boolean;
}
export function exerciseInsight(history: HistoryMap, w: Workout, e: WorkoutExercise): ExerciseInsight | null {
  const key = exKey(e);
  const sessions = history.get(key)?.sessions ?? [];
  const i = sessions.findIndex((s) => s.workoutId === w.id);
  const cur = sessions[i];
  const metrics = cur ? sessionMetrics(cur.sets) : null;
  if (!metrics) return null;
  const prev = i > 0 ? sessions[i - 1] : undefined;
  const pm = prev ? sessionMetrics(prev.sets) : null;
  return { key, metrics, diff: pm ? compareMetrics(metrics, pm) : null, record: isLoadRecord(sessions, i) };
}

export function groupByDate(workouts: Workout[]): Map<string, Workout[]> {
  const m = new Map<string, Workout[]>();
  for (const w of workouts) {
    const l = m.get(w.workout_date);
    if (l) l.push(w);
    else m.set(w.workout_date, [w]);
  }
  return m;
}
