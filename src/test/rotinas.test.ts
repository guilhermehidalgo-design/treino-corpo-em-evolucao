import { describe, expect, it } from "vitest";
import {
  adherence,
  dosesForDay,
  goalsFulfilment,
  indexDoses,
  isScheduled,
  mealDayTone,
  mealGoalProgress,
  mealGoalsForWeek,
  mealStats,
  pointsDiff,
  supplementDayTone,
  weekdayOf,
  type DoseLog,
  type MealLog,
  type ScheduleVersion,
} from "@/lib/calc";

const sup = (id: string, start = "2026-12-01", extra: { end_date?: string; deleted_on?: string } = {}) => ({
  id,
  start_date: start,
  end_date: extra.end_date ?? null,
  deleted_on: extra.deleted_on ?? null,
});
const ver = (supplement_id: string, valid_from: string, weekdays: number[], active = true): ScheduleVersion => ({
  supplement_id,
  valid_from,
  weekdays,
  active,
});
const log = (supplement_id: string, log_date: string, status: "taken" | "missed" = "taken"): DoseLog => ({
  supplement_id,
  log_date,
  status,
  confirmed_at: `${log_date}T08:00:00Z`,
});
const ALL = [0, 1, 2, 3, 4, 5, 6];
// 14/12/2026 é segunda-feira; 16/12/2026 é quarta-feira.
const TODAY = "2026-12-16";

describe("suplementação: programação", () => {
  it("a semana começa na segunda (0) e termina no domingo (6)", () => {
    expect(weekdayOf("2026-12-14")).toBe(0);
    expect(weekdayOf("2026-12-16")).toBe(2);
    expect(weekdayOf("2026-12-20")).toBe(6);
  });
  it("cada suplemento segue os próprios dias da semana", () => {
    const multi = sup("multi");
    const v = [ver("multi", "2026-12-01", [0, 2, 4])];
    expect(isScheduled(multi, v, "2026-12-14")).toBe(true);
    expect(isScheduled(multi, v, "2026-12-15")).toBe(false);
    expect(isScheduled(multi, v, "2026-12-16")).toBe(true);
  });
  it("mudar a programação não altera os dias anteriores", () => {
    const s = sup("c");
    const v = [ver("c", "2026-12-01", ALL), ver("c", "2026-12-16", [0])];
    expect(isScheduled(s, v, "2026-12-15")).toBe(true);
    expect(isScheduled(s, v, "2026-12-16")).toBe(false);
    expect(isScheduled(s, v, "2026-12-21")).toBe(true);
  });
  it("suplemento pausado não gera novas doses, mas mantém as anteriores", () => {
    const s = sup("c");
    const v = [ver("c", "2026-12-01", ALL), ver("c", "2026-12-16", ALL, false)];
    expect(isScheduled(s, v, "2026-12-15")).toBe(true);
    expect(isScheduled(s, v, "2026-12-16")).toBe(false);
  });
  it("respeita início, término e exclusão, e mantém o registro de um suplemento excluído", () => {
    const v = [ver("c", "2026-12-01", ALL)];
    expect(isScheduled(sup("c", "2026-12-10"), v, "2026-12-09")).toBe(false);
    expect(isScheduled(sup("c", "2026-12-01", { end_date: "2026-12-10" }), v, "2026-12-11")).toBe(false);
    const deleted = sup("c", "2026-12-01", { deleted_on: "2026-12-16" });
    expect(isScheduled(deleted, v, "2026-12-16")).toBe(false);
    const doses = dosesForDay([deleted], v, indexDoses([log("c", "2026-12-15")]), "2026-12-15", TODAY);
    expect(doses.map((d) => d.status)).toEqual(["taken"]);
  });
});

describe("suplementação: calendário", () => {
  const sups = [sup("a"), sup("b"), sup("c")];
  const v = [ver("a", "2026-12-01", ALL), ver("b", "2026-12-01", ALL), ver("c", "2026-12-01", ALL)];
  const tone = (logs: DoseLog[], date: string) => supplementDayTone(dosesForDay(sups, v, indexDoses(logs), date, TODAY), date, TODAY);
  it("verde quando tomou os 3, amarelo com 2, vermelho com nenhum", () => {
    expect(tone([log("a", "2026-12-14"), log("b", "2026-12-14"), log("c", "2026-12-14")], "2026-12-14")).toBe("good");
    expect(tone([log("a", "2026-12-14"), log("b", "2026-12-14")], "2026-12-14")).toBe("warn");
    expect(tone([], "2026-12-14")).toBe("bad");
  });
  it("cinza quando nada estava programado, diferente de dia sem tomar", () => {
    expect(supplementDayTone(dosesForDay([sup("x")], [ver("x", "2026-12-01", [0])], new Map(), "2026-12-15", TODAY), "2026-12-15", TODAY)).toBe("none");
  });
  it("hoje sem registros e dias futuros não ficam vermelhos", () => {
    expect(tone([], TODAY)).toBe("plain");
    expect(tone([], "2026-12-20")).toBe("plain");
  });
});

