import { describe, expect, it } from "vitest";
import { callName, greeting } from "@/lib/format";
import { maskDate, needsOnboarding, parseBirth, parseHeight, parseWeight } from "@/lib/onboarding";

describe("cadastro do primeiro acesso", () => {
  it("aparece só para quem nunca preencheu e não tem registros", () => {
    const novo = { onboarded: false, weights: 0, trainings: 0, meals: 0 };
    expect(needsOnboarding(novo)).toBe(true);
    expect(needsOnboarding({ ...novo, onboarded: true })).toBe(false);
    expect(needsOnboarding({ ...novo, weights: 1 })).toBe(false);
    expect(needsOnboarding({ ...novo, trainings: 1 })).toBe(false);
    expect(needsOnboarding({ ...novo, meals: 1 })).toBe(false);
  });
  it("formata a data enquanto digita", () => {
    expect(maskDate("14")).toBe("14");
    expect(maskDate("1403")).toBe("14/03");
    expect(maskDate("14/03/19955")).toBe("14/03/1995");
  });
  it("lê a data de nascimento e recusa datas impossíveis", () => {
    expect(parseBirth("14/03/1995", "2026-12-19")).toBe("1995-03-14");
    expect(parseBirth("29/02/2000", "2026-12-19")).toBe("2000-02-29");
    expect(parseBirth("31/02/1995", "2026-12-19")).toBeNull();
    expect(parseBirth("14/13/1995", "2026-12-19")).toBeNull();
    expect(parseBirth("14/03/2025", "2026-12-19")).toBeNull();
    expect(parseBirth("14/03/95", "2026-12-19")).toBeNull();
  });
  it("aceita altura em centímetros ou metros", () => {
    expect(parseHeight("178")).toBe(178);
    expect(parseHeight("1,78")).toBe(178);
    expect(parseHeight("17")).toBeNull();
    expect(parseHeight("")).toBeNull();
  });
  it("confere o peso", () => {
    expect(parseWeight("78,5")).toBe(78.5);
    expect(parseWeight("7")).toBeNull();
  });
  it("chama pelo apelido e cumprimenta pela hora", () => {
    expect(callName({ full_name: "Ana Maria Souza", nickname: " Aninha " })).toBe("Aninha");
    expect(callName({ full_name: "Ana Maria Souza", nickname: "" })).toBe("Ana");
    expect(callName({ full_name: "", nickname: "" })).toBe("");
    expect([4, 5, 11, 12, 17, 18, 23, 0].map(greeting)).toEqual([
      "Boa noite",
      "Bom dia",
      "Bom dia",
      "Boa tarde",
      "Boa tarde",
      "Boa noite",
      "Boa noite",
      "Boa noite",
    ]);
  });
});
