import { Link } from "@tanstack/react-router";
import { Check, ChevronRight, X } from "lucide-react";
import { useState, type ReactNode } from "react";
import {
  useMealData,
  useSetDose,
  useSetMeal,
  useSupplementData,
  useTakeDoses,
} from "@/hooks/use-app-data";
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
import type { Supplement } from "@/lib/data";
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
  action,
}: {
  to: "/alimentacao" | "/suplementacao";
  title: string;
  done: number;
  total: number;
  /** Fica no lugar da seta. */
  action?: ReactNode;
}) {
  return (
    <div className="flex items-center gap-2">
      <Link to={to} className="-m-2 flex min-w-0 flex-1 items-center gap-2 rounded-xl p-2">
        <span className={cn("card-title truncate", total > 0 && done === total && "text-primary")}>
          {title}
        </span>
        {total > 0 ? (
          <span className="shrink-0 text-sm text-muted-foreground tabular-nums">
            <span className="font-bold text-primary">{done}</span> de {total}
          </span>
        ) : null}
        {action ? null : <ChevronRight className="ml-auto size-4 shrink-0 text-muted-foreground" />}
      </Link>
      {action}
    </div>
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
      <CardHead to="/alimentacao" title="Alimentação" done={done} total={MEALS.length} />
      <div className="mt-3 grid grid-cols-2 gap-1.5">
        {MEALS.map((m) => (
          <MealButton key={m} date={today} meal={m} log={index.get(`${today}|${m}`)} />
        ))}
      </div>
      {goal > 0 ? (
        <p className="mt-2.5 text-xs text-muted-foreground">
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
  const act = useSetMeal();
  const status = log?.status ?? null;
  const pick = (st: MealStatus | null) => {
    setOpen(false);
    if (st !== status) act.mutate({ date, meal, status: st, note: log?.note ?? null });
  };
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex min-h-12 min-w-0 items-center gap-2 rounded-xl bg-secondary px-2.5 text-left"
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
                "flex min-h-12 items-center gap-3 rounded-xl px-4 text-left font-semibold",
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
  const all = useTakeDoses();
  const today = todayStr();
  const doses = dosesForDay(supplements, versions, index, today, today);
  const s = summarizeDoses(doses);
  const pending = doses.filter((d) => d.status === "pending");
  const takeAll = () =>
    all.mutate({ supplementIds: pending.map((d) => d.supplement.id), date: today });
  return (
    <Card className={s.total > 0 ? "pb-2" : undefined}>
      <CardHead
        to="/suplementacao"
        title="Suplementação"
        done={s.taken}
        total={s.total}
        action={
          pending.length > 1 ? (
            <button
              type="button"
              onClick={takeAll}
              className="-my-2 -mr-2 min-h-10 shrink-0 px-2 text-sm font-semibold text-primary"
            >
              Marcar todos
            </button>
          ) : undefined
        }
      />
      {s.total === 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">
          {supplements.some((x) => !x.deleted_on)
            ? "Nenhum suplemento programado para hoje."
            : "Cadastre seus suplementos para marcar por aqui."}
        </p>
      ) : (
        <div className={cn("mt-2 grid gap-x-2", doses.length > 1 && "grid-cols-2")}>
          {doses.map((d) => (
            <DoseButton key={d.supplement.id} dose={d} date={today} />
          ))}
        </div>
      )}
    </Card>
  );
}

/** Um toque marca como tomado; outro toque desfaz. Só o check fica verde. */
function DoseButton({ dose, date }: { dose: Dose<Supplement>; date: string }) {
  const act = useSetDose();
  const { status, supplement } = dose;
  const taken = status === "taken";
  return (
    <button
      type="button"
      aria-pressed={taken}
      onClick={() =>
        act.mutate({ supplementId: supplement.id, date, status: taken ? null : "taken" })
      }
      className="flex min-h-12 min-w-0 items-center gap-2.5 text-left"
    >
      <span
        aria-hidden
        className={cn(
          "flex size-6 shrink-0 items-center justify-center rounded-full",
          taken ? "bg-primary text-primary-foreground" : "ring-[1.5px] ring-subtle ring-inset",
        )}
      >
        {taken ? (
          <Check className="size-4 animate-pop" strokeWidth={3} />
        ) : status === "missed" ? (
          <X className="size-3.5 text-muted-foreground" strokeWidth={2.5} />
        ) : null}
      </span>
      <span className="min-w-0">
        <span className="block truncate text-sm font-semibold">{supplement.name}</span>
        {supplement.dosage || status === "missed" ? (
          <span className="block truncate text-xs text-muted-foreground">
            {status === "missed" ? "Não tomado" : supplement.dosage}
          </span>
        ) : null}
      </span>
    </button>
  );
}