describe("suplementação: adesão", () => {
  it("adesão = tomadas ÷ programadas × 100 (17 de 20 = 85%)", () => {
    const sups = [sup("a", "2026-11-01"), sup("b", "2026-11-01")];
    const v = [ver("a", "2026-11-01", ALL), ver("b", "2026-11-01", ALL)];
    const logs: DoseLog[] = [];
    for (let d = 1; d <= 10; d++) {
      const day = `2026-12-${String(d).padStart(2, "0")}`;
      logs.push(log("a", day));
      if (d <= 7) logs.push(log("b", day));
    }
    const r = adherence(sups, v, indexDoses(logs), "2026-12-01", "2026-12-10", TODAY);
    expect(r).toEqual({ scheduled: 20, taken: 17, missed: 3, percent: 85 });
  });
  it("não conta datas futuras nem as doses ainda pendentes de hoje, nem dias sem programação", () => {
    const sups = [sup("a", "2026-12-14")];
    const v = [ver("a", "2026-12-14", [0, 2, 4])];
    const r = adherence(sups, v, indexDoses([log("a", "2026-12-14")]), "2026-12-14", "2026-12-20", TODAY);
    expect(r).toEqual({ scheduled: 1, taken: 1, missed: 0, percent: 100 });
    expect(adherence(sups, v, new Map(), "2026-12-15", "2026-12-15", TODAY).percent).toBeNull();
  });
  it("compara em pontos percentuais", () => {
    expect(pointsDiff(85, 75)).toBe(10);
    expect(pointsDiff(86.7, 81.7)).toBe(5);
    expect(pointsDiff(85, null)).toBeNull();
  });
});

const meal = (log_date: string, m: MealLog["meal"], status: MealLog["status"]): MealLog => ({ log_date, meal: m, status, note: null });

describe("alimentação", () => {
  it("cor do dia: verde só corretas, amarelo com livre, vermelho com fora, cinza sem registro", () => {
    expect(mealDayTone([{ status: "correct" }, { status: "correct" }])).toBe("good");
    expect(mealDayTone([{ status: "correct" }, { status: "free" }])).toBe("warn");
    expect(mealDayTone([{ status: "free" }, { status: "off" }])).toBe("bad");
    expect(mealDayTone([{ status: null }])).toBe("none");
    expect(mealDayTone([])).toBe("none");
  });
  it("consistência: refeição livre conta como acerto, pendentes ficam de fora, livres e fora ficam separadas", () => {
    const logs = [
      meal("2026-12-14", "breakfast", "correct"),
      meal("2026-12-14", "lunch", "free"),
      meal("2026-12-14", "snack", "off"),
      meal("2026-12-14", "dinner", null),
      meal("2026-12-15", "breakfast", "correct"),
      meal("2026-12-01", "lunch", "off"),
    ];
    const r = mealStats(logs, "2026-12-14", "2026-12-20");
    expect(r.correct).toBe(2);
    expect(r.free).toBe(1);
    expect(r.off).toBe(1);
    expect(r.registered).toBe(4);
    expect(r.percent).toBe(75);
    expect(r.byMeal.breakfast.correct).toBe(2);
  });
  it("mudar as metas não altera as semanas anteriores", () => {
    const entries = [
      { week_start: "2026-12-07", breakfast: 7, lunch: 6, snack: 5, dinner: 6 },
      { week_start: "2026-12-14", breakfast: 5, lunch: 5, snack: 5, dinner: 5 },
    ];
    expect(mealGoalsForWeek(entries, "2026-12-12")?.lunch).toBe(6);
    expect(mealGoalsForWeek(entries, "2026-12-16")?.lunch).toBe(5);
    expect(mealGoalsForWeek(entries, "2026-12-01")).toBeNull();
  });
  it("progresso da meta conta os dias da semana com a refeição correta ou livre", () => {
    const logs = [
      meal("2026-12-14", "lunch", "correct"),
      meal("2026-12-15", "lunch", "free"),
      meal("2026-12-16", "lunch", "off"),
      meal("2026-12-13", "lunch", "correct"),
    ];
    const p = mealGoalProgress(logs, { breakfast: 7, lunch: 4, snack: 5, dinner: 6 }, "2026-12-16");
    expect(p.lunch).toEqual({ goal: 4, done: 2, percent: 50, reached: false });
    expect(p.breakfast.done).toBe(0);
  });
  it("conta as metas cumpridas na semana", () => {
    const logs = [meal("2026-12-14", "lunch", "correct"), meal("2026-12-15", "lunch", "correct")];
    const entries = [{ week_start: "2026-12-14", breakfast: 1, lunch: 2, snack: 0, dinner: 3 }];
    expect(goalsFulfilment(logs, entries, "2026-12-14", "2026-12-20", TODAY)).toEqual({ met: 2, total: 4 });
  });
});
