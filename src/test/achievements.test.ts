import { describe, expect, it } from "vitest";
import { computeAchievements, levelFor, type AchievementInput } from "@/lib/achievements";
import { ageOn } from "@/lib/calc";
import type { Workout } from "@/lib/data";
import type { Run } from "@/lib/runs";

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
    expect(a.medals).toHaveLength(173);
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

describe("conquistas de corrida", () => {
  let r = 0;
  const run = (date: string, km: number, seconds: number, hour = 7): Run => ({
    id: `r${++r}`,
    date,
    performed_at: new Date(`${date}T${String(hour).padStart(2, "0")}:00:00`).toISOString(),
    title: "Corrida",
    distance_km: km,
    duration_s: seconds,
  });

  it("primeira corrida, distância e XP por km", () => {
    const a = computeAchievements(base({ runs: [run("2026-12-15", 10.02, 3100)] }));
    expect(medal(a, 201).unlocked).toBe(true);
    expect(medal(a, 204).unlocked).toBe(true); // 5K
    expect(medal(a, 205).unlocked).toBe(true); // 10K
    expect(medal(a, 206).unlocked).toBe(false);
    expect(medal(a, 206).progress.label).toBe("Maior corrida: 10 / 21,098 km");
    expect(medal(a, 205).def.icon).toBe("num:10K");
    // 90 (corrida) + 30 (recorde dos 10 km) + medalhas 30 + 40 + 70 + 30 (primeiro recorde) + 70 (pace < 6)
    // + 3K (20) + Sub-1h nos 10K (80)
    expect(a.xp).toBe(90 + 30 + 30 + 40 + 70 + 30 + 70 + 20 + 80);
    expect(a.runCount).toBe(1);
  });

  it("recordes: informado + corridas mais rápidas", () => {
    const a = computeAchievements(
      base({
        runs: [
          run("2026-12-02", 5, 1560),
          run("2026-12-09", 5.03, 1490),
          run("2026-12-16", 5, 1470),
        ],
        runRecords: { "5k": { seconds: 1600, date: "2026-11-01" } },
      }),
    );
    // 1600 (informado) → 1560 → 1490 → 1470: 3 melhoras.
    expect(a.runPRs.filter((p) => p.distance === "5k")).toHaveLength(4);
    expect(medal(a, 203).progress.date).toBe("2026-11-01");
    expect(medal(a, 222).progress.date).toBe("2026-12-02");
    expect(medal(a, 223).progress.date).toBe("2026-12-16"); // 3 recordes nos 5 km
    expect(medal(a, 227).progress.date).toBe("2026-12-09"); // sub-25
    expect(medal(a, 225).unlocked).toBe(true); // pace < 6
    expect(medal(a, 226).progress.date).toBe("2026-12-09"); // pace < 5 (4:56)
    expect(medal(a, 228).unlocked).toBe(false); // sem 10 km
  });

  it("meta semanal de km e atleta híbrido", () => {
    const a = computeAchievements(
      base({
        runs: [run("2026-12-14", 8, 2700), run("2026-12-16", 7, 2400)],
        runGoals: [{ week_start: "2026-12-14", km: 15 }],
        workouts: [workout("2026-12-14"), workout("2026-12-15"), workout("2026-12-17")],
      }),
    );
    expect(medal(a, 202).unlocked).toBe(true);
    expect(medal(a, 216).progress.date).toBe("2026-12-16");
    expect(medal(a, 231).progress.date).toBe("2026-12-14"); // dia duplo
    expect(medal(a, 232).progress.date).toBe("2026-12-17"); // meta de treinos (3) no dia 17
    expect(
      a.journey.some((e) => e.kind === "corrida" && e.title === "Meta semanal de km atingida"),
    ).toBe(true);
  });

  it("dias seguidos, mês recorde e secretas", () => {
    const a = computeAchievements(
      base({
        runs: [
          run("2026-11-03", 5, 1800),
          run("2026-12-12", 3, 1000, 5),
          run("2026-12-13", 3, 1000, 23),
          run("2026-12-14", 3, 1000),
        ],
        birthDate: "1990-12-13",
      }),
    );
    expect(medal(a, 219).progress.date).toBe("2026-12-14");
    expect(medal(a, 221).progress.date).toBe("2026-12-13"); // 6 km > 5 km de novembro
    expect(medal(a, 233).unlocked).toBe(true); // antes das 6h
    expect(medal(a, 234).unlocked).toBe(true); // depois das 22h
    expect(medal(a, 237).unlocked).toBe(false); // 3 km no aniversário de 36 anos
    expect(medal(a, 224).progress.date).toBeNull(); // dezembro ainda não fechou
  });

  it("escadas de tempo: cada degrau abaixo do tempo desbloqueia", () => {
    const a = computeAchievements(
      base({
        runs: [run("2026-12-10", 5, 18 * 60 + 40), run("2026-12-12", 10, 39 * 60 + 30)],
        runRecords: {
          "21k": { seconds: 97 * 60, date: "2026-05-01" },
          "42k": { seconds: 3 * 3600 + 12 * 60, date: "2026-06-01" },
        },
      }),
    );
    const on = (id: number) => medal(a, id).unlocked;
    // 5K em 18:40: sub-30, 25, 20, 19 sim; sub-18 não.
    expect([239, 227, 240, 241, 242].map(on)).toEqual([true, true, true, true, false]);
    // 10K em 39:30: até sub-40 sim; sub-39 não.
    expect([246, 228, 247, 248, 249].map(on)).toEqual([true, true, true, true, false]);
    // Meia em 1h37: sub-2h, 1h45, 1h40 sim; 1h35 não.
    expect([229, 279, 293, 294].map(on)).toEqual([true, true, true, false]);
    // Maratona em 3h12: até sub-3h15; sub-3h10 não.
    expect([230, 280, 296, 297, 298, 300].map(on)).toEqual([true, true, true, true, false, false]);
    expect(medal(a, 298).def.condition).toBe("Fazer 42 km em menos de 3h10.");
    expect(medal(a, 240).def.condition).toBe("Fazer 5 km em menos de 20 minutos.");
    expect(medal(a, 282).unlocked).toBe(true); // recorde em 4 distâncias
  });

  it("semana, mês, constância e secretas novas", () => {
    const a = computeAchievements(
      base({
        runs: [
          run("2026-12-12", 8, 2800), // sábado
          run("2026-12-13", 16, 5600), // domingo: longão
          run("2026-12-14", 10, 3300, 12), // almoço
          run("2026-12-14", 5, 1600, 19), // dobradinha
          run("2026-12-16", 12, 4000),
        ],
        runGoals: [{ week_start: "2026-12-14", km: 13 }],
      }),
    );
    expect(medal(a, 257).progress.date).toBe("2026-12-13"); // longão de domingo
    expect(medal(a, 288).progress.date).toBe("2026-12-13"); // sábado + domingo
    expect(medal(a, 286).unlocked).toBe(true); // almoço
    expect(medal(a, 287).progress.date).toBe("2026-12-14"); // dobradinha
    expect(medal(a, 272).progress.date).toBe("2026-12-16"); // 27 km ≥ 2 × 13
    expect(medal(a, 255).unlocked).toBe(true); // 15K
    expect(medal(a, 260).progress.date).toBe("2026-12-16"); // 51 km somados
    expect(medal(a, 266).progress.date).toBe("2026-12-16"); // 3 corridas na semana
  });
});
