import { createFileRoute, Link } from "@tanstack/react-router";
import { ChevronRight, X } from "lucide-react";
import { useMemo } from "react";
import { btnPrimary, Card, Chip, EmptyState, fieldCls, PageHeader, Stat } from "@/components/mt";
import { WorkoutCalendar } from "@/components/workout-calendar";
import { useWorkouts } from "@/hooks/use-app-data";
import type { Workout } from "@/lib/data";
import { groupByDate, sumTotals, workoutTotals } from "@/lib/derive";
import { addDaysStr, fmtFull, fmtMonthYear, fmtNum, fmtWeekdayShort, todayStr } from "@/lib/format";
import { clean, isDay, pageHead } from "@/lib/head";

type Periodo = "7d" | "30d" | "mes" | "custom";
interface Search {
  periodo?: Periodo;
  de?: string;
  ate?: string;
  ficha?: string;
  dia?: string;
}

export const Route = createFileRoute("/_authenticated/historico/")({
  validateSearch: (s: Record<string, unknown>): Search => {
    const p = s["periodo"];
    const f = s["ficha"];
    return clean<Search>({
      periodo: p === "7d" || p === "30d" || p === "mes" || p === "custom" ? p : undefined,
      de: isDay(s["de"]) ? s["de"] : undefined,
      ate: isDay(s["ate"]) ? s["ate"] : undefined,
      ficha: typeof f === "string" ? f : undefined,
      dia: isDay(s["dia"]) ? s["dia"] : undefined,
    });
  },
  head: () => pageHead("Histórico", "Todos os seus treinos realizados, com filtros por período e ficha."),
  component: Historico,
});

const PERIODS: { id: Periodo | undefined; label: string }[] = [
  { id: undefined, label: "Tudo" },
  { id: "7d", label: "7 dias" },
  { id: "30d", label: "30 dias" },
  { id: "mes", label: "Mês atual" },
  { id: "custom", label: "Personalizado" },
];

function Historico() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const workouts = useWorkouts();
  const today = todayStr();
  const set = (patch: Partial<{ [K in keyof Search]: Search[K] | undefined }>) =>
    void navigate({ to: ".", search: clean<Search>({ ...search, ...patch }), replace: true });

  const byDate = useMemo(() => groupByDate(workouts), [workouts]);
  const fichas = useMemo(() => [...new Set(workouts.map((w) => w.template_name))].sort(), [workouts]);

  const filtered = useMemo(() => {
    let from: string | undefined;
    let to: string | undefined;
    if (search.dia) from = to = search.dia;
    else if (search.periodo === "7d") from = addDaysStr(today, -6);
    else if (search.periodo === "30d") from = addDaysStr(today, -29);
    else if (search.periodo === "mes") from = `${today.slice(0, 7)}-01`;
    else if (search.periodo === "custom") {
      from = search.de;
      to = search.ate;
    }
    return workouts.filter(
      (w) =>
        (!from || w.workout_date >= from) &&
        (!to || w.workout_date <= to) &&
        (!search.ficha || w.template_name === search.ficha),
    );
  }, [workouts, search, today]);

  const totals = sumTotals(filtered);
  const groups = useMemo(() => {
    const out: { month: string; items: Workout[] }[] = [];
    for (const w of filtered) {
      const month = w.workout_date.slice(0, 7);
      const last = out[out.length - 1];
      if (last && last.month === month) last.items.push(w);
      else out.push({ month, items: [w] });
    }
    return out;
  }, [filtered]);

  const openDay = (date: string) => {
    const list = byDate.get(date) ?? [];
    const only = list.length === 1 ? list[0] : undefined;
    if (only) void navigate({ to: "/historico/$treinoId", params: { treinoId: only.id } });
    else set({ dia: date });
  };

  if (workouts.length === 0) {
    return (
      <div>
        <PageHeader title="Histórico" back={false} />
        <EmptyState
          title="Nenhum treino registrado"
          text="Seus treinos aparecem aqui assim que você finalizar o primeiro."
          action={
            <Link to="/registrar" className={btnPrimary}>
              Novo registro
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div>
      <PageHeader title="Histórico" back={false} />
      <Card>
        <WorkoutCalendar days={new Set(byDate.keys())} onDay={openDay} />
      </Card>

      <div className="-mx-5 mt-4 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none]">
        {search.dia ? (
          <Chip active onClick={() => set({ dia: undefined })}>
            Dia {fmtFull(search.dia)} <X className="ml-1 inline size-3.5" />
          </Chip>
        ) : (
          PERIODS.map((p) => (
            <Chip key={p.label} active={search.periodo === p.id} onClick={() => set({ periodo: p.id })}>
              {p.label}
            </Chip>
          ))
        )}
      </div>

      {search.periodo === "custom" && !search.dia ? (
        <div className="mt-3 grid grid-cols-2 gap-3">
          <label className="block min-w-0">
            <span className="mb-1.5 block text-sm text-muted-foreground">Data inicial</span>
            <input type="date" className={`${fieldCls} text-base`} value={search.de ?? ""} max={today} onChange={(e) => set({ de: e.target.value })} />
          </label>
          <label className="block min-w-0">
            <span className="mb-1.5 block text-sm text-muted-foreground">Data final</span>
            <input type="date" className={`${fieldCls} text-base`} value={search.ate ?? ""} max={today} onChange={(e) => set({ ate: e.target.value })} />
          </label>
        </div>
      ) : null}

      <label className="mt-3 block">
        <span className="sr-only">Filtrar por ficha</span>
        <select
          className={`${fieldCls} h-12 appearance-none text-base font-medium`}
          value={search.ficha ?? ""}
          onChange={(e) => set({ ficha: e.target.value })}
        >
          <option value="">Todas as fichas</option>
          {fichas.map((f) => (
            <option key={f} value={f}>
              {f}
            </option>
          ))}
        </select>
      </label>

      <div className="mt-4 grid grid-cols-3 gap-2">
        <Stat label="Treinos" value={fmtNum(totals.workouts, 0)} />
        <Stat label="Séries" value={fmtNum(totals.sets, 0)} />
        <Stat label="Volume (kg)" value={fmtNum(totals.volume, 0)} />
      </div>

      {filtered.length === 0 ? (
        <Card className="mt-4 text-center text-muted-foreground">Nenhum treino corresponde a estes filtros.</Card>
      ) : (
        groups.map((g) => (
          <section key={g.month} className="mt-6">
            <h2 className="label-caps mb-3">{fmtMonthYear(`${g.month}-01`)}</h2>
            <div className="space-y-2">
              {g.items.map((w) => {
                const t = workoutTotals(w);
                return (
                  <Link
                    key={w.id}
                    to="/historico/$treinoId"
                    params={{ treinoId: w.id }}
                    className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-2xl bg-card p-4 active:bg-secondary"
                  >
                    <div className="min-w-0">
                      <p className="text-sm text-primary">{fmtWeekdayShort(w.workout_date)}</p>
                      <p className="truncate text-lg font-semibold">{w.template_name}</p>
                      <p className="truncate text-sm text-muted-foreground">
                        {t.exercises} {t.exercises === 1 ? "exercício" : "exercícios"} • {t.sets} {t.sets === 1 ? "série" : "séries"} •{" "}
                        {fmtNum(t.volume, 0)} kg
                      </p>
                    </div>
                    <ChevronRight className="size-5 text-muted-foreground" />
                  </Link>
                );
              })}
            </div>
          </section>
        ))
      )}
    </div>
  );
}
