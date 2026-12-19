import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

// Só a tabela profiles é apagada junto com o login; as outras não têm essa ligação no banco.
// Ordem: primeiro o que depende de outra tabela.
export const USER_TABLES = [
  "workout_sets",
  "workout_exercises",
  "workouts",
  "template_exercises",
  "workout_templates",
  "exercises",
  "weight_entries",
  "weekly_goals",
  "commitments",
  "supplement_logs",
  "supplement_schedules",
  "supplements",
  "meal_logs",
  "meal_goals",
] as const;

/** Apaga todos os registros e, por último, o login: se algo falhar no meio, a pessoa ainda entra e tenta de novo. */
export async function eraseAccount(admin: SupabaseClient<Database>, userId: string): Promise<void> {
  if (!userId) throw new Error("Sessão expirada.");
  // Confere o acesso antes de apagar qualquer coisa.
  const { data, error } = await admin.auth.admin.getUserById(userId);
  if (error) throw error;
  if (data.user?.id !== userId) throw new Error("Conta não encontrada.");
  for (const t of USER_TABLES) {
    const r = await admin.from(t).delete().eq("user_id", userId);
    if (r.error) throw r.error;
  }
  const r = await admin.auth.admin.deleteUser(userId);
  if (r.error) throw r.error;
}
