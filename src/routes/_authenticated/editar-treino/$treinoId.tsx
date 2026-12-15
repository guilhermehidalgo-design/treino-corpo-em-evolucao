import { createFileRoute, Link } from "@tanstack/react-router";
import { btnSecondary, EmptyState, PageHeader } from "@/components/mt";
import { WorkoutForm } from "@/components/workout-form";
import { useWorkouts } from "@/hooks/use-app-data";
import { fmtNum } from "@/lib/format";
import { pageHead } from "@/lib/head";

export const Route = createFileRoute("/_authenticated/editar-treino/$treinoId")({
  head: () => pageHead("Editar treino", "Corrija a data, as séries, repetições e pesos de um treino."),
  component: EditarTreino,
});

function EditarTreino() {
  const { treinoId } = Route.useParams();
  const navigate = Route.useNavigate();
  const w = useWorkouts().find((x) => x.id === treinoId);

  if (!w) {
    return (
      <div>
        <PageHeader title="Editar treino" />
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

  return (
    <WorkoutForm
      title="Editar treino"
      workoutId={w.id}
      performedAt={w.performed_at}
      templateId={w.template_id}
      templateName={w.template_name}
      initial={{
        date: w.workout_date,
        exercises: w.exercises.map((e) => ({
          exercise_id: e.exercise_id,
          name: e.exercise_name,
          sets: e.sets.map((s) => ({ reps: String(s.reps), weight: fmtNum(s.weight_kg).replace(/\./g, "") })),
        })),
      }}
      onSaved={() => void navigate({ to: "/historico/$treinoId", params: { treinoId: w.id }, replace: true })}
    />
  );
}
