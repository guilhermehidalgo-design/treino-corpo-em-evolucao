import { describe, expect, it } from "vitest";
import {
  bestEfforts,
  defaultRunTitle,
  fmtDuration,
  fmtPace,
  lastWeeks,
  matchesDistance,
  monthToDate,
  paceOf,
  runGoalForWeek,
  toSeconds,
  weekKm,
  type Run,
} from "@/lib/runs";

// 14/12/2026 é segunda-feira.
const TODAY = "2026-12-18";
let n = 0;
const run = (date: string, km: number, seconds: number): Run => ({
  id: `r${++n}`,
  date,
  performed_at: `${date}T07:00:00Z`,
  title: "Corrida",
  distance_km: km,
  duration_s: seconds,
});

describe("formatos de corrida", () => {
  it("pace em min/km", () => {
    expect(fmtPace(paceOf(26 * 60, 5))).toBe("5:12");
    expect(fmtPace(paceOf(0, 5))).toBe("—");
  });
  it("tempo com e sem horas", () => {
    expect(fmtDuration(26 * 60 + 7)).toBe("26:07");
    expect(fmtDuration(3600 + 5 * 60 + 30)).toBe("1:05:30");
    expect(toSeconds("1", "5", "30")).toBe(3930);
    expect(toSeconds("", "26", "")).toBe(1560);
  });
  it("título automático pela hora", () => {
    expect(defaultRunTitle(6)).toBe("Corrida matinal");
    expect(defaultRunTitle(15)).toBe("Corrida vespertina");
    expect(defaultRunTitle(21)).toBe("Corrida noturna");
  });
});

describe("meta semanal de km", () => {
  const goals = [
    { week_start: "2026-12-07", km: 20 },
    { week_start: "2026-12-14", km: 25 },
  ];
  it("usa a meta que valia na semana", () => {
    expect(runGoalForWeek(goals, "2026-12-10")).toBe(20);
    expect(runGoalForWeek(goals, TODAY)).toBe(25);
    expect(runGoalForWeek(goals, "2026-11-30")).toBeNull();
    expect(
      runGoalForWeek([...goals, { week_start: "2026-12-21", km: 0 }], "2026-12-22"),
    ).toBeNull();
  });
  it("soma os km da semana e o atingimento", () => {
    const w = weekKm(
      [run("2026-12-14", 10, 3000), run("2026-12-16", 15.5, 4800), run("2026-12-13", 8, 2400)],
      goals,
      TODAY,
    );
    expect(w.km).toBe(25.5);
    expect(w.runs).toBe(2);
    expect(w.reached).toBe(true);
    expect(w.percent).toBe(100);
  });
  it("km das últimas semanas, a atual por último", () => {
    const weeks = lastWeeks([run("2026-12-15", 5, 1500), run("2026-12-08", 3, 900)], 3, TODAY);
    expect(weeks.map((w) => w.monday)).toEqual(["2026-11-30", "2026-12-07", "2026-12-14"]);
    expect(weeks.map((w) => w.km)).toEqual([0, 3, 5]);
  });
});

describe("mês contra mês", () => {
  it("compara até o mesmo dia do mês anterior", () => {
    const r = monthToDate(
      [run("2026-12-02", 5, 1500), run("2026-11-10", 10, 3000), run("2026-11-25", 7, 2100)],
      "2026-12",
      TODAY,
    );
    expect(r.cur.km).toBe(5);
    expect(r.prev.km).toBe(10); // 25/11 fica fora (depois do dia 18)
    expect(r.prev.runs).toBe(1);
  });
});

describe("recordes por distância", () => {
  it("aceita corrida um pouco acima da distância", () => {
    expect(matchesDistance(5.05, 5)).toBe(true);
    expect(matchesDistance(4.9, 5)).toBe(false);
    expect(matchesDistance(21.1, 21.0975)).toBe(true);
    expect(matchesDistance(21, 21.0975)).toBe(true);
  });
  it("fica com o menor tempo entre o informado e as corridas", () => {
    const b = bestEfforts([run("2026-12-10", 5.02, 1450), run("2026-12-12", 10, 3100)], {
      "5k": { seconds: 1500, date: "2026-01-01" },
      "10k": { seconds: 3000, date: "2026-02-01" },
    });
    expect(b["5k"]).toMatchObject({ seconds: 1450, source: "run" });
    expect(b["10k"]).toMatchObject({ seconds: 3000, source: "manual" });
    expect(b["42k"]).toBeNull();
  });
});
