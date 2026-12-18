import { describe, expect, it } from "vitest";
import { computeAchievements, levelFor, type AchievementInput } from "@/lib/achievements";
import { ageOn } from "@/lib/calc";
import type { Workout } from "@/lib/data";

// 14/12/2026 é segunda-feira.
const TODAY = "2026-12-18";

let n = 0;
function workout(
  date: string,
  sets: [number, number][] = [[10, 20]],
  hour = 18,
  ex = "supino",
  template = "A",
): Workout {
  n++;
  return {
    id: `w${n}`,
    template_id: template,
    template_name: `Treino ${template}`,
    workout_date: date,
    performed_at: new Date(`${date}T${String(hour).padStart(2, "0")}:00:00`).toISOString(),
    exercises: [
      {
        id: `e${n}`,
        exercise_id: ex,
        exercise_name: ex,
        position: 0,
        sets: sets.map(([reps, weight_kg], i) => ({
          id: `s${n}-${i}`,
          reps,
          weight_kg,
          set_number: i + 1,
        })),
      },
    ],
  } as Workout;
}
const base = (over: Partial<AchievementInput> = {}): AchievementInput => ({
  workouts: [],
  weights: [],
  templates: [],
  goals: [],
  supplements: [],
  versions: [],
  doseLogs: [],
  meals: [],
  mealGoals: [],
  birthDate: null,
  today: TODAY,
  ...over,
});
const medal = (a: ReturnType<typeof computeAchievements>, id: number) =>
  a.medals.find((m) => m.def.id === id)!;

describe("conquistas", () => {
  it("sem registros: nada desbloqueado, nível 1", () => {
    const a = computeAchievements(base());
    expect(a.unlockedCount).toBe(0);
    expect(a.xp).toBe(0);
    expect(a.level.level).toBe(1);
    expect(a.medals).toHaveLength(73);
  });

  it("primeiro treino dá a medalha e o XP só uma vez", () => {
    const a = computeAchievements(base({ workouts: [workout("2026-12-15")] }));
    expect(medal(a, 1).unlocked).toBe(true);
    expect(medal(a, 1).progress.date).toBe("2026-12-15");
    // 50 do treino + 50 da medalha
    expect(a.xp).toBe(100);
  });

  it("treino sem séries não conta", () => {
    const w = workout("2026-12-15");
    w.exercises[0]!.sets = [];
    expect(computeAchievements(base({ workouts: [w] })).unlockedCount).toBe(0);
  });

  it("excluir um treino retira a medalha e o XP", () => {
    const ws = Array.from({ length: 10 }, (_, i) =>
      workout(`2026-11-${String(i + 1).padStart(2, "0")}`),
    );
    expect(medal(computeAchievements(base({ workouts: ws })), 29).unlocked).toBe(true);
    const less = computeAchievements(base({ workouts: ws.slice(1) }));
    expect(medal(less, 29).unlocked).toBe(false);
    expect(medal(less, 29).progress.label).toBe("9 / 10 treinos");
  });

  it("recordes seguem a regra da Progressão (maior carga que todas as anteriores)", () => {
    const a = computeAchievements(
      base({
        workouts: [
          workout("2026-12-01", [[10, 20]]),
          workout("2026-12-03", [[10, 22]]),
          workout("2026-12-05", [[10, 22]]),
          workout("2026-12-08", [[8, 25]]),
        ],
      }),
    );
    expect(a.records.map((r) => r.date)).toEqual(["2026-12-03", "2026-12-08"]);
    expect(medal(a, 5).progress.date).toBe("2026-12-03");
    expect(medal(a, 14).progress.label).toBe("2 / 3 recordes");
  });

  it("meta semanal seguida: a semana em andamento não quebra a sequência", () => {
    // Meta padrão 3. Semanas de 30/11 e 07/12 completas.
    const ws = [
      "2026-11-30",
      "2026-12-01",
      "2026-12-02",
      "2026-12-07",
      "2026-12-08",
      "2026-12-09",
    ].map((d) => workout(d));
    const a = computeAchievements(base({ workouts: ws }));
    expect(medal(a, 7).progress.date).toBe("2026-12-09");
    expect(medal(a, 8).progress.label).toBe("2 / 4 semanas seguidas");
  });

  it("madrugador conta treinos iniciados antes das 7h", () => {
    const ws = Array.from({ length: 10 }, (_, i) =>
      workout(`2026-10-${String(i + 1).padStart(2, "0")}`, [[10, 20]], 6),
    );
    expect(medal(computeAchievements(base({ workouts: ws })), 37).unlocked).toBe(true);
    expect(medal(computeAchievements(base({ workouts: ws })), 38).unlocked).toBe(false);
  });

  it("aniversário fica indisponível sem data de nascimento", () => {
    const ws = [workout("2026-03-10")];
    expect(
      medal(computeAchievements(base({ workouts: ws })), 48).progress.unavailable,
    ).toBeTruthy();
    expect(
      medal(computeAchievements(base({ workouts: ws, birthDate: "1995-03-10" })), 48).unlocked,
    ).toBe(true);
  });

  it("refeição livre não cumpre a meta alimentar", () => {
    const meals = [
      { log_date: "2026-12-14", meal: "lunch" as const, status: "free" as const, note: null },
      { log_date: "2026-12-15", meal: "lunch" as const, status: "correct" as const, note: null },
    ];
    const goals = [{ week_start: "2026-12-14", breakfast: 0, lunch: 2, snack: 0, dinner: 0 }];
    const a = computeAchievements(base({ meals, mealGoals: goals }));
    expect(medal(a, 54).unlocked).toBe(false);
    const b = computeAchievements(
      base({
        meals: [...meals, { log_date: "2026-12-16", meal: "lunch", status: "correct", note: null }],
        mealGoals: goals,
      }),
    );
    expect(medal(b, 54).progress.date).toBe("2026-12-16");
    expect(medal(b, 55).progress.date).toBe("2026-12-16");
  });

  it("jornada vem da mais recente para a mais antiga", () => {
    const a = computeAchievements(
      base({ workouts: [workout("2026-12-01"), workout("2026-12-10")] }),
    );
    const dates = a.journey.map((e) => e.date);
    expect([...dates].sort().reverse()).toEqual(dates);
  });
});

describe("idade", () => {
  it("conta o aniversário do ano", () => {
    expect(ageOn("1995-03-10", "2026-03-09")).toBe(30);
    expect(ageOn("1995-03-10", "2026-03-10")).toBe(31);
  });
});

describe("níveis", () => {
  it("faixas de XP", () => {
    expect(levelFor(0).level).toBe(1);
    expect(levelFor(299).level).toBe(1);
    expect(levelFor(300).name).toBe("Comprometido");
    expect(levelFor(550).percent).toBe(50);
    expect(levelFor(200000).level).toBe(20);
    expect(levelFor(250000).next).toBeNull();
  });
});
