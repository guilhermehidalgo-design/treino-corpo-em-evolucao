import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";

export interface WorkoutSet {
  id: string;
  set_number: number;
  reps: number;
  weight_kg: number;
}
export interface WorkoutExercise {
  id: string;
  exercise_id: string | null;
  exercise_name: string;
  position: number;
  sets: WorkoutSet[];
}
export interface Workout {
  id: string;
  template_id: string | null;
  template_name: string;
  workout_date: string;
  performed_at: string;
  exercises: WorkoutExercise[];
}
export interface TemplateExercise {
  id: string;
  exercise_id: string;
  position: number;
  name: string;
}
export interface Template {
  id: string;
  name: string;
  exercises: TemplateExercise[];
}
export interface Exercise {
  id: string;
  name: string;
}
export interface WeightEntry {
  id: string;
  entry_date: string;
  weight_kg: number;
}
export interface Profile {
  full_name: string;
  age: number | null;
  height_cm: number | null;
  last_progress_exercise_key: string | null;
}

export interface WeeklyGoal {
  week_start: string;
  goal: number;
}
export interface Commitment {
  id: string;
  name: string;
  distance: string | null;
  personal_goal: string | null;
  event_date: string;
}

function fail(error: { message: string } | null): void {
  if (error) throw new Error(error.message);
}

const PAGE = 500;

async function fetchWorkouts(): Promise<Workout[]> {
  const out: Workout[] = [];
  for (;;) {
    const { data, error } = await supabase
      .from("workouts")
      .select(
        "id, template_id, template_name, workout_date, performed_at, workout_exercises(id, exercise_id, exercise_name, position, workout_sets(id, set_number, reps, weight_kg))",
      )
      .order("workout_date", { ascending: false })
      .order("performed_at", { ascending: false })
      .order("id")
      .range(out.length, out.length + PAGE - 1);
    fail(error);
    const rows = data ?? [];
    if (rows.length === 0) break;
    for (const w of rows) {
      out.push({
        id: w.id,
        template_id: w.template_id,
        template_name: w.template_name,
        workout_date: w.workout_date,
        performed_at: w.performed_at,
        exercises: [...w.workout_exercises]
          .sort((a, b) => a.position - b.position)
          .map((e) => ({
            id: e.id,
            exercise_id: e.exercise_id,
            exercise_name: e.exercise_name,
            position: e.position,
            sets: [...e.workout_sets]
              .sort((a, b) => a.set_number - b.set_number)
              .map((s) => ({
                id: s.id,
                set_number: s.set_number,
                reps: s.reps,
                weight_kg: Number(s.weight_kg),
              })),
          })),
      });
    }
    if (rows.length < PAGE) break;
  }
  return out;
}

async function fetchTemplates(): Promise<Template[]> {
  const { data, error } = await supabase
    .from("workout_templates")
    .select("id, name, template_exercises(id, exercise_id, position, exercises(name))")
    .order("created_at");
  fail(error);
  return (data ?? []).map((t) => ({
    id: t.id,
    name: t.name,
    exercises: [...t.template_exercises]
      .sort((a, b) => a.position - b.position)
      .map((e) => ({
        id: e.id,
        exercise_id: e.exercise_id,
        position: e.position,
        name: e.exercises?.name ?? "",
      })),
  }));
}

async function fetchExercises(): Promise<Exercise[]> {
  const { data, error } = await supabase.from("exercises").select("id, name").order("name");
  fail(error);
  return data ?? [];
}

async function fetchWeights(): Promise<WeightEntry[]> {
  const out: WeightEntry[] = [];
  for (;;) {
    const { data, error } = await supabase
      .from("weight_entries")
      .select("id, entry_date, weight_kg")
      .order("entry_date", { ascending: false })
      .order("created_at", { ascending: false })
      .order("id")
      .range(out.length, out.length + PAGE - 1);
    fail(error);
    const rows = data ?? [];
    for (const r of rows) out.push({ id: r.id, entry_date: r.entry_date, weight_kg: Number(r.weight_kg) });
    if (rows.length < PAGE) break;
  }
  return out;
}

async function fetchProfile(): Promise<Profile> {
  const { data, error } = await supabase
    .from("profiles")
    .select("full_name, age, height_cm, last_progress_exercise_key")
    .maybeSingle();
  fail(error);
  return {
    full_name: data?.full_name ?? "",
    age: data?.age ?? null,
    height_cm: data?.height_cm == null ? null : Number(data.height_cm),
    last_progress_exercise_key: data?.last_progress_exercise_key ?? null,
  };
}

async function fetchGoals(): Promise<WeeklyGoal[]> {
  const { data, error } = await supabase.from("weekly_goals").select("week_start, goal").order("week_start");
  fail(error);
  return data ?? [];
}

async function fetchCommitments(): Promise<Commitment[]> {
  const { data, error } = await supabase
    .from("commitments")
    .select("id, name, distance, personal_goal, event_date")
    .order("event_date")
    .order("id");
  fail(error);
  return data ?? [];
}

const staleTime = 30_000;
export const workoutsQuery = queryOptions({ queryKey: ["workouts"], queryFn: fetchWorkouts, staleTime });
export const templatesQuery = queryOptions({ queryKey: ["templates"], queryFn: fetchTemplates, staleTime });
export const exercisesQuery = queryOptions({ queryKey: ["exercises"], queryFn: fetchExercises, staleTime });
export const weightsQuery = queryOptions({ queryKey: ["weights"], queryFn: fetchWeights, staleTime });
export const profileQuery = queryOptions({ queryKey: ["profile"], queryFn: fetchProfile, staleTime });

