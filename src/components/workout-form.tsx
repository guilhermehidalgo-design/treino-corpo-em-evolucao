import { Link } from "@tanstack/react-router";
import { PlusCircle, TrendingUp, X } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { useAction, useHistory } from "@/hooks/use-app-data";
import { isStagnant, sessionMetrics, type Session } from "@/lib/calc";
import { saveWorkout } from "@/lib/data";
import { exKey } from "@/lib/derive";
import { dayStr, fmtDayLong, fmtNum, parseDay, parseDecimal, splitTemplateName, todayStr } from "@/lib/format";
import { btnPrimary, Card, DeltaBadge, fieldCls, iconBtn, PageHeader } from "./mt";

export interface FormSet {
  reps: string;
  weight: string;
}
export interface FormExercise {
  exercise_id: string | null;
  name: string;
  sets: FormSet[];
}
export interface FormState {
  date: string;
  /** Hora em que o treino começou a ser preenchido (novo treino). */
  startedAt?: string;
  exercises: FormExercise[];
}

/** "Última vez: 10 / 10 / 8 reps • 25 kg" */
export function lastPerformanceLine(s: Session): string {
  const reps = s.sets.map((x) => x.reps).join(" / ");
  const weights = s.sets.map((x) => x.weight);
  const same = weights.every((w) => w === weights[0]);
  const kg = same ? fmtNum(weights[0] ?? 0) : weights.map((w) => fmtNum(w)).join(" / ");
  return `Última vez: ${reps} reps • ${kg} kg`;
}

function performedAtFor(date: string, original?: string, startedAt?: string): string {
  const d = parseDay(date);
  // Hora de início do treino: a original ao editar; num treino novo de hoje, quando começou a ser preenchido.
  const t = original ? new Date(original) : date === todayStr() ? (startedAt && dayStr(new Date(startedAt)) === date ? new Date(startedAt) : new Date()) : null;
  if (t) d.setHours(t.getHours(), t.getMinutes(), t.getSeconds());
  else d.setHours(12);
  return d.toISOString();
}

export function WorkoutForm({
  title,
  templateName,
  templateId,
  workoutId,
  performedAt,
  initial,
  onChange,
  onSaved,
}: {
  title: string;
  templateName: string;
  templateId: string | null;
  workoutId?: string;
  performedAt?: string;
  initial: FormState;
  onChange?: (s: FormState) => void;
  onSaved: (id: string) => void;
}) {
  const [state, setState] = useState(initial);
  const history = useHistory();
  const save = useAction(saveWorkout, ["workouts"], { onDone: onSaved });
  const [main, sub] = splitTemplateName(templateName);

  const update = (next: FormState) => {
    setState(next);
    onChange?.(next);
  };
  const setExercise = (i: number, fn: (e: FormExercise) => FormExercise) =>
    update({ ...state, exercises: state.exercises.map((e, j) => (j === i ? fn(e) : e)) });

  const submit = () => {
    const exercises = [];
    let total = 0;
    for (const [i, e] of state.exercises.entries()) {
      const sets = [];
      for (const [j, s] of e.sets.entries()) {
        if (!s.reps.trim() && !s.weight.trim()) continue;
        const reps = parseDecimal(s.reps);
        const weight = parseDecimal(s.weight);
        if (reps === null || !Number.isInteger(reps) || reps <= 0 || weight === null || weight < 0) {
          toast.error(`Preencha repetições e peso da série ${j + 1} de ${e.name}.`);
          return;
        }
        sets.push({ reps, weight_kg: weight });
      }
      total += sets.length;
      exercises.push({ exercise_id: e.exercise_id, exercise_name: e.name, position: i, sets });
    }
    if (total === 0) return void toast.error("Preencha ao menos uma série para salvar o treino.");
    if (!state.date) return void toast.error("Informe a data do treino.");
    save.mutate({
      id: workoutId ?? null,
      templateId,
      templateName,
      date: state.date,
      performedAt: performedAtFor(state.date, performedAt, state.startedAt),
      exercises,
    });
  };

  return (
    <div className="pb-28">
      <PageHeader title={title} />
      <label className="label-caps relative inline-flex items-center gap-2">
        {state.date ? fmtDayLong(state.date) : "Escolher data"}
        <span className="text-primary normal-case">alterar</span>
        <input
          type="date"
          aria-label="Data do treino"
          className="absolute inset-0 size-full opacity-0"
          value={state.date}
          max={todayStr()}
          onChange={(e) => update({ ...state, date: e.target.value })}
        />
      </label>
      <h2 className="mt-2 text-4xl font-extrabold tracking-tight">{main}</h2>
      {sub ? <p className="mt-1 text-lg text-muted-foreground">{sub}</p> : null}

      <div className="mt-6 space-y-4">
        {state.exercises.map((e, i) => (
          <ExerciseCard
            key={i}
            exercise={e}
            sessions={history.get(exKey({ exercise_id: e.exercise_id, exercise_name: e.name }))?.sessions ?? []}
            workoutId={workoutId}
            onChange={(fn) => setExercise(i, fn)}
          />
        ))}
      </div>

      <div className="fixed inset-x-0 bottom-0 z-40 bg-linear-to-t from-background via-background to-transparent pt-6">
        <div className="safe-bottom mx-auto max-w-md px-5">
          <button type="button" className={btnPrimary} disabled={save.isPending} onClick={submit}>
            {save.isPending ? "Salvando…" : workoutId ? "Salvar alterações" : "Finalizar treino"}
          </button>
        </div>
      </div>
    </div>
  );
}

