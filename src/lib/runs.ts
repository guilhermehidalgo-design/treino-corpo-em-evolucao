// Corrida: contas puras (pace, metas de km, recordes, comparação mês a mês).
// Coberto por src/test/runs.test.ts.

import { addDays, weekIndex, weekStart } from "./calc";

export interface Run {
  id: string;
  date: string; // yyyy-MM-dd local
  performed_at: string;
  title: string;
  distance_km: number;
  duration_s: number;
}

/** Meta semanal de km válida a partir de week_start (segunda-feira); semanas anteriores mantêm a meta que tinham. km 0 = sem meta. */
export interface RunGoal {
  week_start: string;
  km: number;
}

export const RUN_DISTANCES = [
  { id: "1k", label: "1 km", km: 1 },
  { id: "3k", label: "3 km", km: 3 },
  { id: "5k", label: "5 km", km: 5 },
  { id: "10k", label: "10 km", km: 10 },
  { id: "21k", label: "21 km", sub: "Meia maratona", km: 21.0975 },
  { id: "42k", label: "42 km", sub: "Maratona", km: 42.195 },
] as const;
export type RunDistance = (typeof RUN_DISTANCES)[number]["id"];

/** Recorde pessoal informado pela pessoa (tempo em segundos e dia). */
export interface RunRecord {
  seconds: number;
  date: string | null;
  /** Dia em que a pessoa informou o recorde (vale como data quando ela não sabe o dia da prova). */
  set_on?: string;
}
export type RunRecords = Partial<Record<RunDistance, RunRecord>>;

// ---------- Formatos ----------

