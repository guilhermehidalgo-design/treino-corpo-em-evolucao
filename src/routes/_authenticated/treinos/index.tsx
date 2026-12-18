import { createFileRoute, Link } from "@tanstack/react-router";
import { ChevronRight, History, Plus } from "lucide-react";
import { useState } from "react";
import { NameDialog } from "@/components/dialogs";
import { btnPrimary, btnSecondary, Card, EmptyState, PageHeader } from "@/components/mt";
import { useAction, useTemplates } from "@/hooks/use-app-data";
import { createTemplate } from "@/lib/data";
import { splitTemplateName } from "@/lib/format";
import { pageHead } from "@/lib/head";

export const Route = createFileRoute("/_authenticated/treinos/")({
  head: () => pageHead("Meus Treinos", "Suas fichas de musculação e o registro de novos treinos."),
  component: Treinos,
});

function Treinos() {
  const templates = useTemplates();
  const navigate = Route.useNavigate();
  const [open, setOpen] = useState(false);
  const create = useAction(createTemplate, ["templates"], {
    onDone: (id) => {
      setOpen(false);
      void navigate({ to: "/treinos/$fichaId", params: { fichaId: id } });
    },
  });

  return (
    <div>
      <PageHeader
        title="Treinos"
        back={false}
        right={
          <Link
            to="/historico"
            className="flex min-h-10 items-center gap-1.5 rounded-full bg-secondary px-3.5 text-sm font-semibold"
          >
            <History className="size-4 text-primary" strokeWidth={2} />
            Histórico
          </Link>
        }
      />
      {templates.length > 0 ? (
        <Link to="/registrar" className={btnPrimary}>
          <Plus className="size-5" strokeWidth={2.5} />
          Novo registro
        </Link>
      ) : null}

      <p className="label-caps mt-6 mb-3">Minhas fichas</p>
      {templates.length === 0 ? (
        <EmptyState
          title="Crie sua primeira ficha"
          text="Uma ficha é a lista de exercícios de um treino, como “Treino A — Peito e Tríceps”."
          action={
            <button type="button" className={btnPrimary} onClick={() => setOpen(true)}>
              Nova ficha
            </button>
          }
        />
      ) : (
        <div className="space-y-3">
          {templates.map((t) => {
            const [main, sub] = splitTemplateName(t.name);
            return (
              <Card key={t.id} className="p-0">
                <Link
                  to="/treinos/$fichaId"
                  params={{ fichaId: t.id }}
                  className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-5"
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
              </Card>
            );
          })}
          <button type="button" className={btnSecondary} onClick={() => setOpen(true)}>
            <Plus className="size-4" />
            Nova ficha
          </button>
        </div>
      )}

      <NameDialog
        open={open}
        onOpenChange={setOpen}
        title="Nova ficha"
        description="Dê um nome ao treino. Os exercícios você adiciona em seguida."
        label="Nome do treino"
        placeholder="Treino A — Peito e Tríceps"
        onSubmit={(name) => create.mutate(name)}
      />
    </div>
  );
}
