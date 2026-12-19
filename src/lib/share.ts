// Imagem para compartilhar: o que foi pedido (guardado aqui) e o conteúdo de cada tipo de imagem.
import { useSyncExternalStore } from "react";
import { RARITY_LABEL, type MedalState, type Rarity } from "./achievements";
import type { Workout } from "./data";
import { exerciseInsight, workoutTotals, type HistoryMap } from "./derive";
import { fmtDayLong, fmtDayMonth, fmtNum, fmtWeekdayLong, splitTemplateName } from "./format";
import { fmtDuration, fmtPace, paceOf, type Run } from "./runs";
import type { WeekSummary } from "./week";

export type ShareRequest =
  | { kind: "run"; id: string }
  | { kind: "workout"; id: string }
  | { kind: "medal"; id: number }
  | { kind: "week"; date: string };

let request: ShareRequest | null = null;
const listeners = new Set<() => void>();
/** Abre a janela de compartilhar (montada uma vez só, no layout do app). */
export function openShare(r: ShareRequest | null): void {
  request = r;
  for (const l of listeners) l();
}
export const useShareRequest = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => request,
    () => null,
  );

export interface ShareCard {
  file: string;
  kicker: string;
  title: string;
  text?: string;
  badge?: string;
  hero?: { value: string; unit: string; label?: string };
  stats: { label: string; value: string }[];
  lines: { label: string; value: string }[];
  art: "runner" | "dumbbell" | "calendar" | { rarity: Rarity; icon: string };
}

const km = (n: number) => fmtNum(n, n >= 100 ? 1 : 2);
const upper = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function runCard(r: Run, record: string | undefined): ShareCard {
  return {
    file: `corrida-${r.date}`,
    kicker: upper(fmtWeekdayLong(r.date)),
    title: r.title,
    ...(record ? { badge: `Recorde ${record}` } : {}),
    hero: { value: km(r.distance_km), unit: "km" },
    stats: [
      { label: "Tempo", value: fmtDuration(r.duration_s) },
      { label: "Pace", value: `${fmtPace(paceOf(r.duration_s, r.distance_km))}/km` },
    ],
    lines: [],
    art: "runner",
  };
}

export function workoutCard(w: Workout, history: HistoryMap): ShareCard {
  const t = workoutTotals(w);
  const [main, sub] = splitTemplateName(w.template_name);
  const records = w.exercises.flatMap((e) => {
    const ins = exerciseInsight(history, w, e);
    return ins?.record
      ? [
          {
            label: e.exercise_name,
            value: `${fmtNum(ins.metrics.maxLoad)} kg`,
            load: ins.metrics.maxLoad,
          },
        ]
      : [];
  });
  const top = records[0];
  const volume = { label: "Volume", value: `${fmtNum(t.volume, 0)} kg` };
  return {
    file: `treino-${w.workout_date}`,
    kicker: upper(fmtWeekdayLong(w.workout_date)),
    title: sub ?? main,
    hero: top
      ? { label: `Recorde • ${top.label}`, value: fmtNum(top.load), unit: "kg" }
      : t.volume > 0
        ? { label: "Volume total", value: fmtNum(t.volume, 0), unit: "kg" }
        : { value: String(t.sets), unit: "séries" },
    stats: [
      { label: "Exercícios", value: String(t.exercises) },
      { label: "Séries", value: String(t.sets) },
      ...(top && t.volume > 0 ? [volume] : []),
    ],
    lines: records.slice(1, 4).map(({ label, value }) => ({ label, value })),
    art: "dumbbell",
  };
}

export function medalCard(m: MedalState): ShareCard {
  return {
    file: `medalha-${m.def.id}`,
    kicker: `Medalha ${RARITY_LABEL[m.def.rarity]}`,
    title: m.def.name,
    text: m.def.condition,
    stats: m.progress.date ? [{ label: "Conquistada em", value: fmtDayLong(m.progress.date) }] : [],
    lines: [],
    art: { rarity: m.def.rarity, icon: m.def.icon },
  };
}

/** O peso fica de fora da imagem: é um dado pessoal. */
export function weekCard(s: WeekSummary): ShareCard {
  const total = s.workouts.cur + s.runs;
  return {
    file: `semana-${s.monday}`,
    kicker: `${s.monday.slice(0, 7) === s.sunday.slice(0, 7) ? Number(s.monday.slice(8)) : fmtDayMonth(s.monday)} a ${fmtDayMonth(s.sunday)}`,
    title: "Minha semana",
    hero: { value: String(total), unit: total === 1 ? "treino" : "treinos" },
    stats: [
      { label: "Musculação", value: String(s.workouts.cur) },
      { label: "Corrida", value: `${fmtNum(s.km.cur, 1)} km` },
      ...(s.meals.cur > 0 ? [{ label: "Refeições certas", value: String(s.meals.cur) }] : []),
    ],
    lines: [],
    art: "calendar",
  };
}
