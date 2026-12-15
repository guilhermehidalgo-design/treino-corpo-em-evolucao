export function pageHead(title: string, description: string) {
  const t = `${title} — My Training`;
  return {
    meta: [
      { title: t },
      { name: "description", content: description },
      { property: "og:title", content: t },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  };
}

/** Remove chaves vazias para montar os parâmetros da URL (campos opcionais nunca recebem undefined). */
export function clean<T extends object>(o: { [K in keyof T]?: T[K] | undefined | "" }): T {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== "" && v !== false)) as T;
}
export function isDay(v: unknown): v is string {
  return typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);
}
