import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { toast } from "sonner";
import { commitmentsQuery, exercisesQuery, goalsQuery, profileQuery, templatesQuery, weightsQuery, workoutsQuery } from "@/lib/data";
import { buildHistory } from "@/lib/derive";

export const useWorkouts = () => useSuspenseQuery(workoutsQuery).data;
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

type Key = "workouts" | "templates" | "exercises" | "weights" | "profile" | "goals" | "commitments";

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
