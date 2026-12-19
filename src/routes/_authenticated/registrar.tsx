import { createFileRoute, Link } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";
import { useState } from "react";
import { btnPrimary, btnSecondary, Card, EmptyState, PageHeader } from "@/components/mt";
import { WorkoutForm, type FormState } from "@/components/workout-form";
import { useHistory, useTemplates } from "@/hooks/use-app-data";
import { exKey } from "@/lib/derive";
import { clearDraft, readDrafts, writeDraft } from "@/lib/draft";
import { fmtDayLong, splitTemplateName, todayStr } from "@/lib/format";
import { pageHead } from "@/lib/head";
import { setsFromSession } from "@/lib/sets";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/registrar")({
  validateSearch: (s: Record<string, unknown>): { ficha?: string } => {
    const f = s["ficha"];
    return typeof f === "string" && f ? { ficha: f } : {};
  },
  head: () => pageHead("Registrar Treino", "Registre as séries, repetições e cargas do treino de hoje."),
  component: Registrar,
});

function Registrar() {
  const { ficha } = Route.useSearch();
  const { user } = Route.useRouteContext();
  const templates = useTemplates();
  const history = useHistory();
  const navigate = Route.useNavigate();
  const [drafts, setDrafts] = useState(() => readDrafts(user.id));

  const template = ficha ? templates.find((t) => t.id === ficha) : undefined;

  if (template) {
    if (template.exercises.length === 0) {
      return (
        <div>
          <PageHeader title="Novo treino" />
          <EmptyState
            title="Ficha sem exercícios"
            text="Adicione exercícios a esta ficha para registrar o treino."
            action={
              <Link to="/treinos/$fichaId" params={{ fichaId: template.id }} className={btnPrimary}>
                Adicionar exercícios
              </Link>
            }
          />
        </div>
      );
    }
    const initial: FormState = drafts.find((d) => d.templateId === template.id)?.state ?? {
      date: todayStr(),
      startedAt: new Date().toISOString(),
      exercises: template.exercises.map((e) => ({
        exercise_id: e.exercise_id,
        name: e.name,
        // Já vem com as séries do último treino: a pessoa muda só o que mudou.
        sets: setsFromSession(history.get(exKey({ exercise_id: e.exercise_id, exercise_name: e.name }))?.sessions.at(-1)),
      })),
    };
    return (
      <WorkoutForm
        key={template.id}
        title="Novo treino"
        templateId={template.id}
        templateName={template.name}
        initial={initial}
        onChange={(state) => writeDraft(user.id, { templateId: template.id, templateName: template.name, state })}
        onSaved={(id) => {
          clearDraft(user.id, template.id);
          void navigate({ to: "/historico/$treinoId", params: { treinoId: id }, search: { resumo: true }, replace: true });
        }}
      />
    );
  }

  const alive = drafts.filter((d) => templates.some((t) => t.id === d.templateId));

  return (
    <div>
      <PageHeader title="Novo registro" />
      <h2 className="text-3xl font-extrabold tracking-tight">Qual treino você fez?</h2>
      <p className="mt-1 text-muted-foreground">{fmtDayLong(todayStr())}</p>

      {alive.map((draft) => (
        <Card key={draft.templateId} className="mt-3">
          <p className="text-sm font-medium text-primary">Treino em andamento</p>
          <p className="mt-1 text-lg font-semibold">{draft.templateName}</p>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <button
              type="button"
              className={btnSecondary}
              onClick={() => {
                clearDraft(user.id, draft.templateId);
                setDrafts(readDrafts(user.id));
              }}
            >
              Descartar
            </button>
            <Link to="/registrar" search={{ ficha: draft.templateId }} className={cn(btnSecondary, "bg-primary text-primary-foreground")}>
              Continuar
            </Link>
          </div>
        </Card>
      ))}

      {templates.length === 0 ? (
        <div className="mt-5">
          <EmptyState
            title="Nenhuma ficha cadastrada"
            text="Crie uma ficha com seus exercícios para começar a registrar treinos."
            action={
              <Link to="/treinos" className={btnPrimary}>
                Criar ficha
              </Link>
            }
          />
        </div>
      ) : (
        <div className="mt-5 space-y-3">
          {templates.map((t) => {
            const [main, sub] = splitTemplateName(t.name);
            return (
              <Link
                key={t.id}
                to="/registrar"
                search={{ ficha: t.id }}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-2xl bg-card p-4 active:bg-secondary"
              >
                <div className="min-w-0">
                  <p className="truncate text-xl font-bold">{main}</p>
                  <p className="truncate text-muted-foreground">
                    {sub ? `${sub} • ` : ""}
                    {t.exercises.length === 1 ? "1 exercício" : `${t.exercises.length} exercícios`}
                  </p>
                </div>
                <ChevronRight className="size-5 text-muted-foreground" />
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
