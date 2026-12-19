import { Link } from "@tanstack/react-router";
import { Check, Minus, Plus, TrendingUp, X } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { useAction, useHistory } from "@/hooks/use-app-data";
import { isStagnant, sessionMetrics, type Session } from "@/lib/calc";
import { saveWorkout } from "@/lib/data";
import { exKey } from "@/lib/derive";
import { dayStr, fmtDayLong, fmtNum, parseDay, splitTemplateName, todayStr } from "@/lib/format";
import { addSets, countSets, isBlank, readSet, toggleSet, type FormSet } from "@/lib/sets";
import { cn } from "@/lib/utils";
import { FormDialog } from "./dialogs";
import { btnPrimary, btnSecondary, Card, DeltaBadge, iconBtn, PageHeader } from "./mt";
import { RestTimer, useRest } from "./rest-timer";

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
  if (weights.every((w) => w === 0)) return `Última vez: ${reps} reps`;
  const same = weights.every((w) => w === weights[0]);
  const kg = same ? fmtNum(weights[0] ?? 0) : weights.map((w) => fmtNum(w)).join(" / ");
  return `Última vez: ${reps} reps • ${kg} kg`;
}

function performedAtFor(date: string, original?: string, startedAt?: string): string {
  const d = parseDay(date);
  // Hora de início do treino: a original ao editar; num treino novo de hoje, quando começou a ser preenchido.
  const t = original
    ? new Date(original)
    : date === todayStr()
      ? startedAt && dayStr(new Date(startedAt)) === date
        ? new Date(startedAt)
        : new Date()
      : null;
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
  // No treino novo cada série é marcada quando termina; ao corrigir um treino salvo, todas já contam.
  const marking = !workoutId;
  const rest = useRest();
  const [asking, setAsking] = useState(false);
  const count = countSets(state.exercises);

  const update = (next: FormState) => {
    setState(next);
    onChange?.(next);
  };
  const setExercise = (i: number, fn: (e: FormExercise) => FormExercise) =>
    update({ ...state, exercises: state.exercises.map((e, j) => (j === i ? fn(e) : e)) });

  const submit = (which?: "all" | "done") => {
    // Sobrou série sem marcar: pergunta uma vez se elas também foram feitas.
    if (marking && !which && count.open > 0) return setAsking(true);
    setAsking(false);
    const exercises = [];
    let total = 0;
    for (const [i, e] of state.exercises.entries()) {
      const sets = [];
      for (const [j, s] of e.sets.entries()) {
        if (isBlank(s) || (marking && which === "done" && !s.done)) continue;
        const set = readSet(s);
        if (!set)
          return void toast.error(`Confira as repetições e o peso da série ${j + 1} de ${e.name}.`);
        sets.push(set);
      }
      total += sets.length;
      exercises.push({ exercise_id: e.exercise_id, exercise_name: e.name, position: i, sets });
    }
    if (total === 0) return void toast.error("Preencha ao menos uma série para salvar o treino.");
    if (!state.date) return void toast.error("Informe a data do treino.");
    rest.stop();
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
    <div className={rest.end ? "pb-44" : "pb-28"}>
      <PageHeader title={title} />
      <h2 className="text-3xl font-extrabold tracking-tight">{main}</h2>
      {sub ? <p className="mt-1 text-lg text-muted-foreground">{sub}</p> : null}
      <label className="relative mt-2 inline-flex items-center gap-2 text-muted-foreground">
        {state.date ? fmtDayLong(state.date) : "Escolher data"}
        <span className="font-semibold text-primary">alterar</span>
        <input
          type="date"
          aria-label="Data do treino"
          className="absolute inset-0 size-full opacity-0"
          value={state.date}
          max={todayStr()}
          onChange={(e) => update({ ...state, date: e.target.value })}
        />
      </label>

      <div className="mt-4 space-y-3">
        {state.exercises.map((e, i) => (
          <ExerciseCard
            key={i}
            exercise={e}
            sessions={
              history.get(exKey({ exercise_id: e.exercise_id, exercise_name: e.name }))?.sessions ??
              []
            }
            workoutId={workoutId}
            onChange={(fn) => setExercise(i, fn)}
            onDone={rest.start}
          />
        ))}
      </div>

      <div className="fixed inset-x-0 bottom-0 z-40 bg-linear-to-t from-background via-background to-transparent pt-6">
        <div className="safe-bottom mx-auto max-w-xl px-4">
          {marking && rest.end ? <RestTimer rest={rest} /> : null}
          <button
            type="button"
            className={btnPrimary}
            disabled={save.isPending}
            onClick={() => submit()}
          >
            {save.isPending ? "Salvando…" : workoutId ? "Salvar alterações" : "Finalizar treino"}
          </button>
        </div>
      </div>

      <FormDialog
        open={asking}
        onOpenChange={setAsking}
        title={count.open === 1 ? "1 série sem marcar" : `${count.open} séries sem marcar`}
        description="Escolha se as séries sem marcar também foram feitas."
      >
        <div className="space-y-2">
          <button type="button" className={btnPrimary} onClick={() => submit("all")}>
            Fiz todas
          </button>
          {count.done > 0 ? (
            <button type="button" className={btnSecondary} onClick={() => submit("done")}>
              {count.done === 1 ? "Salvar só a marcada" : `Salvar só as ${count.done} marcadas`}
            </button>
          ) : null}
          <button type="button" className={btnSecondary} onClick={() => setAsking(false)}>
            Continuar treinando
          </button>
        </div>
      </FormDialog>
    </div>
  );
}

