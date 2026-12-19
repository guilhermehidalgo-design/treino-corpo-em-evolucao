import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";

export const getRouter = () => {
  // One client per request: a module-level QueryClient leaks cached data between SSR requests.
  const queryClient = new QueryClient();

  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    // Lets Query own freshness; set caching defaults on the QueryClient, not the router.
    defaultPreloadStaleTime: 0,
    // Começa a preparar a tela quando o dedo encosta, antes de soltar.
    defaultPreload: "intent",
    defaultPreloadDelay: 0,
    // Trocar de ficha ou de treino monta a tela de novo, sem sobrar dado do anterior.
    defaultRemountDeps: ({ params }) => params,
  });

  return router;
};
