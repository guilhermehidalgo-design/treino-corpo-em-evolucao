import { ageOn } from "./calc";
import { parseDecimal } from "./format";

// Regras do cadastro do primeiro acesso (tela em src/components/onboarding.tsx).

/** Só quem nunca preencheu o cadastro e ainda não tem nenhum registro no app. */
export function needsOnboarding(v: {
  onboarded: boolean;
  weights: number;
  trainings: number;
  meals: number;
}): boolean {
  return !v.onboarded && v.weights === 0 && v.trainings === 0 && v.meals === 0;
}

/** Coloca as barras enquanto a pessoa digita: "14031995" -> "14/03/1995". */
export function maskDate(v: string): string {
  const d = v.replace(/\D/g, "").slice(0, 8);
  return [d.slice(0, 2), d.slice(2, 4), d.slice(4)].filter(Boolean).join("/");
}

/** "14/03/1995" -> "1995-03-14"; nulo se a data não existe ou a idade não faz sentido. */
export function parseBirth(v: string, today: string): string | null {
  const m = v.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!m) return null;
  const iso = `${m[3]}-${m[2]}-${m[1]}`;
  const t = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(t.getTime()) || t.toISOString().slice(0, 10) !== iso) return null;
  const age = ageOn(iso, today);
  return age >= 10 && age <= 120 ? iso : null;
}

export function birthToText(iso: string | null): string {
  return iso ? iso.split("-").reverse().join("/") : "";
}

/** Altura em cm; aceita também em metros ("1,78" -> 178). */
export function parseHeight(v: string): number | null {
  const n = parseDecimal(v);
  if (n === null) return null;
  const cm = Math.round((n < 3 ? n * 100 : n) * 10) / 10;
  return cm >= 80 && cm <= 260 ? cm : null;
}

export function parseWeight(v: string): number | null {
  const n = parseDecimal(v);
  return n !== null && n >= 20 && n <= 400 ? n : null;
}