const setInput =
  "h-12 w-full min-w-0 rounded-xl bg-secondary text-center text-xl font-bold tabular-nums outline-hidden placeholder:font-normal placeholder:text-muted-foreground/50 focus-visible:ring-2 focus-visible:ring-primary";

function ExerciseCard({
  exercise,
  sessions,
  workoutId,
  onChange,
  onDone,
}: {
  exercise: FormExercise;
  sessions: Session[];
  workoutId: string | undefined;
  onChange: (fn: (e: FormExercise) => FormExercise) => void;
  /** Uma série acabou de ser marcada como feita. */
  onDone: () => void;
}) {
  const marking = !workoutId;
  const repsInputs = useRef<(HTMLInputElement | null)[]>([]);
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
  const done = exercise.sets.filter((s) => s.done).length;
  const setSets = (fn: (sets: FormSet[]) => FormSet[]) =>
    onChange((e) => ({ ...e, sets: fn(e.sets) }));
  const setField = (j: number, patch: Partial<FormSet>) =>
    setSets((sets) => sets.map((s, x) => (x === j ? { ...s, ...patch } : s)));
  const mark = (j: number) => {
    const s = exercise.sets[j];
    if (!s) return;
    if (!s.done && !readSet(s)) return repsInputs.current[j]?.focus();
    setSets((sets) => toggleSet(sets, j));
    if (!s.done) onDone();
  };

  return (
    <Card>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <h3 className="text-lg leading-tight font-bold">{exercise.name}</h3>
        <DeltaBadge tone={(marking ? done : n) > 0 ? "up" : "flat"}>
          {marking && n > 0 ? `${done} de ${n}` : n === 1 ? "1 série" : `${n} séries`}
        </DeltaBadge>
      </div>

      <div className="mt-1 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 text-sm text-muted-foreground">
        <div className="min-w-0">
          <p>{ref.last ? lastPerformanceLine(ref.last) : "Primeiro registro"}</p>
          {ref.record ? (
            <p className="text-subtle">
              Recorde: {fmtNum(ref.record)} kg{ref.stagnant ? " • Sem progresso há 4 treinos" : ""}
            </p>
          ) : null}
        </div>
        {ref.last ? (
          <Link
            to="/progressao"
            search={{
              exercicio: exKey({ exercise_id: exercise.exercise_id, exercise_name: exercise.name }),
            }}
            aria-label={`Ver progressão de ${exercise.name}`}
            className={cn(iconBtn, "-mr-2")}
          >
            <TrendingUp className="size-5" strokeWidth={1.75} />
          </Link>
        ) : null}
      </div>

      {n === 0 ? (
        <div className="mt-3">
          <p className="mb-2 text-sm text-muted-foreground">Quantas séries?</p>
          <div className="grid grid-cols-5 gap-2">
            {[1, 2, 3, 4, 5].map((c) => (
              <button
                key={c}
                type="button"
                aria-label={`${c} ${c === 1 ? "série" : "séries"}`}
                className="h-12 rounded-xl bg-secondary text-lg font-semibold active:bg-input"
                onClick={() => setSets((sets) => addSets(sets, c))}
              >
                {c}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <>
          <div className="mt-3 grid grid-cols-[1.25rem_minmax(0,1fr)_minmax(0,1fr)_3rem] items-center gap-2">
            <span />
            <span className="text-center text-xs text-muted-foreground">Repetições</span>
            <span className="text-center text-xs text-muted-foreground">Peso (kg)</span>
            <span />
            {exercise.sets.map((s, j) => (
              <div key={j} className="contents">
                <span
                  className={cn(
                    "text-center text-sm font-semibold",
                    s.done ? "text-primary" : "text-muted-foreground",
                  )}
                >
                  {j + 1}
                </span>
                <input
                  ref={(el) => {
                    repsInputs.current[j] = el;
                  }}
                  className={cn(setInput, s.done && "bg-primary-soft")}
                  aria-label={`Repetições da série ${j + 1}`}
                  inputMode="numeric"
                  placeholder="0"
                  value={s.reps}
                  onFocus={(ev) => ev.target.select()}
                  onChange={(ev) =>
                    setField(j, { reps: ev.target.value.replace(/\D/g, "").slice(0, 3) })
                  }
                />
                <input
                  className={cn(setInput, s.done && "bg-primary-soft")}
                  aria-label={`Peso em kg da série ${j + 1}`}
                  inputMode="decimal"
                  placeholder="0"
                  value={s.weight}
                  onFocus={(ev) => ev.target.select()}
                  onChange={(ev) =>
                    setField(j, { weight: ev.target.value.replace(/[^\d.,]/g, "").slice(0, 7) })
                  }
                />
                {marking ? (
                  <button
                    type="button"
                    aria-label={`Série ${j + 1} feita`}
                    aria-pressed={!!s.done}
                    className={cn(
                      "flex size-12 items-center justify-center rounded-xl",
                      s.done
                        ? "bg-primary text-primary-foreground"
                        : "bg-secondary text-muted-foreground active:bg-input",
                    )}
                    onClick={() => mark(j)}
                  >
                    <Check
                      key={String(!!s.done)}
                      className={cn("size-6", s.done && "animate-pop")}
                      strokeWidth={s.done ? 3 : 2}
                    />
                  </button>
                ) : (
                  <button
                    type="button"
                    aria-label={`Remover série ${j + 1}`}
                    className="flex size-12 items-center justify-center text-subtle"
                    onClick={() => setSets((sets) => sets.filter((_, x) => x !== j))}
                  >
                    <X className="size-5" />
                  </button>
                )}
              </div>
            ))}
          </div>
          <div className="mt-1 -mb-2 flex justify-between text-sm font-semibold">
            <button
              type="button"
              className="flex min-h-11 items-center gap-1.5 pr-3 text-primary"
              onClick={() => setSets((sets) => addSets(sets, 1))}
            >
              <Plus className="size-4" strokeWidth={2.5} />
              Série
            </button>
            {marking ? (
              <button
                type="button"
                className="flex min-h-11 items-center gap-1.5 pl-3 text-muted-foreground"
                onClick={() => setSets((sets) => sets.slice(0, -1))}
              >
                <Minus className="size-4" strokeWidth={2.5} />
                Série
              </button>
            ) : null}
          </div>
        </>
      )}
    </Card>
  );
}
