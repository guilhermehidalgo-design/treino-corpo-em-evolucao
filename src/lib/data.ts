import { queryOptions } from "@tanstack/react-query";
import { todayStr } from "./format";
import { RUN_DISTANCES, type Run, type RunDistance, type RunGoal, type RunRecords } from "./runs";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import { ageOn, type DoseLog, MealGoals, MealKey, MealLog, MealStatus, ScheduleVersion } from "./calc";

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
  created_at: string;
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
  /** Data de nascimento (yyyy-MM-dd). Fica nos dados da conta de login, não na tabela profiles. */
  birth_date: string | null;
  /** Metas semanais de km e recordes de corrida: também nos dados da conta (são poucos dados). */
  run_goals: RunGoal[];
  run_records: RunRecords;
  /** Como a pessoa quer ser chamada (também nos dados da conta); vazio = usa o primeiro nome. */
  nickname: string;
  /** Já preencheu o cadastro do primeiro acesso (também nos dados da conta). */
  onboarded: boolean;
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
    .select("id, name, created_at, template_exercises(id, exercise_id, position, exercises(name))")
    .order("created_at");
  fail(error);
  return (data ?? []).map((t) => ({
    id: t.id,
    name: t.name,
    created_at: t.created_at,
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
  const [{ data, error }, { data: auth }] = await Promise.all([
    supabase.from("profiles").select("full_name, age, height_cm, last_progress_exercise_key").maybeSingle(),
    supabase.auth.getSession(),
  ]);
  fail(error);
  const meta = auth.session?.user.user_metadata ?? {};
  const birth: unknown = meta["birth_date"];
  return {
    onboarded: meta["onboarded"] === true,
    nickname: typeof meta["nickname"] === "string" ? meta["nickname"] : "",
    run_goals: parseRunGoals(meta["run_goals"]),
    run_records: parseRunRecords(meta["run_records"]),
    birth_date: typeof birth === "string" && /^\d{4}-\d{2}-\d{2}$/.test(birth) ? birth : null,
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
// Musculação e corrida vêm da mesma tabela de treinos (uma busca só); cada tela vê só a sua parte.
const strengthOnly = (all: Workout[]) => all.filter((w) => !isRunWorkout(w));
const runsOnly = (all: Workout[]) => all.filter(isRunWorkout).map(toRun);
export const trainingQuery = queryOptions({ queryKey: ["workouts"], queryFn: fetchWorkouts, staleTime });
export const workoutsQuery = queryOptions({ ...trainingQuery, select: strengthOnly });
export const runsQuery = queryOptions({ ...trainingQuery, select: runsOnly });
export const templatesQuery = queryOptions({ queryKey: ["templates"], queryFn: fetchTemplates, staleTime });
export const exercisesQuery = queryOptions({ queryKey: ["exercises"], queryFn: fetchExercises, staleTime });
export const weightsQuery = queryOptions({ queryKey: ["weights"], queryFn: fetchWeights, staleTime });
export const profileQuery = queryOptions({ queryKey: ["profile"], queryFn: fetchProfile, staleTime });

export const goalsQuery = queryOptions({ queryKey: ["goals"], queryFn: fetchGoals, staleTime });
export const commitmentsQuery = queryOptions({ queryKey: ["commitments"], queryFn: fetchCommitments, staleTime });

export interface Supplement {
  id: string;
  name: string;
  dosage: string | null;
  notes: string | null;
  start_date: string;
  end_date: string | null;
  deleted_on: string | null;
  created_at: string;
}

async function fetchSupplements(): Promise<Supplement[]> {
  const { data, error } = await supabase
    .from("supplements")
    .select("id, name, dosage, notes, start_date, end_date, deleted_on, created_at")
    .order("created_at")
    .order("id");
  fail(error);
  return data ?? [];
}
async function fetchSchedules(): Promise<ScheduleVersion[]> {
  const { data, error } = await supabase
    .from("supplement_schedules")
    .select("supplement_id, valid_from, weekdays, active")
    .order("valid_from")
    .order("id");
  fail(error);
  return data ?? [];
}
async function fetchDoseLogs(): Promise<DoseLog[]> {
  const out: DoseLog[] = [];
  for (;;) {
    const { data, error } = await supabase
      .from("supplement_logs")
      .select("supplement_id, log_date, status, confirmed_at")
      .order("log_date", { ascending: false })
      .order("id")
      .range(out.length, out.length + PAGE - 1);
    fail(error);
    const rows = data ?? [];
    for (const r of rows) out.push({ ...r, status: r.status === "taken" ? "taken" : "missed" });
    if (rows.length < PAGE) break;
  }
  return out;
}
async function fetchMealLogs(): Promise<MealLog[]> {
  const out: MealLog[] = [];
  for (;;) {
    const { data, error } = await supabase
      .from("meal_logs")
      .select("log_date, meal, status, note")
      .order("log_date", { ascending: false })
      .order("id")
      .range(out.length, out.length + PAGE - 1);
    fail(error);
    const rows = data ?? [];
    for (const r of rows) out.push({ log_date: r.log_date, meal: r.meal as MealKey, status: r.status as MealStatus | null, note: r.note });
    if (rows.length < PAGE) break;
  }
  return out;
}
async function fetchMealGoals(): Promise<MealGoals[]> {
  const { data, error } = await supabase.from("meal_goals").select("week_start, breakfast, lunch, snack, dinner").order("week_start");
  fail(error);
  return data ?? [];
}

export const supplementsQuery = queryOptions({ queryKey: ["supplements"], queryFn: fetchSupplements, staleTime });
export const schedulesQuery = queryOptions({ queryKey: ["schedules"], queryFn: fetchSchedules, staleTime });
export const dosesQuery = queryOptions({ queryKey: ["doses"], queryFn: fetchDoseLogs, staleTime });
export const mealsQuery = queryOptions({ queryKey: ["meals"], queryFn: fetchMealLogs, staleTime });
export const mealGoalsQuery = queryOptions({ queryKey: ["mealGoals"], queryFn: fetchMealGoals, staleTime });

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

// ---------- Corrida ----------
// Sem tabela própria por enquanto: a corrida é um treino com um único "exercício" marcado (RUN_MARK)
// e uma única linha: repetições = tempo em segundos, peso = distância em km. O título vai no nome do treino.
// Assim fica gravada com as mesmas regras de segurança dos treinos, sem mudar o banco.

export const RUN_MARK = "__corrida__";
export function isRunWorkout(w: Workout): boolean {
  return w.exercises.length === 1 && w.exercises[0]?.exercise_name === RUN_MARK;
}
function toRun(w: Workout): Run {
  const set = w.exercises[0]?.sets[0];
  return {
    id: w.id,
    date: w.workout_date,
    performed_at: w.performed_at,
    title: w.template_name,
    distance_km: set?.weight_kg ?? 0,
    duration_s: set?.reps ?? 0,
  };
}
export async function saveRun(v: {
  id: string | null;
  title: string;
  date: string;
  performedAt: string;
  distanceKm: number;
  durationS: number;
}): Promise<string> {
  const id = await saveWorkout({
    id: v.id,
    templateId: null,
    templateName: v.title,
    date: v.date,
    performedAt: v.performedAt,
    exercises: [
      {
        exercise_id: null,
        exercise_name: RUN_MARK,
        position: 0,
        sets: [{ reps: Math.round(v.durationS), weight_kg: Math.round(v.distanceKm * 100) / 100 }],
      },
    ],
  });
  // A função de salvar treino não troca o nome ao editar; o título da corrida é atualizado à parte.
  if (v.id) fail((await supabase.from("workouts").update({ template_name: v.title }).eq("id", v.id)).error);
  return id;
}

function parseRunGoals(v: unknown): RunGoal[] {
  if (!Array.isArray(v)) return [];
  return v.flatMap((g: unknown) => {
    const o = g as { week_start?: unknown; km?: unknown };
    return typeof o?.week_start === "string" && typeof o.km === "number" && o.km >= 0
      ? [{ week_start: o.week_start, km: o.km }]
      : [];
  });
}
function parseRunRecords(v: unknown): RunRecords {
  const out: RunRecords = {};
  if (!v || typeof v !== "object") return out;
  for (const d of RUN_DISTANCES) {
    const r = (v as Record<string, { seconds?: unknown; date?: unknown; set_on?: unknown }>)[d.id];
    if (r && typeof r.seconds === "number" && r.seconds > 0)
      out[d.id] = {
        seconds: r.seconds,
        date: typeof r.date === "string" ? r.date : null,
        ...(typeof r.set_on === "string" ? { set_on: r.set_on } : {}),
      };
  }
  return out;
}
async function currentMeta(): Promise<Record<string, unknown>> {
  const { data } = await supabase.auth.getUser();
  if (!data.user) throw new Error("Sessão expirada. Entre novamente.");
  return data.user.user_metadata ?? {};
}
/** Grava a meta de km a partir da semana informada; as semanas anteriores mantêm a meta que tinham. */
export async function saveRunGoal(v: { weekStart: string; km: number | null }): Promise<void> {
  const goals = parseRunGoals((await currentMeta())["run_goals"]).filter((g) => g.week_start !== v.weekStart);
  // Sem meta (vazio) a partir desta semana: guarda 0 para não herdar a meta antiga.
  const next = [...goals, { week_start: v.weekStart, km: v.km ?? 0 }];
  fail((await supabase.auth.updateUser({ data: { run_goals: next } })).error);
}
export async function saveRunRecord(v: { distance: RunDistance; seconds: number | null; date: string | null }): Promise<void> {
  const records = parseRunRecords((await currentMeta())["run_records"]);
  if (v.seconds) records[v.distance] = { seconds: v.seconds, date: v.date, set_on: todayStr() };
  else delete records[v.distance];
  fail((await supabase.auth.updateUser({ data: { run_records: records } })).error);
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

export async function saveProfile({
  birth_date,
  nickname,
  run_goals: _g,
  run_records: _r,
  onboarded: _o,
  ...v
}: Partial<Profile>): Promise<void> {
  const { data } = await supabase.auth.getUser();
  if (!data.user) throw new Error("Sessão expirada. Entre novamente.");
  // Nascimento e apelido ficam nos dados da conta; só grava o que mudou.
  const meta = data.user.user_metadata ?? {};
  const changes = {
    ...(birth_date !== undefined && birth_date !== (meta["birth_date"] ?? null) ? { birth_date } : {}),
    ...(nickname !== undefined && nickname !== (meta["nickname"] ?? "") ? { nickname } : {}),
  };
  if (Object.keys(changes).length) fail((await supabase.auth.updateUser({ data: changes })).error);
  fail(
    (await supabase.from("profiles").upsert({ id: data.user.id, ...v, updated_at: new Date().toISOString() })).error,
  );
}

// ---------- Cadastro do primeiro acesso ----------

export interface OnboardingData {
  today: string;
  weekStart: string;
  name: string;
  nickname: string;
  birth: string;
  heightCm: number;
  kg: number;
  workouts: number;
  km: number | null;
  /** Dias por semana no plano alimentar, iguais para as quatro refeições; nulo = sem meta. */
  mealDays: number | null;
  supplements: { name: string; dosage: string | null }[];
  event: { name: string; date: string } | null;
}
/**
 * Pode ser repetido depois de uma falha de conexão sem duplicar nada: o que já foi gravado é
 * reconhecido. O aviso de cadastro feito vai por último, para a tela só fechar com tudo salvo.
 */
export async function saveOnboarding(v: OnboardingData): Promise<void> {
  const meta = await currentMeta();
  const [supps, events, weights] = await Promise.all([
    fetchSupplements(),
    fetchCommitments(),
    supabase.from("weight_entries").select("id").eq("entry_date", v.today).limit(1),
  ]);
  fail(weights.error);
  const have = new Set(supps.map((s) => s.name));
  await Promise.all([
    saveProfile({ full_name: v.name, age: ageOn(v.birth, v.today), height_cm: v.heightCm }),
    saveWeeklyGoal({ weekStart: v.weekStart, goal: v.workouts }),
    v.mealDays
      ? saveMealGoals({
          week_start: v.weekStart,
          breakfast: v.mealDays,
          lunch: v.mealDays,
          snack: v.mealDays,
          dinner: v.mealDays,
        })
      : null,
    v.event && !events.some((e) => e.name === v.event?.name && e.event_date === v.event.date)
      ? saveCommitment({ name: v.event.name, distance: null, personal_goal: null, event_date: v.event.date })
      : null,
    ...v.supplements
      .filter((s) => !have.has(s.name))
      .map((s) =>
        saveSupplement({
          name: s.name,
          dosage: s.dosage,
          notes: null,
          start_date: v.today,
          end_date: null,
          weekdays: [0, 1, 2, 3, 4, 5, 6],
          active: true,
          scheduleFrom: null,
        }),
      ),
  ]);
  await saveWeight({ ...(weights.data?.[0] ? { id: weights.data[0].id } : {}), date: v.today, kg: v.kg });
  const goals = parseRunGoals(meta["run_goals"]).filter((g) => g.week_start !== v.weekStart);
  fail(
    (
      await supabase.auth.updateUser({
        data: {
          full_name: v.name,
          nickname: v.nickname,
          birth_date: v.birth,
          onboarded: true,
          ...(v.km ? { run_goals: [...goals, { week_start: v.weekStart, km: v.km }] } : {}),
        },
      })
    ).error,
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

// ---------- Suplementação ----------

/** Grava a programação a partir de um dia; os dias anteriores mantêm a programação que tinham. */
export async function saveSchedule(v: { supplementId: string; validFrom: string; weekdays: number[]; active: boolean }): Promise<void> {
  fail(
    (
      await supabase
        .from("supplement_schedules")
        .upsert(
          { supplement_id: v.supplementId, valid_from: v.validFrom, weekdays: v.weekdays, active: v.active },
          { onConflict: "supplement_id,valid_from" },
        )
    ).error,
  );
}
export async function saveSupplement(v: {
  id?: string;
  name: string;
  dosage: string | null;
  notes: string | null;
  start_date: string;
  end_date: string | null;
  weekdays: number[];
  active: boolean;
  /** Dia a partir do qual a nova programação vale; nulo quando os dias não mudaram. */
  scheduleFrom: string | null;
}): Promise<void> {
  const row = { name: v.name, dosage: v.dosage, notes: v.notes, start_date: v.start_date, end_date: v.end_date };
  if (v.id) {
    fail((await supabase.from("supplements").update(row).eq("id", v.id)).error);
    if (v.scheduleFrom) await saveSchedule({ supplementId: v.id, validFrom: v.scheduleFrom, weekdays: v.weekdays, active: v.active });
    return;
  }
  const { data, error } = await supabase.from("supplements").insert(row).select("id").single();
  fail(error);
  if (!data) throw new Error("Não foi possível criar o suplemento.");
  await saveSchedule({ supplementId: data.id, validFrom: v.start_date, weekdays: v.weekdays, active: true });
}
/** Excluir só marca o dia: o suplemento para de gerar doses e o histórico continua guardado. */
export async function deleteSupplement(v: { id: string; today: string }): Promise<void> {
  fail((await supabase.from("supplements").update({ deleted_on: v.today }).eq("id", v.id)).error);
}
/** Um registro por suplemento e dia; status nulo desfaz o registro. */
export async function setDose(v: { supplementId: string; date: string; status: "taken" | "missed" | null }): Promise<void> {
  if (!v.status) {
    fail((await supabase.from("supplement_logs").delete().eq("supplement_id", v.supplementId).eq("log_date", v.date)).error);
    return;
  }
  fail(
    (
      await supabase
        .from("supplement_logs")
        .upsert(
          { supplement_id: v.supplementId, log_date: v.date, status: v.status, confirmed_at: new Date().toISOString() },
          { onConflict: "supplement_id,log_date" },
        )
    ).error,
  );
}

// ---------- Alimentação ----------

/** Marca vários suplementos como tomados de uma vez (grava tudo ou nada). */
export async function takeDoses(v: { supplementIds: string[]; date: string }): Promise<void> {
  const confirmed_at = new Date().toISOString();
  const rows = v.supplementIds.map((supplement_id) => ({ supplement_id, log_date: v.date, status: "taken", confirmed_at }));
  fail((await supabase.from("supplement_logs").upsert(rows, { onConflict: "supplement_id,log_date" })).error);
}
export async function setMeal(v: { date: string; meal: MealKey; status: MealStatus | null; note: string | null }): Promise<void> {
  if (!v.status && !v.note) {
    fail((await supabase.from("meal_logs").delete().eq("log_date", v.date).eq("meal", v.meal)).error);
    return;
  }
  fail(
    (
      await supabase
        .from("meal_logs")
        .upsert(
          { log_date: v.date, meal: v.meal, status: v.status, note: v.note, updated_at: new Date().toISOString() },
          { onConflict: "user_id,log_date,meal" },
        )
    ).error,
  );
}
/** Grava as metas a partir da semana informada (segunda-feira); as semanas anteriores mantêm as que tinham. */
export async function saveMealGoals(v: MealGoals): Promise<void> {
  fail((await supabase.from("meal_goals").upsert({ ...v, updated_at: new Date().toISOString() }, { onConflict: "user_id,week_start" })).error);
}
