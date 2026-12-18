import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { toast } from "sonner";
import { computeAchievements } from "@/lib/achievements";
import { indexDoses, type MealLog } from "@/lib/calc";
import {
  commitmentsQuery,
  dosesQuery,
  exercisesQuery,
  goalsQuery,
  mealGoalsQuery,
  mealsQuery,
  profileQuery,
  runsQuery,
  schedulesQuery,
  supplementsQuery,
  templatesQuery,
  weightsQuery,
  workoutsQuery,
} from "@/lib/data";
import { buildHistory } from "@/lib/derive";
import { todayStr } from "@/lib/format";

export const useWorkouts = () => useSuspenseQuery(workoutsQuery).data;
export const useRuns = () => useSuspenseQuery(runsQuery).data;
export const useTemplates = () => useSuspenseQuery(templatesQuery).data;
export const useExercises = () => useSuspenseQuery(exercisesQuery).data;
export const useWeights = () => useSuspenseQuery(weightsQuery).data;
export const useProfile = () => useSuspenseQuery(profileQuery).data;

export const useGoals = () => useSuspenseQuery(goalsQuery).data;
export const useCommitments = () => useSuspenseQuery(commitmentsQuery).data;

export function useHistory() {
  const workouts = useWorkouts();
  const exercises = useExercises();
  return useMemo(() => buildHistory(workouts, exercises), [workouts, exercises]);
}

/** Suplementos, programações e registros de doses, com índice por suplemento e dia. */
export function useSupplementData() {
  const supplements = useSuspenseQuery(supplementsQuery).data;
  const versions = useSuspenseQuery(schedulesQuery).data;
  const logs = useSuspenseQuery(dosesQuery).data;
  const index = useMemo(() => indexDoses(logs), [logs]);
  return { supplements, versions, logs, index };
}

/** Registros de refeições (por dia e refeição) e metas semanais. */
export function useMealData() {
  const logs = useSuspenseQuery(mealsQuery).data;
  const goals = useSuspenseQuery(mealGoalsQuery).data;
  const maps = useMemo(() => {
    const index = new Map<string, MealLog>();
    const byDate = new Map<string, MealLog[]>();
    for (const l of logs) {
      index.set(`${l.log_date}|${l.meal}`, l);
      byDate.set(l.log_date, [...(byDate.get(l.log_date) ?? []), l]);
    }
    return { index, byDate };
  }, [logs]);
  return { logs, goals, ...maps };
}

// Último cálculo das conquistas: várias telas usam o mesmo resultado sem refazer a conta.
let achievementsCache: { deps: unknown[]; value: ReturnType<typeof computeAchievements> } | null = null;

/** Medalhas, XP, nível e jornada, recalculados só quando algum registro muda. */
export function useAchievements() {
  const workouts = useWorkouts();
  const runs = useRuns();
  const templates = useTemplates();
  const weights = useWeights();
  const goals = useGoals();
  const profile = useProfile();
  const { supplements, versions, logs } = useSupplementData();
  const meals = useMealData();
  const today = todayStr();
  const deps = [workouts, templates, weights, goals, supplements, versions, logs, meals.logs, meals.goals, profile.birth_date, runs, profile.run_goals, profile.run_records, today];
  const c = achievementsCache;
  if (c && c.deps.every((d, i) => d === deps[i])) return c.value;
  const value = computeAchievements({
        workouts,
        templates,
        weights,
        goals,
        supplements,
        versions,
        doseLogs: logs,
        meals: meals.logs,
        mealGoals: meals.goals,
        birthDate: profile.birth_date,
        runs,
        runGoals: profile.run_goals,
        runRecords: profile.run_records,
        today,
      });
  achievementsCache = { deps, value };
  return value;
}

type Key =
  | "workouts"
  | "templates"
  | "exercises"
  | "weights"
  | "profile"
  | "goals"
  | "commitments"
  | "supplements"
  | "schedules"
  | "doses"
  | "meals"
  | "mealGoals";

/** Grava no banco, atualiza as listas afetadas e mostra o erro em português se falhar. */
export function useAction<T, R = unknown>(
  fn: (v: T) => Promise<R>,
  keys: Key[],
  opts: { success?: string; onDone?: (r: R) => void } = {},
) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: async (r) => {
      await Promise.all(keys.map((k) => qc.invalidateQueries({ queryKey: [k] })));
      if (opts.success) toast.success(opts.success);
      opts.onDone?.(r);
    },
    onError: (e) => {
      console.error(e);
      toast.error("Não foi possível salvar. Verifique a conexão e tente de novo.");
    },
  });
}
