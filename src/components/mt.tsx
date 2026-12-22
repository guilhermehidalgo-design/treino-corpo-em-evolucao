import { useRouter } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";

export const btnPrimary =
  "flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-primary px-5 text-[0.9375rem] font-bold uppercase tracking-wide text-primary-foreground transition active:scale-[0.99] disabled:opacity-50";
export const btnSecondary =
  "flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-secondary px-4 text-sm font-semibold text-foreground transition active:scale-[0.99] disabled:opacity-50";
export const fieldCls =
  "h-12 w-full min-w-0 rounded-xl bg-secondary px-3.5 text-base font-semibold text-foreground placeholder:font-normal placeholder:text-muted-foreground/50 outline-hidden transition-shadow duration-200 focus-visible:ring-2 focus-visible:ring-primary";
export const iconBtn =
  "flex size-11 shrink-0 items-center justify-center rounded-xl text-muted-foreground transition hover:text-foreground active:bg-secondary disabled:opacity-30";

export function Card({ className, ...p }: ComponentProps<"div">) {
  return <div className={cn("rounded-2xl bg-card p-4", className)} {...p} />;
}

// Campo com o nome dentro do quadro, alinhado com o texto digitado.
export const fieldBox =
  "block min-w-0 cursor-text rounded-xl bg-secondary px-4 pt-2 pb-2 transition-shadow duration-200 focus-within:ring-2 focus-within:ring-primary has-[input:disabled]:cursor-default has-[input:disabled]:bg-secondary/50";
export const fieldLabel = "block truncate text-xs leading-4 text-muted-foreground";
export const fieldInput =
  "block h-7 w-full min-w-0 appearance-none bg-transparent p-0 text-left text-base font-semibold text-foreground placeholder:font-normal placeholder:text-muted-foreground/50 outline-hidden disabled:opacity-100 [&:disabled:not(:placeholder-shown)]:[-webkit-text-fill-color:var(--foreground)]";

export function Field({ label, className, ...p }: ComponentProps<"input"> & { label: string }) {
  return (
    <label className={fieldBox}>
      <span className={fieldLabel}>{label}</span>
      <input className={cn(fieldInput, className)} {...p} />
    </label>
  );
}

export type Tone = "up" | "flat" | "down";
export function toneOf(n: number): Tone {
  return n > 0.0001 ? "up" : n < -0.0001 ? "down" : "flat";
}
/** Selo de variação: verde para aumento, cinza para igual, cinza claro para queda (sem vermelho). */
export function DeltaBadge({
  tone = "up",
  children,
  className,
}: {
  tone?: Tone;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium whitespace-nowrap",
        tone === "up" && "bg-primary-soft text-primary",
        tone === "flat" && "bg-secondary text-muted-foreground",
        tone === "down" && "bg-secondary/60 text-subtle",
        className,
      )}
    >
      {children}
    </span>
  );
}

export function Chip({ active, className, ...p }: ComponentProps<"button"> & { active?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={!!active}
      className={cn(
        "min-h-10 shrink-0 rounded-full px-4 text-sm font-medium transition",
        active ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground",
        className,
      )}
      {...p}
    />
  );
}

export function PageHeader({
  title,
  back = true,
  right,
}: {
  title: string;
  back?: boolean;
  right?: ReactNode;
}) {
  const router = useRouter();
  return (
    <header className="grid grid-cols-[minmax(2.75rem,1fr)_minmax(0,auto)_minmax(2.75rem,1fr)] items-center pt-1.5 pb-3">
      {back ? (
        <button
          type="button"
          aria-label="Voltar"
          className={cn(iconBtn, "-ml-2")}
          onClick={() => router.history.back()}
        >
          <ArrowLeft className="size-5" strokeWidth={1.75} />
        </button>
      ) : (
        <span />
      )}
      <h1 className="truncate text-center text-base font-bold tracking-wide uppercase">{title}</h1>
      <div className="flex justify-end">{right}</div>
    </header>
  );
}

export function EmptyState({
  title,
  text,
  action,
}: {
  title: string;
  text: string;
  action?: ReactNode;
}) {
  return (
    <Card className="flex flex-col items-center gap-2 py-7 text-center">
      <p className="text-lg font-semibold">{title}</p>
      <p className="max-w-xs text-sm text-muted-foreground">{text}</p>
      {action ? <div className="mt-3 w-full">{action}</div> : null}
    </Card>
  );
}

export function Stat({ label, value, sub }: { label: string; value: ReactNode; sub?: ReactNode }) {
  return (
    <div className="min-w-0 rounded-xl bg-secondary/50 px-3 py-2.5">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-0.5 truncate text-lg font-bold">{value}</p>
      {sub ? <p className="mt-0.5 truncate text-xs text-muted-foreground">{sub}</p> : null}
    </div>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <div className={className}>
      <p className="text-3xl leading-none font-extrabold tracking-tight">EVOLUA</p>
      <p className="mt-1.5 text-sm tracking-wide text-muted-foreground">UMA VIDA EM MOVIMENTO</p>
    </div>
  );
}
