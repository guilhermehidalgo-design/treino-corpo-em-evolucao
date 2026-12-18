import { Link } from "@tanstack/react-router";
import { cn } from "@/lib/utils";

const ITEMS = [
  { to: "/alimentacao", label: "Alimentação" },
  { to: "/suplementacao", label: "Suplementação" },
] as const;

/** Chave no topo da aba Nutrição: alterna entre Alimentação e Suplementação. */
export function NutritionSwitch({ current }: { current: (typeof ITEMS)[number]["to"] }) {
  return (
    <nav
      aria-label="Nutrição"
      className="mb-4 grid grid-cols-2 gap-1 rounded-xl bg-secondary/60 p-1"
    >
      {ITEMS.map((i) => (
        <Link
          key={i.to}
          to={i.to}
          replace
          aria-current={current === i.to ? "page" : undefined}
          className={cn(
            "flex min-h-10 items-center justify-center rounded-lg text-sm font-semibold transition-colors duration-200",
            current === i.to ? "bg-card text-foreground shadow-sm" : "text-muted-foreground",
          )}
        >
          {i.label}
        </Link>
      ))}
    </nav>
  );
}