/** Segundos por km. */
export function paceOf(seconds: number, km: number): number | null {
  return km > 0 && seconds > 0 ? seconds / km : null;
}
/** 26:07 ou 1:05:30. */
export function fmtDuration(seconds: number): string {
  const s = Math.round(seconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  const mm = h > 0 ? String(m).padStart(2, "0") : String(m);
  return `${h > 0 ? `${h}:` : ""}${mm}:${String(r).padStart(2, "0")}`;
}
/** 5:12 (minutos:segundos por km). */
export function fmtPace(secPerKm: number | null): string {
  if (secPerKm === null || !Number.isFinite(secPerKm)) return "—";
  const s = Math.round(secPerKm);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
/** Tempo total em formato curto para resumos: "3h 12min" ou "42min". */
export function fmtHours(seconds: number): string {
  const m = Math.round(seconds / 60);
  const h = Math.floor(m / 60);
  return h > 0 ? `${h}h ${String(m % 60).padStart(2, "0")}min` : `${m}min`;
}
export function toSeconds(h: string, m: string, s: string): number {
  const n = (v: string) => (v.trim() ? Number(v) : 0);
  return n(h) * 3600 + n(m) * 60 + n(s);
}

/** Título automático, como nos apps de corrida: pela hora em que a pessoa correu. */
export function defaultRunTitle(hour: number): string {
  if (hour < 5) return "Corrida noturna";
  if (hour < 12) return "Corrida matinal";
  if (hour < 18) return "Corrida vespertina";
  return "Corrida noturna";
}

// ---------- Totais ----------

export interface RunTotals {
  runs: number;
  km: number;
  seconds: number;
  pace: number | null;
}
export function totals(runs: Run[]): RunTotals {
  let km = 0;
  let seconds = 0;
  for (const r of runs) {
    km += r.distance_km;
    seconds += r.duration_s;
  }
  return { runs: runs.length, km, seconds, pace: paceOf(seconds, km) };
}
export function runsBetween(runs: Run[], from: string, to: string): Run[] {
  return runs.filter((r) => r.date >= from && r.date <= to);
}
/** Mesmo trecho do mês anterior (até o mesmo dia), para comparar de forma justa com o mês em andamento. */
export function monthToDate(
  runs: Run[],
  ym: string,
  today: string,
): { cur: RunTotals; prev: RunTotals } {
  const [y, m] = ym.split("-").map(Number);
  const prevYm = new Date(Date.UTC(y ?? 1970, (m ?? 1) - 2, 1)).toISOString().slice(0, 7);
  const inMonth = today.slice(0, 7) === ym;
  const lastDay = (x: string) =>
    new Date(Date.UTC(Number(x.slice(0, 4)), Number(x.slice(5, 7)), 0)).getUTCDate();
  const day = inMonth ? Number(today.slice(8)) : lastDay(ym);
  const prevDay = inMonth ? Math.min(day, lastDay(prevYm)) : lastDay(prevYm);
  return {
    cur: totals(runsBetween(runs, `${ym}-01`, `${ym}-${String(day).padStart(2, "0")}`)),
    prev: totals(
      runsBetween(runs, `${prevYm}-01`, `${prevYm}-${String(prevDay).padStart(2, "0")}`),
    ),
  };
}

// ---------- Meta semanal de km ----------

export function runGoalForWeek(goals: RunGoal[], date: string): number | null {
  const week = weekStart(date);
  let best: RunGoal | undefined;
  for (const g of goals)
    if (g.week_start <= week && (!best || g.week_start > best.week_start)) best = g;
  return best?.km || null;
}
export interface WeekKm {
  monday: string;
  km: number;
  runs: number;
  seconds: number;
  goal: number | null;
  percent: number;
  reached: boolean;
}
export function weekKm(runs: Run[], goals: RunGoal[], date: string): WeekKm {
  const monday = weekStart(date);
  const t = totals(runsBetween(runs, monday, addDays(monday, 6)));
  const goal = runGoalForWeek(goals, date);
  return {
    monday,
    km: t.km,
    runs: t.runs,
    seconds: t.seconds,
    goal,
    percent: goal ? Math.min(100, (t.km / goal) * 100) : 0,
    reached: !!goal && t.km >= goal,
  };
}
/** Km de cada uma das últimas `n` semanas (a atual por último). */
export function lastWeeks(runs: Run[], n: number, today: string): { monday: string; km: number }[] {
  const cur = weekIndex(today);
  const byWeek = new Map<number, number>();
  for (const r of runs) {
    const w = weekIndex(r.date);
    if (w > cur - n && w <= cur) byWeek.set(w, (byWeek.get(w) ?? 0) + r.distance_km);
  }
  const out: { monday: string; km: number }[] = [];
  for (let w = cur - n + 1; w <= cur; w++)
    out.push({
      monday: new Date((w * 7 - 3) * 86400000).toISOString().slice(0, 10),
      km: byWeek.get(w) ?? 0,
    });
  return out;
}

// ---------- Recordes por distância ----------

/** Uma corrida vale como esforço da distância quando fica entre 0,5% abaixo e 2% acima dela (ex.: 5,00 a 5,10 km para 5 km). */
export function matchesDistance(km: number, target: number): boolean {
  return km >= target * 0.995 && km <= target * 1.02;
}
export interface BestEffort {
  seconds: number;
  date: string | null;
  source: "manual" | "run";
  runId?: string;
  title?: string;
}
/** Melhor tempo de cada distância: o recorde informado ou a corrida registrada mais rápida, o que for menor. */
export function bestEfforts(
  runs: Run[],
  records: RunRecords,
): Record<RunDistance, BestEffort | null> {
  const out = {} as Record<RunDistance, BestEffort | null>;
  for (const d of RUN_DISTANCES) {
    let best: BestEffort | null = null;
    const manual = records[d.id];
    if (manual && manual.seconds > 0)
      best = { seconds: manual.seconds, date: manual.date, source: "manual" };
    for (const r of runs) {
      if (!matchesDistance(r.distance_km, d.km)) continue;
      if (!best || r.duration_s < best.seconds)
        best = { seconds: r.duration_s, date: r.date, source: "run", runId: r.id, title: r.title };
    }
    out[d.id] = best;
  }
  return out;
}
/** Distância em que esta corrida é o melhor tempo (ex.: "5 km"). */
export function recordOf(runs: Run[], records: RunRecords, id: string): string | undefined {
  const best = bestEfforts(runs, records);
  return RUN_DISTANCES.find((d) => best[d.id]?.runId === id)?.label;
}
