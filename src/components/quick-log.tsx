import { Link } from "@tanstack/react-router";
import { Check, ChevronRight, X } from "lucide-react";
import { useState } from "react";
import { useAction, useMealData, useSupplementData } from "@/hooks/use-app-data";
import {
  dosesForDay,
  MEAL_LABELS,
  MEAL_STATUS_LABELS,
  MEAL_STATUS_SHORT,
  MEAL_STATUS_TONE,
  MEAL_STATUSES,
  mealGoalProgress,
  mealGoalsForWeek,
  MEALS,
  summarizeDoses,
  type Dose,
  type MealKey,
  type MealLog,
  type MealStatus,
} from "@/lib/calc";
import { setDose, setMeal, takeDoses, type Supplement } from "@/lib/data";
import { todayStr } from "@/lib/format";
import { cn } from "@/lib/utils";
import { FormDialog } from "./dialogs";
import { Card } from "./mt";
import { TONE_CLS, ToneDot } from "./tone-calendar";

/** Registro rápido do dia, direto no Início: refeições e suplementos sem trocar de tela. */

function CardHead({
  to,
  title,
  done,
  total,
}: {
  to: "/alimentacao" | "/suplementacao";
  title: string;
  done: number;
  total: number;
}) {
  return (
    <Link
      to={to}
      className="-m-2 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl p-2"
    >
      <span className={cn("card-title", total > 0 && done === total && "text-primary")}>
        {title}
      </span>
      <span className="flex items-center gap-1 text-sm text-muted-foreground tabular-nums">
        {total > 0 ? (
          <span>
            <span className="font-bold text-primary">{done}</span> de {total}
          </span>
        ) : null}
        <ChevronRight className="size-4" />
      </span>
    </Link>
  );
}

export function MealToday() {
  const { index, logs, goals } = useMealData();
  const today = todayStr();
  const done = MEALS.filter((m) => index.get(`${today}|${m}`)?.status).length;
  const g = mealGoalsForWeek(goals, today);
  const p = g ? mealGoalProgress(logs, g, today) : null;
  const goal = p ? MEALS.reduce((a, m) => a + p[m].goal, 0) : 0;
  const reached = p ? MEALS.reduce((a, m) => a + Math.min(p[m].done, p[m].goal), 0) : 0;
  return (
    <Card>
      <CardHead to="/alimentacao" title="Alimentação de hoje" done={done} total={MEALS.length} />
      <div className="mt-4 grid grid-cols-2 gap-2">
        {MEALS.map((m) => (
          <MealButton key={m} date={today} meal={m} log={index.get(`${today}|${m}`)} />
        ))}
      </div>
      {goal > 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">
          Meta da semana: <span className="font-semibold text-primary">{reached}</span> de {goal}{" "}
          refeições corretas
        </p>
      ) : null}
    </Card>
  );
}

/** Um toque abre a pergunta; o segundo salva e fecha. */
function MealButton({
  date,
  meal,
  log,
}: {
  date: string;
  meal: MealKey;
  log: MealLog | undefined;
}) {
  const [open, setOpen] = useState(false);
  const act = useAction(setMeal, ["meals"]);
  // Mostra a escolha na hora; se a gravação falhar, volta ao que está salvo.
  const status = act.isPending && act.variables ? act.variables.status : (log?.status ?? null);
  const pick = (st: MealStatus | null) => {
    setOpen(false);
    if (st !== status) act.mutate({ date, meal, status: st, note: log?.note ?? null });
  };
  return (
    <>
      <button
        type="button"
        disabled={act.isPending}
        onClick={() => setOpen(true)}
        className="flex min-h-14 min-w-0 items-center gap-2.5 rounded-xl bg-secondary px-3 text-left"
      >
        {status ? (
          <ToneDot key={status} tone={MEAL_STATUS_TONE[status]} className="animate-pop" />
        ) : (
          <span
            aria-hidden
            className="size-3 shrink-0 rounded-full ring-1 ring-subtle ring-inset"
          />
        )}
        <span className="min-w-0">
          <span className="block truncate text-sm font-semibold">{MEAL_LABELS[meal]}</span>
          <span className="block truncate text-xs text-muted-foreground">
            {status ? MEAL_STATUS_SHORT[status] : "Marcar"}
          </span>
        </span>
      </button>
      <FormDialog
        open={open}
        onOpenChange={setOpen}
        title={MEAL_LABELS[meal]}
        description="Como foi essa refeição?"
      >
        <div className="grid gap-2">
          {MEAL_STATUSES.map((st) => (
            <button
              key={st}
              type="button"
              aria-pressed={status === st}
              onClick={() => pick(st)}
              className={cn(
                "flex min-h-14 items-center gap-3 rounded-xl px-4 text-left font-semibold",
                status === st ? TONE_CLS[MEAL_STATUS_TONE[st]] : "bg-secondary",
              )}
            >
              {status === st ? (
                <Check className="size-4 shrink-0" strokeWidth={2.5} />
              ) : (
                <ToneDot tone={MEAL_STATUS_TONE[st]} />
              )}
              {MEAL_STATUS_LABELS[st]}
            </button>
          ))}
          {status ? (
            <button
              type="button"
              onClick={() => pick(null)}
              className="min-h-11 text-sm font-semibold text-muted-foreground"
            >
              Desmarcar
            </button>
          ) : null}
        </div>
      </FormDialog>
    </>
  );
}

