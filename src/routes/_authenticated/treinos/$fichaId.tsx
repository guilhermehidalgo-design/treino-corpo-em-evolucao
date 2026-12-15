import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowDown, ArrowUp, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { ConfirmDialog, NameDialog } from "@/components/dialogs";
import { btnPrimary, btnSecondary, Card, EmptyState, iconBtn, PageHeader } from "@/components/mt";
import { useAction, useExercises, useTemplates } from "@/hooks/use-app-data";
import {
  addExerciseToTemplate,
  deleteTemplate,
  removeTemplateExercise,
  renameExercise,
  renameTemplate,
  reorderTemplateExercises,
  type TemplateExercise,
} from "@/lib/data";
import { pageHead } from "@/lib/head";

export const Route = createFileRoute("/_authenticated/treinos/$fichaId")({
  head: () => pageHead("Ficha", "Exercícios da ficha de treino."),
  component: Ficha,
});

type Dialog =
  | { kind: "rename" }
  | { kind: "add" }
  | { kind: "edit"; ex: TemplateExercise }
  | { kind: "remove"; ex: TemplateExercise }
  | { kind: "delete" }
  | null;

function Ficha() {
  const { fichaId } = Route.useParams();
  const navigate = Route.useNavigate();
  const ficha = useTemplates().find((t) => t.id === fichaId);
  const exercises = useExercises();
  const [dialog, setDialog] = useState<Dialog>(null);
  const close = () => setDialog(null);

  const rename = useAction(renameTemplate, ["templates"], { onDone: close });
  const add = useAction(addExerciseToTemplate, ["templates", "exercises"], { onDone: close });
  const edit = useAction(renameExercise, ["templates", "exercises"], { onDone: close });
  const remove = useAction(removeTemplateExercise, ["templates"]);
  const reorder = useAction(reorderTemplateExercises, ["templates"]);
  const del = useAction(deleteTemplate, ["templates", "workouts"], {
    success: "Ficha excluída. Os treinos já registrados foram mantidos.",
    onDone: () => void navigate({ to: "/treinos", replace: true }),
  });

  if (!ficha) {
    return (
      <div>
        <PageHeader title="Ficha" />
        <EmptyState
          title="Ficha não encontrada"
          text="Ela pode ter sido excluída."
          action={
            <Link to="/treinos" className={btnSecondary}>
              Ver minhas fichas
            </Link>
          }
        />
      </div>
    );
  }

  const move = (i: number, dir: -1 | 1) => {
    const ids = ficha.exercises.map((e) => e.id);
    const a = ids[i];
    const b = ids[i + dir];
    if (!a || !b) return;
    ids[i] = b;
    ids[i + dir] = a;
    reorder.mutate(ids);
  };

  return (
    <div>
      <PageHeader
        title="Ficha"
        right={
          <button type="button" aria-label="Excluir ficha" className={`${iconBtn} -mr-2`} onClick={() => setDialog({ kind: "delete" })}>
            <Trash2 className="size-5" strokeWidth={1.75} />
          </button>
        }
      />
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
        <h2 className="text-3xl font-extrabold tracking-tight">{ficha.name}</h2>
        <button type="button" aria-label="Renomear ficha" className={iconBtn} onClick={() => setDialog({ kind: "rename" })}>
          <Pencil className="size-5" strokeWidth={1.75} />
        </button>
      </div>

      <p className="label-caps mt-6 mb-3">Exercícios</p>
      {ficha.exercises.length === 0 ? (
        <Card className="text-muted-foreground">
          Nenhum exercício ainda. Séries, repetições e cargas você informa só na hora de registrar o treino.
        </Card>
      ) : (
        <ul className="space-y-2">
          {ficha.exercises.map((e, i) => (
            <li key={e.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-1 rounded-2xl bg-card py-2 pr-1 pl-5">
              <p className="truncate text-lg font-semibold">{e.name}</p>
              <div className="flex">
                <button type="button" aria-label={`Mover ${e.name} para cima`} className={iconBtn} disabled={i === 0 || reorder.isPending} onClick={() => move(i, -1)}>
                  <ArrowUp className="size-5" strokeWidth={1.75} />
                </button>
                <button type="button" aria-label={`Mover ${e.name} para baixo`} className={iconBtn} disabled={i === ficha.exercises.length - 1 || reorder.isPending} onClick={() => move(i, 1)}>
                  <ArrowDown className="size-5" strokeWidth={1.75} />
                </button>
                <button type="button" aria-label={`Editar ${e.name}`} className={iconBtn} onClick={() => setDialog({ kind: "edit", ex: e })}>
                  <Pencil className="size-4" strokeWidth={1.75} />
                </button>
                <button type="button" aria-label={`Excluir ${e.name}`} className={iconBtn} onClick={() => setDialog({ kind: "remove", ex: e })}>
                  <Trash2 className="size-4" strokeWidth={1.75} />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <button type="button" className={`${btnSecondary} mt-3`} onClick={() => setDialog({ kind: "add" })}>
        <Plus className="size-4" />
        Adicionar exercício
      </button>

      {ficha.exercises.length > 0 ? (
        <Link to="/registrar" search={{ ficha: ficha.id }} className={`${btnPrimary} mt-6`}>
          Registrar este treino
        </Link>
      ) : null}

      <NameDialog
        open={dialog?.kind === "rename"}
        onOpenChange={close}
        title="Renomear ficha"
        description="Os treinos já registrados mantêm o nome antigo."
        label="Nome do treino"
        initial={ficha.name}
        onSubmit={(name) => rename.mutate({ id: ficha.id, name })}
      />
      <NameDialog
        open={dialog?.kind === "add"}
        onOpenChange={close}
        title="Adicionar exercício"
        description="Um exercício com o mesmo nome em outra ficha compartilha o mesmo histórico."
        label="Nome do exercício"
        placeholder="Supino reto"
        suggestions={exercises.map((x) => x.name)}
        onSubmit={(name) => add.mutate({ templateId: ficha.id, name, position: ficha.exercises.length, exercises })}
      />
      <NameDialog
        open={dialog?.kind === "edit"}
        onOpenChange={close}
        title="Editar exercício"
        description="O novo nome vale daqui para frente; os treinos antigos mantêm o nome da época."
        label="Nome do exercício"
        initial={dialog?.kind === "edit" ? dialog.ex.name : ""}
        onSubmit={(name) => dialog?.kind === "edit" && edit.mutate({ id: dialog.ex.exercise_id, name })}
      />
      <ConfirmDialog
        open={dialog?.kind === "remove"}
        onOpenChange={close}
        title="Excluir exercício da ficha?"
        text="Os treinos já registrados com ele continuam no histórico."
        onConfirm={() => dialog?.kind === "remove" && remove.mutate(dialog.ex.id)}
      />
      <ConfirmDialog
        open={dialog?.kind === "delete"}
        onOpenChange={close}
        title="Excluir esta ficha?"
        text="Os treinos já registrados com ela continuam no histórico."
        onConfirm={() => del.mutate(ficha.id)}
      />
    </div>
  );
}
