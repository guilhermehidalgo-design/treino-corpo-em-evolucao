// Resumo da semana contra a anterior. Função pura, coberta por src/test/week.test.ts.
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

export function weekSummary(
  data: {
    workouts: { workout_date: string }[];
    runs: Run[];
    meals: MealLog[];
    /** Da mais recente para a mais antiga. */
    weights: { entry_date: string; weight_kg: number }[];
  },
  date: string,
  today: string,
): WeekSummary {
  const monday = weekStart(date);
  const sunday = addDays(monday, 6);
  const current = today >= monday && today <= sunday;
  const prevFrom = addDays(monday, -7);
  const prevTo = current ? addDays(today, -7) : addDays(monday, -1);
  const count = (from: string, to: string) =>
    data.workouts.filter((w) => w.workout_date >= from && w.workout_date <= to).length;
  const week = totals(runsBetween(data.runs, monday, sunday));
  return {
    monday,
    sunday,
    current,
    workouts: { cur: count(monday, sunday), prev: count(prevFrom, prevTo) },
    runs: week.runs,
    km: { cur: week.km, prev: totals(runsBetween(data.runs, prevFrom, prevTo)).km },
    meals: {
      cur: mealStats(data.meals, monday, sunday).correct,
      prev: mealStats(data.meals, prevFrom, prevTo).correct,
    },
    weight: {
      cur:
        data.weights.find((w) => w.entry_date >= monday && w.entry_date <= sunday)?.weight_kg ??
        null,
      prev: data.weights.find((w) => w.entry_date < monday)?.weight_kg ?? null,
    },
  };
}