export const goalsQuery = queryOptions({ queryKey: ["goals"], queryFn: fetchGoals, staleTime });
export const commitmentsQuery = queryOptions({ queryKey: ["commitments"], queryFn: fetchCommitments, staleTime });

// ---------- Fichas e exercícios ----------

export async function createTemplate(name: string): Promise<string> {
  const { data, error } = await supabase.from("workout_templates").insert({ name }).select("id").single();
  fail(error);
  return data?.id ?? "";
}
export async function renameTemplate(v: { id: string; name: string }): Promise<void> {
  fail((await supabase.from("workout_templates").update({ name: v.name }).eq("id", v.id)).error);
}
export async function deleteTemplate(id: string): Promise<void> {
  fail((await supabase.from("workout_templates").delete().eq("id", id)).error);
}
/** Reaproveita um exercício já cadastrado com o mesmo nome, para unir o histórico entre fichas. */
export async function addExerciseToTemplate(v: {
  templateId: string;
  name: string;
  position: number;
  exercises: Exercise[];
}): Promise<void> {
  const name = v.name.trim();
  let id = v.exercises.find((e) => e.name.trim().toLowerCase() === name.toLowerCase())?.id;
  if (!id) {
    const { data, error } = await supabase.from("exercises").insert({ name }).select("id").single();
    fail(error);
    id = data?.id;
  }
  if (!id) throw new Error("Não foi possível criar o exercício.");
  fail(
    (await supabase.from("template_exercises").insert({ template_id: v.templateId, exercise_id: id, position: v.position }))
      .error,
  );
}
export async function renameExercise(v: { id: string; name: string }): Promise<void> {
  fail((await supabase.from("exercises").update({ name: v.name.trim() }).eq("id", v.id)).error);
}
export async function removeTemplateExercise(id: string): Promise<void> {
  fail((await supabase.from("template_exercises").delete().eq("id", id)).error);
}
export async function reorderTemplateExercises(ids: string[]): Promise<void> {
  const res = await Promise.all(
    ids.map((id, position) => supabase.from("template_exercises").update({ position }).eq("id", id)),
  );
  for (const r of res) fail(r.error);
}

// ---------- Treinos ----------

export interface SaveWorkoutInput {
  id: string | null;
  templateId: string | null;
  templateName: string;
  date: string;
  performedAt: string;
  exercises: {
    exercise_id: string | null;
    exercise_name: string;
    position: number;
    sets: { reps: number; weight_kg: number }[];
  }[];
}
export async function saveWorkout(v: SaveWorkoutInput): Promise<string> {
  const { data, error } = await supabase.rpc("save_workout", {
    // A função aceita nulos (novo treino / ficha excluída); os tipos gerados não refletem isso.
    p_id: v.id as string,
    p_template_id: v.templateId as string,
    p_template_name: v.templateName,
    p_workout_date: v.date,
    p_performed_at: v.performedAt,
    p_exercises: v.exercises as unknown as Json,
  });
  fail(error);
  return data ?? "";
}
export async function deleteWorkout(id: string): Promise<void> {
  fail((await supabase.from("workouts").delete().eq("id", id)).error);
}

// ---------- Peso ----------

export async function saveWeight(v: { id?: string; date: string; kg: number }): Promise<void> {
  const row = { entry_date: v.date, weight_kg: v.kg };
  const res = v.id
    ? await supabase.from("weight_entries").update(row).eq("id", v.id)
    : await supabase.from("weight_entries").insert(row);
  fail(res.error);
}
export async function deleteWeight(id: string): Promise<void> {
  fail((await supabase.from("weight_entries").delete().eq("id", id)).error);
}

// ---------- Perfil ----------

export async function saveProfile(v: Partial<Profile>): Promise<void> {
  const { data } = await supabase.auth.getUser();
  if (!data.user) throw new Error("Sessão expirada. Entre novamente.");
  fail(
    (await supabase.from("profiles").upsert({ id: data.user.id, ...v, updated_at: new Date().toISOString() })).error,
  );
}

// ---------- Meta semanal ----------

/** Grava a meta a partir da semana informada (segunda-feira); as semanas anteriores mantêm a meta que tinham. */
export async function saveWeeklyGoal(v: { weekStart: string; goal: number }): Promise<void> {
  fail(
    (
      await supabase
        .from("weekly_goals")
        .upsert({ week_start: v.weekStart, goal: v.goal, updated_at: new Date().toISOString() }, { onConflict: "user_id,week_start" })
    ).error,
  );
}

// ---------- Compromissos ----------

export async function saveCommitment(v: {
  id?: string;
  name: string;
  distance: string | null;
  personal_goal: string | null;
  event_date: string;
}): Promise<void> {
  const row = { name: v.name, distance: v.distance, personal_goal: v.personal_goal, event_date: v.event_date };
  const res = v.id ? await supabase.from("commitments").update(row).eq("id", v.id) : await supabase.from("commitments").insert(row);
  fail(res.error);
}
export async function deleteCommitment(id: string): Promise<void> {
  fail((await supabase.from("commitments").delete().eq("id", id)).error);
}
