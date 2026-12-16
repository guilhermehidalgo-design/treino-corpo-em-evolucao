import { describe, expect, it } from "vitest";
import {
  daysUntil,
  epley,
  goalForWeek,
  isLoadRecord,
  isStagnant,
  repRangeRecords,
  sessionMetrics,
  splitCommitments,
  weeklyGoalProgress,
  weekStart,
  weekStreaks,
  type Session,
} from "@/lib/calc";

const s = (date: string, ...sets: [number, number][]): Session => ({
  workoutId: date,
  date,
  performedAt: date,
  sets: sets.map(([reps, weight]) => ({ reps, weight })),
});

describe("métricas do treino", () => {
  it("calcula maior carga, carga média, volume e repetições na maior carga", () => {
    const m = sessionMetrics([
      { reps: 12, weight: 20 },
      { reps: 10, weight: 25 },
      { reps: 8, weight: 30 },
    ]);
    expect(m?.maxLoad).toBe(30);
    expect(m?.avgLoad).toBe(25);
    expect(m?.volume).toBe(12 * 20 + 10 * 25 + 8 * 30);
    expect(m?.repsAtMax).toBe(8);
  });

  it("1RM estimada usa Epley e o maior valor entre as séries", () => {
    expect(epley(25, 10)).toBeCloseTo(25 * (1 + 10 / 30));
    expect(epley(40, 1)).toBe(40);
    const m = sessionMetrics([
      { reps: 10, weight: 25 },
      { reps: 6, weight: 30 },
    ]);
    expect(m?.e1rm).toBeCloseTo(36);
  });

  it("exercício sem séries não gera métricas", () => {
    expect(sessionMetrics([])).toBeNull();
  });
});

describe("recordes", () => {
  it("melhor carga por faixa de repetições, com — para faixas vazias", () => {
    const r = repRangeRecords([s("2026-01-01", [10, 25], [6, 30]), s("2026-01-08", [12, 27.5])]);
    expect(r.map((x) => x.weight)).toEqual([null, 30, 27.5, null]);
    expect(r[2]?.date).toBe("2026-01-08");
  });

  it("recorde de carga só quando supera todos os treinos anteriores", () => {
    const h = [s("1", [10, 20]), s("2", [10, 22.5]), s("3", [10, 22.5])];
    expect(isLoadRecord(h, 0)).toBe(false);
    expect(isLoadRecord(h, 1)).toBe(true);
    expect(isLoadRecord(h, 2)).toBe(false);
  });
});

describe("estagnação", () => {
  it("nunca marca exercícios com menos de 4 treinos", () => {
    expect(isStagnant([s("1", [10, 20]), s("2", [10, 20]), s("3", [10, 20])])).toBe(false);
  });
  it("marca após 4 treinos seguidos sem aumentar carga nem repetições", () => {
    const h = [s("1", [10, 20]), s("2", [10, 20]), s("3", [9, 20]), s("4", [10, 20]), s("5", [10, 20])];
    expect(isStagnant(h)).toBe(true);
  });
  it("o aviso some quando há progresso em repetições na maior carga", () => {
    const h = [s("1", [10, 20]), s("2", [10, 20]), s("3", [9, 20]), s("4", [10, 20]), s("5", [11, 20])];
    expect(isStagnant(h)).toBe(false);
  });
});

describe("sequência de semanas", () => {
  // 14/12/2026 é segunda-feira.
  it("semana em andamento sem treino não quebra a sequência", () => {
    const r = weekStreaks(["2026-11-30", "2026-12-13"], "2026-12-15");
    expect(r.current).toBe(2);
  });
  it("conta a semana atual e guarda a maior sequência", () => {
    const r = weekStreaks(["2026-10-05", "2026-10-12", "2026-10-19", "2026-12-07", "2026-12-14"], "2026-12-15");
    expect(r).toEqual({ current: 2, longest: 3 });
  });
  it("domingo e segunda ficam em semanas diferentes", () => {
    expect(weekStreaks(["2026-12-13"], "2026-12-28").current).toBe(0);
  });
});

describe("meta semanal", () => {
  // 14/12/2026 é segunda-feira; 20/12/2026 é domingo.
  const w = (id: string, workout_date: string) => ({ id, workout_date });

  it("a semana começa na segunda-feira", () => {
    expect(weekStart("2026-12-14")).toBe("2026-12-14");
    expect(weekStart("2026-12-20")).toBe("2026-12-14");
    expect(weekStart("2026-12-13")).toBe("2026-12-07");
  });
  it("sem meta configurada vale 3 treinos", () => {
    expect(goalForWeek([], "2026-12-16")).toBe(3);
  });
  it("alterar a meta não muda as semanas anteriores", () => {
    const entries = [
      { week_start: "2026-11-30", goal: 4 },
      { week_start: "2026-12-14", goal: 6 },
    ];
    expect(goalForWeek(entries, "2026-11-25")).toBe(3);
    expect(goalForWeek(entries, "2026-12-02")).toBe(4);
    expect(goalForWeek(entries, "2026-12-10")).toBe(4);
    expect(goalForWeek(entries, "2026-12-16")).toBe(6);
    expect(goalForWeek(entries, "2026-12-23")).toBe(6);
  });
  it("2 de 4 treinos: 50% e faltam 2", () => {
    const r = weeklyGoalProgress([w("a", "2026-12-14"), w("b", "2026-12-16")], 4, "2026-12-16");
    expect(r).toEqual({ done: 2, goal: 4, remaining: 2, percent: 50, reached: false });
  });
  it("reinicia na segunda-feira e não conta a mesma sessão duas vezes", () => {
    const list = [w("a", "2026-12-13"), w("b", "2026-12-14"), w("b", "2026-12-14"), w("c", "2026-12-14")];
    expect(weeklyGoalProgress(list, 4, "2026-12-15").done).toBe(2);
  });
  it("meta atingida ou superada fica concluída, sem treinos restantes", () => {
    const list = ["a", "b", "c", "d", "e"].map((id) => w(id, "2026-12-15"));
    const r = weeklyGoalProgress(list, 4, "2026-12-16");
    expect(r.reached).toBe(true);
    expect(r.remaining).toBe(0);
    expect(r.percent).toBe(100);
  });
});

describe("compromissos", () => {
  it("conta os dias que faltam e marca o dia do evento como 0", () => {
    expect(daysUntil("2027-01-17", "2026-12-16")).toBe(32);
    expect(daysUntil("2026-12-16", "2026-12-16")).toBe(0);
    expect(daysUntil("2026-12-15", "2026-12-16")).toBe(-1);
  });
  it("o próximo é o de data mais próxima; o de hoje ainda é próximo; os passados vão para realizados", () => {
    const list = [
      { id: "longe", event_date: "2027-03-01" },
      { id: "passou", event_date: "2026-12-15" },
      { id: "hoje", event_date: "2026-12-16" },
      { id: "perto", event_date: "2026-12-20" },
      { id: "antigo", event_date: "2026-06-01" },
    ];
    const r = splitCommitments(list, "2026-12-16");
    expect(r.upcoming.map((c) => c.id)).toEqual(["hoje", "perto", "longe"]);
    expect(r.past.map((c) => c.id)).toEqual(["passou", "antigo"]);
  });
});
