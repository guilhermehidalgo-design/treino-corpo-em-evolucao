import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowDown, ArrowUp, CircleCheck, Minus, Pencil, Share2, Trash2, TrendingUp, Trophy } from "lucide-react";
import { useState } from "react";
import { ConfirmDialog } from "@/components/dialogs";
import { btnPrimary, btnSecondary, Card, DeltaBadge, EmptyState, iconBtn, PageHeader, Stat, toneOf } from "@/components/mt";
import { useAction, useHistory, useWorkouts } from "@/hooks/use-app-data";
import { deleteWorkout } from "@/lib/data";
import { exerciseInsight, workoutTotals } from "@/lib/derive";
import { fmtKg, fmtNum, fmtSigned, fmtTime, fmtWeekdayLong } from "@/lib/format";
import { pageHead } from "@/lib/head";
import { openShare } from "@/lib/share";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/historico/$treinoId")({
  validateSearch: (s: Record<string, unknown>): { resumo?: boolean } =>
    s["resumo"] === true || s["resumo"] === "true" ? { resumo: true } : {},
  head: () => pageHead("Treino", "Detalhes do treino: séries, cargas e comparação com a última vez."),
  component: Treino,
});

function Delta({ value, suffix }: { value: number; suffix: string }) {
  const tone = toneOf(value);
  const Icon = tone === "up" ? ArrowUp : tone === "down" ? ArrowDown : Minus;
  return (
    <DeltaBadge tone={tone}>
      <Icon className="size-3" />
      {fmtSigned(value, 1)} {suffix}
    </DeltaBadge>
  );
}

function Treino() {
  const { treinoId } = Route.useParams();
  const { resumo } = Route.useSearch();
  const navigate = Route.useNavigate();
  const w = useWorkouts().find((x) => x.id === treinoId);
  const history = useHistory();
  const [confirm, setConfirm] = useState(false);
  const del = useAction(deleteWorkout, ["workouts"], {
    success: "Treino excluído.",
    onDone: () => void navigate({ to: "/historico", replace: true }),
  });

  if (!w) {
    return (
      <div>
        <PageHeader title="Treino" />
        <EmptyState
          title="Treino não encontrado"
          text="Ele pode ter sido excluído."
          action={
            <Link to="/historico" className={btnSecondary}>
              Ver histórico
            </Link>
          }
        />
      </div>
    );
  }

  const totals = workoutTotals(w);
  const share = () => openShare({ kind: "workout", id: w.id });
  const done = w.exercises.filter((e) => e.sets.length > 0);
  const skipped = w.exercises.filter((e) => e.sets.length === 0);

  return (
    <div>
      <PageHeader
        title={resumo ? "Resumo do treino" : "Treino"}
        right={
          <button type="button" aria-label="Compartilhar treino" className={cn(iconBtn, "-mr-2")} onClick={share}>
            <Share2 className="size-5" strokeWidth={1.75} />
          </button>
        }
      />
      {resumo ? (
        <p className="mb-3 flex items-center gap-2 font-semibold text-primary">
          <CircleCheck className="size-5 animate-pop" strokeWidth={1.75} />
          Treino salvo no histórico
        </p>
      ) : null}
      <h2 className="text-3xl font-extrabold tracking-tight">{w.template_name}</h2>
      <p className="mt-1 text-muted-foreground first-letter:uppercase">
        {fmtWeekdayLong(w.workout_date)} • {fmtTime(w.performed_at)}
      </p>

      <div className="mt-4 grid grid-cols-3 gap-2">
        <Stat label="Exercícios" value={totals.exercises} />
        <Stat label="Séries" value={totals.sets} />
        <Stat label="Volume (kg)" value={fmtNum(totals.volume, 0)} />
      </div>

      <div className="mt-4 space-y-3">
        {done.map((e) => {
          const ins = exerciseInsight(history, w, e);
          return (
            <Card key={e.id}>
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
                <h3 className="text-xl font-bold">{e.exercise_name}</h3>
                {ins?.record ? (
                  <DeltaBadge>
                    <Trophy className="size-3" />
                    Recorde de carga
                  </DeltaBadge>
                ) : null}
              </div>
              <ul className="mt-3 space-y-1.5">
                {e.sets.map((s, i) => (
                  <li key={s.id} className="grid grid-cols-[4.5rem_minmax(0,1fr)] text-base">
                    <span className="text-muted-foreground">Série {i + 1}</span>
                    <span>
                      <span className="text-muted-foreground">— </span>
                      {s.reps} reps{s.weight_kg > 0 ? ` × ${fmtNum(s.weight_kg)} kg` : ""}
                    </span>
                  </li>
                ))}
              </ul>
              {ins && (ins.metrics.maxLoad > 0 || ins.diff?.load) ? (
                <>
                  <div className="mt-4 grid grid-cols-2 gap-2">
                    <Stat label="Maior carga" value={fmtKg(ins.metrics.maxLoad)} />
                    <Stat label="Volume" value={fmtKg(ins.metrics.volume, 0)} />
                  </div>
                  <div className="mt-3">
                    <p className="mb-2 text-xs text-muted-foreground">Comparado com a última vez</p>
                    {ins.diff ? (
                      <div className="flex flex-wrap gap-2">
                        <Delta value={ins.diff.load} suffix="kg de carga" />
                        <Delta value={ins.diff.volume} suffix="kg de volume" />
                        <Delta value={ins.diff.e1rm} suffix="kg de 1RM estimada" />
                      </div>
                    ) : (
                      <DeltaBadge tone="flat">Primeiro registro</DeltaBadge>
                    )}
                  </div>
                  <Link
                    to="/progressao"
                    search={{ exercicio: ins.key }}
                    className="mt-4 flex min-h-11 items-center gap-2 text-sm font-semibold text-primary"
                  >
                    <TrendingUp className="size-4" strokeWidth={1.75} />
                    Ver progressão de cargas
                  </Link>
                </>
              ) : null}
            </Card>
          );
        })}

        {skipped.length > 0 ? (
          <Card>
            <p className="label-caps">Não realizado</p>
            <ul className="mt-2 space-y-1 text-muted-foreground">
              {skipped.map((e) => (
                <li key={e.id}>{e.exercise_name}</li>
              ))}
            </ul>
          </Card>
        ) : null}
      </div>

      {resumo ? (
        <>
          <button type="button" className={cn(btnSecondary, "mt-4")} onClick={share}>
            <Share2 className="size-4" strokeWidth={1.75} />
            Compartilhar
          </button>
          <Link to="/inicio" className={cn(btnPrimary, "mt-2")}>
            Concluir
          </Link>
        </>
      ) : null}
      <div className="mt-3 grid grid-cols-2 gap-2">
        <Link to="/editar-treino/$treinoId" params={{ treinoId: w.id }} className={btnSecondary}>
          <Pencil className="size-4" strokeWidth={1.75} />
          Editar
        </Link>
        <button type="button" className={btnSecondary} onClick={() => setConfirm(true)}>
          <Trash2 className="size-4" strokeWidth={1.75} />
          Excluir
        </button>
      </div>

      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title="Excluir este treino?"
        text="Todas as séries deste registro serão apagadas e os gráficos serão atualizados. Não dá para desfazer."
        onConfirm={() => del.mutate(w.id)}
      />
    </div>
  );
}
