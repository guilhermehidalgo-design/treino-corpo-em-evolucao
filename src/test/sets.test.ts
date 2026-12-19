import { describe, expect, it } from "vitest";
import { addSets, countSets, readSet, setsFromSession, toggleSet } from "@/lib/sets";

const s = (reps: string, weight: string, done?: boolean) => ({
  reps,
  weight,
  ...(done ? { done } : {}),
});

describe("séries do formulário", () => {
  it("preenche com o último treino, sem marcar nada como feito", () => {
    const sets = setsFromSession({
      workoutId: "w",
      date: "2026-12-18",
      performedAt: "",
      sets: [
        { reps: 10, weight: 62.5 },
        { reps: 12, weight: 0 },
      ],
    });
    expect(sets).toEqual([s("10", "62,5"), s("12", "")]);
    expect(setsFromSession(undefined)).toEqual([]);
  });
  it("peso vazio vale zero e repetições são obrigatórias", () => {
    expect(readSet(s("12", ""))).toEqual({ reps: 12, weight_kg: 0 });
    expect(readSet(s("8", "62,5"))).toEqual({ reps: 8, weight_kg: 62.5 });
    expect(readSet(s("", "60"))).toBeNull();
    expect(readSet(s("0", "60"))).toBeNull();
  });
  it("marcar copia os valores só para as próximas séries vazias", () => {
    const out = toggleSet([s("10", "60"), s("", ""), s("6", "70")], 0);
    expect(out).toEqual([{ ...s("10", "60"), done: true }, s("10", "60"), s("6", "70")]);
    expect(toggleSet(out, 0)[0]).toEqual({ ...s("10", "60"), done: false });
  });
  it("série nova repete a anterior e começa sem marcar", () => {
    expect(addSets([s("10", "60", true)], 1)[1]).toEqual(s("10", "60"));
    expect(addSets([], 2)).toEqual([s("", ""), s("", "")]);
  });
  it("conta feitas e preenchidas sem marcar", () => {
    expect(countSets([{ sets: [s("10", "60", true), s("10", "60"), s("", "")] }])).toEqual({
      done: 1,
      open: 1,
    });
  });
});
