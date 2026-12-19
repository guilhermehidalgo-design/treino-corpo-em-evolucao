import { useEffect, useState } from "react";
import { greeting, todayStr } from "@/lib/format";

const now = () => `${todayStr()}|${greeting(new Date().getHours())}`;

/** "2026-12-19|Bom dia": muda sozinho quando vira o dia ou o período, inclusive ao voltar para o app. */
export function useClock(): string {
  const [v, setV] = useState(now);
  useEffect(() => {
    const check = () => setV(now());
    const t = setInterval(check, 60_000);
    document.addEventListener("visibilitychange", check);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", check);
    };
  }, []);
  return v;
}
