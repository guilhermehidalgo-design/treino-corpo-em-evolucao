import {
  createFileRoute,
  Link,
  Outlet,
  redirect,
  useRouter,
  useRouterState,
} from "@tanstack/react-router";
import { Dumbbell, Home, User, Utensils } from "lucide-react";
import { lazy, Suspense, useEffect } from "react";
import { AchievementToasts } from "@/components/achievement-toasts";
import { Runner } from "@/components/icons";
import { Onboarding } from "@/components/onboarding";
import { useClock } from "@/hooks/use-clock";
import { useMealData, useProfile, useRuns, useWeights, useWorkouts } from "@/hooks/use-app-data";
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
  trainingQuery,
} from "@/lib/data";
import { keepCacheSaved, restoreCache } from "@/lib/cache";
import { needsOnboarding } from "@/lib/onboarding";
import { useShareRequest } from "@/lib/share";
import { cn } from "@/lib/utils";

const loadShare = () => import("@/components/share-sheet");
const ShareSheet = lazy(loadShare);

let sessionChecked = false;
let opened = false;

/** Confere a sessão com o servidor uma vez por abertura do app, sem segurar a tela. */
function checkSessionOnce() {
  if (sessionChecked) return;
  sessionChecked = true;
  void supabase.auth.getUser().then(({ error }) => {
    if (error?.status === 401 || error?.status === 403)
      void supabase.auth.signOut({ scope: "local" });
  });
}

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  // Roda a cada troca de tela: lê a sessão do aparelho, sem ir à internet. Quem protege os dados é o RLS.
  beforeLoad: async ({ context: { queryClient } }) => {
    const { data } = await supabase.auth.getSession();
    const user = data.session?.user;
    if (!user) throw redirect({ to: "/auth" });
    checkSessionOnce();
    // Abre com a cópia guardada no aparelho; a internet só atualiza por trás.
    restoreCache(queryClient, user.id);
    return { user: { id: user.id, email: user.email ?? "" } };
  },
  // Todas as telas leem deste mesmo conjunto de dados. Com cópia guardada, a tela não espera:
  // o que estiver desatualizado é buscado de novo em segundo plano.
  loader: ({ context: { queryClient } }) => {
    // Só na abertura: nas trocas de tela, cada tela atualiza o que usa.
    const opening = !opened;
    opened = true;
    return Promise.all([
      queryClient.ensureQueryData({ ...trainingQuery, revalidateIfStale: opening }),
      queryClient.ensureQueryData({ ...templatesQuery, revalidateIfStale: opening }),
      queryClient.ensureQueryData({ ...exercisesQuery, revalidateIfStale: opening }),
      queryClient.ensureQueryData({ ...weightsQuery, revalidateIfStale: opening }),
      queryClient.ensureQueryData({ ...profileQuery, revalidateIfStale: opening }),
      queryClient.ensureQueryData({ ...goalsQuery, revalidateIfStale: opening }),
      queryClient.ensureQueryData({ ...commitmentsQuery, revalidateIfStale: opening }),
      queryClient.ensureQueryData({ ...supplementsQuery, revalidateIfStale: opening }),
      queryClient.ensureQueryData({ ...schedulesQuery, revalidateIfStale: opening }),
      queryClient.ensureQueryData({ ...dosesQuery, revalidateIfStale: opening }),
      queryClient.ensureQueryData({ ...mealsQuery, revalidateIfStale: opening }),
      queryClient.ensureQueryData({ ...mealGoalsQuery, revalidateIfStale: opening }),
    ]).then(() => null);
  },
  pendingComponent: () => (
    <div className="flex min-h-dvh items-center justify-center text-sm text-muted-foreground">
      Carregando…
    </div>
  ),
  component: AppLayout,
});

const TABS = [
  { to: "/inicio", label: "Início", icon: Home, match: ["/inicio", "/peso", "/progressao"] },
  {
    to: "/treinos",
    label: "Treinos",
    icon: Dumbbell,
    match: ["/treinos", "/registrar", "/historico", "/editar-treino"],
  },
  { to: "/corrida", label: "Corrida", icon: Runner, match: ["/corrida"] },
  {
    to: "/alimentacao",
    label: "Nutrição",
    icon: Utensils,
    match: ["/alimentacao", "/suplementacao"],
  },
  { to: "/perfil", label: "Perfil", icon: User, match: ["/perfil"] },
] as const;

/** Primeiro acesso: o cadastro ocupa a tela até ser concluído; depois o app abre normalmente. */
function AppLayout() {
  const { user, queryClient } = Route.useRouteContext();
  useEffect(() => keepCacheSaved(queryClient, user.id), [queryClient, user.id]);
  const profile = useProfile();
  const trainings = useWorkouts().length + useRuns().length;
  const first = needsOnboarding({
    onboarded: profile.onboarded,
    weights: useWeights().length,
    trainings,
    meals: useMealData().logs.length,
  });
  return first ? <Onboarding key={user.id} userId={user.id} /> : <AppShell />;
}

function AppShell() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const search = useRouterState({ select: (s) => s.location.searchStr });
  const { user } = Route.useRouteContext();
  const router = useRouter();
  const day = useClock().split("|")[0];
  const share = useShareRequest();
  // Baixa o código das telas logo após abrir, para nenhum toque esperar a internet.
  useEffect(() => {
    const t = setTimeout(() => {
      for (const r of Object.values(router.routesById)) {
        if (r.id.startsWith("/_authenticated/"))
          void router.loadRouteChunk(r)?.catch(() => undefined);
      }
      void loadShare().catch(() => undefined);
    }, 300);
    return () => clearTimeout(t);
  }, [router]);
  // Durante o preenchimento do treino a barra dá lugar ao botão fixo de finalizar.
  const filling =
    pathname.startsWith("/editar-treino") ||
    (pathname.startsWith("/registrar") && search.includes("ficha="));

  return (
    <div className="mx-auto min-h-dvh max-w-xl px-4 pt-[calc(env(safe-area-inset-top)+0.5rem)]">
      {/* Faixa da barra do celular (hora, bateria): o conteúdo rolando passa por baixo dela, sem embaçar. */}
      <div
        aria-hidden
        className="fixed inset-x-0 top-0 z-40 h-[env(safe-area-inset-top)] bg-background"
      />
      <AchievementToasts userId={user.id} />
      <main className={filling ? "" : "pb-24"}>
        {/* Virou o dia com o app aberto: a tela é montada de novo com a data certa (menos no meio de um treino). */}
        <Outlet key={filling ? "treino" : day} />
      </main>
      {share ? (
        <Suspense fallback={null}>
          <ShareSheet request={share} />
        </Suspense>
      ) : null}
      {filling ? null : (
        <nav
          aria-label="Navegação principal"
          className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 backdrop-blur-sm"
        >
          <div className="safe-bottom mx-auto grid max-w-xl grid-cols-5 px-1 pt-1.5">
            {TABS.map((t) => {
              const active = t.match.some((m) => pathname.startsWith(m));
              return (
                <Link
                  key={t.to}
                  to={t.to}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex min-h-13 min-w-0 flex-col items-center justify-center gap-1 text-[11px] leading-tight",
                    active ? "font-medium text-primary" : "text-muted-foreground",
                  )}
                >
                  <span className="relative flex h-8 w-14 items-center justify-center">
                    <span
                      aria-hidden
                      className={cn("absolute inset-0 rounded-full", active && "bg-primary-soft")}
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
