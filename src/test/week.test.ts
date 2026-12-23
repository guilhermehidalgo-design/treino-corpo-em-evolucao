import { describe, expect, it } from "vitest";
import type { MealLog } from "@/lib/calc";
import type { Run } from "@/lib/runs";
import { monthSummary, weekSummary } from "@/lib/week";

const run = (date: string, distance_km: number): Run => ({
  id: date,
  date,
  performed_at: "",
  title: "",
  distance_km,
  duration_s: 1800,
});
const meal = (log_date: string, status: "correct" | "free"): MealLog => ({
  log_date,
  meal: "lunch",
  status,
  note: null,
});

// 14/12/2026 é segunda-feira.
const data = {
  workouts: ["2026-12-18", "2026-12-14", "2026-12-13", "2026-12-09", "2026-12-07"].map(
    (workout_date) => ({ workout_date }),
  ),
  runs: [run("2026-12-15", 5), run("2026-12-12", 10), run("2026-12-08", 4)],
  meals: [meal("2026-12-14", "correct"), meal("2026-12-15", "free"), meal("2026-12-07", "correct")],
  weights: [
    { entry_date: "2026-12-16", weight_kg: 74.5 },
    { entry_date: "2026-12-14", weight_kg: 75 },
    { entry_date: "2026-12-10", weight_kg: 75.5 },
  ],
};

describe("resumo da semana", () => {
  it("na semana em andamento compara com a anterior até o mesmo dia", () => {
    const s = weekSummary(data, "2026-12-18", "2026-12-18");
    expect(s).toMatchObject({ monday: "2026-12-14", sunday: "2026-12-20", current: true, runs: 1 });
    // 13/12 (domingo) e a corrida de 12/12 (sábado) ainda não entram na comparação.
    expect(s.workouts).toEqual({ cur: 2, prev: 2 });
    expect(s.km).toEqual({ cur: 5, prev: 4 });
    expect(s.meals).toEqual({ cur: 1, prev: 1 });
    expect(s.weight).toEqual({ cur: 74.5, prev: 75.5 });
  });
  it("semana passada usa a anterior inteira e não inventa peso", () => {
    const s = weekSummary(data, "2026-12-21", "2026-12-30");
    expect(s.current).toBe(false);
    expect(s.workouts).toEqual({ cur: 0, prev: 2 });
    expect(s.km.prev).toBe(5);
    expect(s.weight).toEqual({ cur: null, prev: 74.5 });
  });
  it("o mês compara com o anterior até o mesmo dia", () => {
    const s = monthSummary(data, "2026-12-18");
    expect(s.workouts).toEqual({ cur: 5, prev: 0 });
    expect(s.km).toEqual({ cur: 19, prev: 0 });
    expect(s.meals).toEqual({ cur: 2, prev: 0 });
    expect(s.weight).toEqual({ cur: 74.5, prev: null });
    const jan = monthSummary(data, "2027-01-10");
    expect(jan.workouts).toEqual({ cur: 0, prev: 2 });
    expect(jan.km.prev).toBe(4);
    expect(jan.weight).toEqual({ cur: null, prev: 74.5 });
  });
});
