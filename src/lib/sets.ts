// Séries no formulário de treino: preenchimento com o último treino, marcação e leitura. Funções puras (src/test/sets.test.ts).
import type { Session } from "./calc";
import { fmtNum, parseDecimal } from "./format";

export interface FormSet {
  reps: string;
  weight: string;
  /** Série marcada como feita (treino novo). */
  done?: boolean;
}

/** Peso como texto do campo; sem peso fica vazio. */
export const weightText = (kg: number) => (kg > 0 ? fmtNum(kg).replace(/\./g, "") : "");

/** As séries do último treino já preenchidas, para a pessoa mudar só o que mudou. */
export function setsFromSession(s: Session | undefined): FormSet[] {
  return (s?.sets ?? []).map((x) => ({ reps: String(x.reps), weight: weightText(x.weight) }));
}

export const isBlank = (s: FormSet) => !s.reps.trim() && !s.weight.trim();

/** Repetições e peso da série; peso vazio vale 0 (exercício sem carga). Nulo se não der para salvar. */
export function readSet(s: FormSet): { reps: number; weight_kg: number } | null {
  const reps = parseDecimal(s.reps);
  const weight = s.weight.trim() ? parseDecimal(s.weight) : 0;
  if (reps === null || !Number.isInteger(reps) || reps <= 0 || weight === null || weight < 0)
    return null;
  return { reps, weight_kg: weight };
}

/** Marca ou desmarca a série. Ao marcar, as próximas ainda vazias recebem os mesmos valores. */
export function toggleSet(sets: FormSet[], i: number): FormSet[] {
  const cur = sets[i];
  if (!cur) return sets;
  const done = !cur.done;
  return sets.map((s, j) =>
    j === i
      ? { ...s, done }
      : done && j > i && isBlank(s)
        ? { ...s, reps: cur.reps, weight: cur.weight }
        : s,
  );
}

/** Novas séries no fim, com os valores da última. */
export function addSets(sets: FormSet[], n: number): FormSet[] {
  const last = sets[sets.length - 1];
  return [
    ...sets,
    ...Array.from({ length: n }, () => ({ reps: last?.reps ?? "", weight: last?.weight ?? "" })),
  ];
}

/** Séries feitas e séries preenchidas que ficaram sem marcar. */
export function countSets(exercises: { sets: FormSet[] }[]): { done: number; open: number } {
  let done = 0;
  let open = 0;
  for (const e of exercises)
    for (const s of e.sets)
      if (s.done) done++;
      else if (!isBlank(s)) open++;
  return { done, open };
}
