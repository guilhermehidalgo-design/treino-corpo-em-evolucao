import { createFileRoute, Link, Outlet, redirect, useRouterState } from "@tanstack/react-router";
import { Dumbbell, History, Home, Pill, User, Utensils } from "lucide-react";
import { AchievementToasts } from "@/components/achievement-toasts";
import { supabase } from "@/integrations/supabase/client";
import {
  commitmentsQuery,
  dosesQuery,
  exercisesQuery,
  goalsQuery,
  mealGoalsQuery,
  mealsQuery,
  profileQuery,
  schedulesQuery,
  supplementsQuery,
  templatesQuery,
  weightsQuery,
  workoutsQuery,
} from "@/lib/data";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/auth" });
    return { user: { id: data.user.id, email: data.user.email ?? "" } };
  },
  // Todas as telas leem deste mesmo conjunto de dados já carregado.
  loader: ({ context: { queryClient } }) =>
    Promise.all([
      queryClient.ensureQueryData(workoutsQuery),
      queryClient.ensureQueryData(templatesQuery),
      queryClient.ensureQueryData(exercisesQuery),
      queryClient.ensureQueryData(weightsQuery),
      queryClient.ensureQueryData(profileQuery),
      queryClient.ensureQueryData(goalsQuery),
      queryClient.ensureQueryData(commitmentsQuery),
      queryClient.ensureQueryData(supplementsQuery),
      queryClient.ensureQueryData(schedulesQuery),
      queryClient.ensureQueryData(dosesQuery),
      queryClient.ensureQueryData(mealsQuery),
      queryClient.ensureQueryData(mealGoalsQuery),
    ]).then(() => null),
  pendingComponent: () => (
    <div className="flex min-h-dvh items-center justify-center text-sm text-muted-foreground">Carregando…</div>
  ),
  component: AppLayout,
});

const TABS = [
  { to: "/inicio", label: "Início", icon: Home, match: ["/inicio", "/peso", "/progressao"] },
  { to: "/treinos", label: "Treinos", icon: Dumbbell, match: ["/treinos", "/registrar"] },
  { to: "/historico", label: "Histórico", icon: History, match: ["/historico", "/editar-treino"] },
  { to: "/suplementacao", label: "Suplem.", full: "Suplementação", icon: Pill, match: ["/suplementacao"] },
  { to: "/alimentacao", label: "Aliment.", full: "Alimentação", icon: Utensils, match: ["/alimentacao"] },
  { to: "/perfil", label: "Perfil", icon: User, match: ["/perfil"] },
] as const;

function AppLayout() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const search = useRouterState({ select: (s) => s.location.searchStr });
  const { user } = Route.useRouteContext();
  // Durante o preenchimento do treino a barra dá lugar ao botão fixo de finalizar.
  const filling = pathname.startsWith("/editar-treino") || (pathname.startsWith("/registrar") && search.includes("ficha="));

  return (
    <div className="mx-auto min-h-dvh max-w-md px-5 pt-2">
      <AchievementToasts userId={user.id} />
      <main className={filling ? "" : "pb-28"}>
        {/* Cada tela nova entra com um leve deslize; trocar só de aba ou filtro não refaz a entrada. */}
        <div key={pathname.split("/").slice(0, 3).join("/")} className={filling ? undefined : "animate-page"}>
          <Outlet />
        </div>
      </main>
      {filling ? null : (
        <nav aria-label="Navegação principal" className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 backdrop-blur-sm">
          <div className="safe-bottom mx-auto grid max-w-md grid-cols-6 px-1 pt-2">
            {TABS.map((t) => {
              const active = t.match.some((m) => pathname.startsWith(m));
              return (
                <Link
                  key={t.to}
                  to={t.to}
                  aria-label={"full" in t ? t.full : undefined}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex min-h-14 min-w-0 flex-col items-center justify-center gap-1 text-[11px] leading-tight transition-colors duration-200",
                    active ? "font-medium text-primary" : "text-muted-foreground",
                  )}
                >
                  <span className="relative flex h-8 w-14 items-center justify-center">
                    {/* Pílula atrás do ícone ativo: cresce de leve ao trocar de aba. */}
                    <span
                      aria-hidden
                      className={cn(
                        "absolute inset-0 rounded-full bg-primary-soft transition-[opacity,transform] duration-300 ease-[var(--ease-out)]",
                        active ? "scale-100 opacity-100" : "scale-75 opacity-0",
                      )}
                    />
                    <t.icon className="relative size-[22px]" strokeWidth={active ? 1.9 : 1.5} />
                  </span>
                  {t.label}
                </Link>
              );
            })}
          </div>
        </nav>
      )}
    </div>
  );
}
