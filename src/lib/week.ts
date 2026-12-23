// Resumo da semana contra a anterior e do mês contra o anterior. Função pura, coberta por src/test/week.test.ts.
import { addDays, mealStats, weekStart, type MealLog } from "./calc";
import { runsBetween, totals, type Run } from "./runs";

export interface WeekSummary {
  monday: string;
  sunday: string;
  /** Semana em andamento: a anterior é cortada no mesmo dia, para a comparação ser justa. */
  current: boolean;
  workouts: { cur: number; prev: number };
  runs: number;
  km: { cur: number; prev: number };
  meals: { cur: number; prev: number };
  /** cur = última pesagem da semana; prev = última pesagem antes dela. */
  weight: { cur: number | null; prev: number | null };
}

type SummaryData = {
  workouts: { workout_date: string }[];
  runs: Run[];
  meals: MealLog[];
  /** Da mais recente para a mais antiga. */
  weights: { entry_date: string; weight_kg: number }[];
};

function summarize(data: SummaryData, from: string, to: string, prevFrom: string, prevTo: string) {
  const count = (a: string, b: string) =>
    data.workouts.filter((w) => w.workout_date >= a && w.workout_date <= b).length;
  const cur = totals(runsBetween(data.runs, from, to));
  return {
    workouts: { cur: count(from, to), prev: count(prevFrom, prevTo) },
    runs: cur.runs,
    km: { cur: cur.km, prev: totals(runsBetween(data.runs, prevFrom, prevTo)).km },
    meals: {
      cur: mealStats(data.meals, from, to).correct,
      prev: mealStats(data.meals, prevFrom, prevTo).correct,
    },
    weight: {
      cur: data.weights.find((w) => w.entry_date >= from && w.entry_date <= to)?.weight_kg ?? null,
      prev: data.weights.find((w) => w.entry_date < from)?.weight_kg ?? null,
    },
  };
}

export function weekSummary(data: SummaryData, date: string, today: string): WeekSummary {
  const monday = weekStart(date);
  const sunday = addDays(monday, 6);
  const current = today >= monday && today <= sunday;
  const prevFrom = addDays(monday, -7);
  const prevTo = current ? addDays(today, -7) : addDays(monday, -1);
  return { monday, sunday, current, ...summarize(data, monday, sunday, prevFrom, prevTo) };
}

const pad = (n: number) => String(n).padStart(2, "0");
const lastDay = (y: number, m: number) => new Date(y, m, 0).getDate();

/** Mês de `today` contra o mês anterior até o mesmo dia (ou o último dia dele, se for mais curto). */
export function monthSummary(
  data: SummaryData,
  today: string,
): Omit<WeekSummary, "monday" | "sunday" | "current"> {
  const [y, m, d] = today.split("-").map(Number) as [number, number, number];
  const from = `${y}-${pad(m)}-01`;
  const to = `${y}-${pad(m)}-${pad(lastDay(y, m))}`;
  const py = m === 1 ? y - 1 : y;
  const pm = m === 1 ? 12 : m - 1;
  const prevFrom = `${py}-${pad(pm)}-01`;
  const prevTo = `${py}-${pad(pm)}-${pad(Math.min(d, lastDay(py, pm)))}`;
  return summarize(data, from, to, prevFrom, prevTo);
}