export function SupplementToday() {
  const { supplements, versions, index } = useSupplementData();
  const all = useAction(takeDoses, ["doses"]);
  const today = todayStr();
  const doses = dosesForDay(supplements, versions, index, today, today);
  const s = summarizeDoses(doses);
  const pending = doses.filter((d) => d.status === "pending");
  return (
    <Card>
      <CardHead to="/suplementacao" title="Suplementação de hoje" done={s.taken} total={s.total} />
      {s.total === 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">
          {supplements.some((x) => !x.deleted_on)
            ? "Nenhum suplemento programado para hoje."
            : "Cadastre seus suplementos para marcar por aqui."}
        </p>
      ) : (
        <div className="mt-4 grid grid-cols-2 gap-2">
          {doses.map((d) => (
            <DoseButton key={d.supplement.id} dose={d} date={today} saving={all.isPending} />
          ))}
        </div>
      )}
      {pending.length > 1 ? (
        <button
          type="button"
          disabled={all.isPending}
          onClick={() =>
            all.mutate({ supplementIds: pending.map((d) => d.supplement.id), date: today })
          }
          className="mt-2 min-h-11 w-full rounded-xl bg-primary-soft text-sm font-semibold text-primary disabled:opacity-50"
        >
          Tomei todos
        </button>
      ) : null}
    </Card>
  );
}

/** Um toque marca como tomado; outro toque desfaz. */
function DoseButton({
  dose,
  date,
  saving,
}: {
  dose: Dose<Supplement>;
  date: string;
  saving: boolean;
}) {
  const act = useAction(setDose, ["doses"]);
  const status =
    act.isPending && act.variables
      ? (act.variables.status ?? "pending")
      : saving && dose.status === "pending"
        ? "taken"
        : dose.status;
  const taken = status === "taken";
  return (
    <button
      type="button"
      aria-pressed={taken}
      disabled={act.isPending || saving}
      onClick={() =>
        act.mutate({ supplementId: dose.supplement.id, date, status: taken ? null : "taken" })
      }
      className={cn(
        "flex min-h-14 min-w-0 items-center gap-2.5 rounded-xl px-3 text-left transition-colors duration-200 last:odd:col-span-2",
        taken ? "bg-primary-soft" : "bg-secondary",
      )}
    >
      <span
        aria-hidden
        className={cn(
          "flex size-5 shrink-0 items-center justify-center rounded-full",
          taken ? "bg-primary text-primary-foreground" : "ring-1 ring-subtle ring-inset",
        )}
      >
        {taken ? (
          <Check className="size-3.5 animate-pop" strokeWidth={3} />
        ) : status === "missed" ? (
          <X className="size-3 text-muted-foreground" strokeWidth={2.5} />
        ) : null}
      </span>
      <span className="min-w-0">
        <span className="block truncate text-sm font-semibold">{dose.supplement.name}</span>
        <span className="block truncate text-xs text-muted-foreground">
          {taken
            ? "Tomado"
            : status === "missed"
              ? "Não tomado"
              : dose.supplement.dosage || "Marcar"}
        </span>
      </span>
    </button>
  );
}
