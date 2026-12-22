// Cópia dos dados no aparelho: o app abre na hora com o que já tinha e atualiza pela internet por trás.
// Uma cópia por conta; sai junto com a conta (ao sair ou excluir). Coberto por src/test/cache.test.ts.
import { dehydrate, hydrate, type DehydratedState, type QueryClient } from "@tanstack/react-query";

/** Suba o número quando o formato dos dados mudar: cópias antigas são ignoradas. */
const VERSION = 1;
const PREFIX = "mt:cache:";
const MAX_AGE = 30 * 24 * 60 * 60 * 1000;
export const CACHED_KEYS = [
  "workouts",
  "templates",
  "exercises",
  "weights",
  "profile",
  "goals",
  "commitments",
  "supplements",
  "schedules",
  "doses",
  "meals",
  "mealGoals",
];

interface Saved {
  v: number;
  savedAt: number;
  state: DehydratedState;
}

/** Põe a cópia guardada no cache, se ainda não houver dados carregados. */
export function restoreCache(qc: QueryClient, userId: string, now = Date.now()): boolean {
  if (qc.getQueryData(["profile"]) !== undefined) return false;
  try {
    const raw = localStorage.getItem(PREFIX + userId);
    if (!raw) return false;
    const saved = JSON.parse(raw) as Saved;
    if (saved.v !== VERSION || now - saved.savedAt > MAX_AGE) {
      localStorage.removeItem(PREFIX + userId);
      return false;
    }
    hydrate(qc, saved.state);
    return true;
  } catch {
    return false;
  }
}

export function saveCache(qc: QueryClient, userId: string, now = Date.now()): void {
  // Sem perfil carregado (por exemplo, logo depois de sair da conta) não há o que guardar.
  if (qc.getQueryData(["profile"]) === undefined) return;
  const state = dehydrate(qc, {
    shouldDehydrateQuery: (q) =>
      q.state.status === "success" && CACHED_KEYS.includes(String(q.queryKey[0])),
    shouldDehydrateMutation: () => false,
  });
  try {
    localStorage.setItem(
      PREFIX + userId,
      JSON.stringify({ v: VERSION, savedAt: now, state } satisfies Saved),
    );
  } catch {
    // Sem espaço no aparelho: segue sem cópia (o app só volta a abrir esperando a internet).
    try {
      localStorage.removeItem(PREFIX + userId);
    } catch {
      /* armazenamento indisponível */
    }
  }
}

/** Guarda a cópia sempre que os dados mudam (agrupando mudanças seguidas). Devolve a função que para. */
export function keepCacheSaved(qc: QueryClient, userId: string, wait = 800): () => void {
  let t: ReturnType<typeof setTimeout> | undefined;
  const flush = () => {
    clearTimeout(t);
    t = undefined;
    saveCache(qc, userId);
  };
  const stop = qc.getQueryCache().subscribe((e) => {
    if (e.type !== "updated" || e.action.type !== "success") return;
    clearTimeout(t);
    t = setTimeout(flush, wait);
  });
  // Ao trocar de app no celular, grava na hora: o sistema pode fechar a página em segundo plano.
  const hide = () => document.visibilityState === "hidden" && t && flush();
  document.addEventListener("visibilitychange", hide);
  return () => {
    stop();
    clearTimeout(t);
    document.removeEventListener("visibilitychange", hide);
  };
}

/** Apaga as cópias de todas as contas deste aparelho. */
export function clearCaches(): void {
  try {
    for (const k of Object.keys(localStorage)) if (k.startsWith(PREFIX)) localStorage.removeItem(k);
  } catch {
    /* armazenamento indisponível */
  }
}