function ExerciseCard({
  exercise,
  sessions,
  workoutId,
  onChange,
}: {
  exercise: FormExercise;
  sessions: Session[];
  workoutId: string | undefined;
  onChange: (fn: (e: FormExercise) => FormExercise) => void;
}) {
  // Referência = treinos anteriores a este (ao editar um treino antigo, só os que vieram antes dele).
  const ref = useMemo(() => {
    const i = workoutId ? sessions.findIndex((s) => s.workoutId === workoutId) : -1;
    const before = i >= 0 ? sessions.slice(0, i) : sessions;
    const last = before[before.length - 1];
    let record: number | null = null;
    for (const s of before) {
      const m = sessionMetrics(s.sets);
      if (m && (record === null || m.maxLoad > record)) record = m.maxLoad;
    }
    return { last, record, stagnant: isStagnant(before) };
  }, [sessions, workoutId]);

  const n = exercise.sets.length;
  const setField = (j: number, k: keyof FormSet, v: string) =>
    onChange((e) => ({ ...e, sets: e.sets.map((s, x) => (x === j ? { ...s, [k]: v } : s)) }));
  const addSets = (count: number) =>
    onChange((e) => ({ ...e, sets: [...e.sets, ...Array.from({ length: count }, () => ({ reps: "", weight: "" }))] }));

  return (
    <Card>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
        <h3 className="text-xl font-bold">{exercise.name}</h3>
        <DeltaBadge tone={n > 0 ? "up" : "flat"}>{n === 1 ? "1 série" : `${n} séries`}</DeltaBadge>
      </div>

      <div className="mt-2 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 text-sm text-muted-foreground">
        <div className="min-w-0">
          <p>{ref.last ? lastPerformanceLine(ref.last) : "Primeiro registro deste exercício"}</p>
          {ref.record !== null ? (
            <p className="text-subtle">
              Recorde: {fmtNum(ref.record)} kg{ref.stagnant ? " • Sem progresso há 4 treinos" : ""}
            </p>
          ) : null}
        </div>
        {ref.last ? (
          <Link
            to="/progressao"
            search={{ exercicio: exKey({ exercise_id: exercise.exercise_id, exercise_name: exercise.name }) }}
            aria-label={`Ver progressão de ${exercise.name}`}
            className={iconBtn}
          >
            <TrendingUp className="size-5" strokeWidth={1.75} />
          </Link>
        ) : null}
      </div>

      {n === 0 ? (
        <div className="mt-4">
          <p className="mb-2 text-sm text-muted-foreground">Quantas séries você fez?</p>
          <div className="grid grid-cols-5 gap-2">
            {[1, 2, 3, 4, 5].map((c) => (
              <button
                key={c}
                type="button"
                aria-label={`${c} ${c === 1 ? "série" : "séries"}`}
                className="h-12 rounded-xl bg-secondary text-lg font-semibold active:bg-input"
                onClick={() => addSets(c)}
              >
                {c}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <>
          {exercise.sets.map((s, j) => (
            <div key={j} className="mt-4">
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold tracking-wide text-primary">SÉRIE {String(j + 1).padStart(2, "0")}</p>
                <button
                  type="button"
                  aria-label={`Remover série ${j + 1}`}
                  className="-my-2 -mr-2 flex size-10 items-center justify-center text-subtle"
                  onClick={() => onChange((e) => ({ ...e, sets: e.sets.filter((_, x) => x !== j) }))}
                >
                  <X className="size-4" />
                </button>
              </div>
              <div className="mt-1 grid grid-cols-2 gap-3">
                <label className="block min-w-0">
                  <span className="mb-1.5 block text-sm text-muted-foreground">Repetições</span>
                  <input
                    className={`${fieldCls} text-2xl`}
                    inputMode="numeric"
                    placeholder="0"
                    value={s.reps}
                    onChange={(ev) => setField(j, "reps", ev.target.value.replace(/\D/g, "").slice(0, 3))}
                  />
                </label>
                <label className="block min-w-0">
                  <span className="mb-1.5 block text-sm text-muted-foreground">Peso (kg)</span>
                  <input
                    className={`${fieldCls} text-2xl`}
                    inputMode="decimal"
                    placeholder="0"
                    value={s.weight}
                    onChange={(ev) => setField(j, "weight", ev.target.value.replace(/[^\d.,]/g, "").slice(0, 7))}
                  />
                </label>
              </div>
            </div>
          ))}
          <button
            type="button"
            className="mt-4 flex min-h-11 items-center gap-2 text-base font-semibold text-primary"
            onClick={() => addSets(1)}
          >
            <PlusCircle className="size-5" strokeWidth={1.75} />
            Adicionar série
          </button>
        </>
      )}
    </Card>
  );
}
