import { createFileRoute, Link } from "@tanstack/react-router";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { ChevronLeft, ChevronRight, Plus, Trophy } from "lucide-react";
import { useMemo, useState } from "react";
import { TrendChart } from "@/components/line-chart";
import {
  Card,
  DeltaBadge,
  EmptyState,
  PageHeader,
  btnPrimary,
  iconBtn,
  toneOf,
} from "@/components/mt";
import { RecordDialog, RunDialog } from "@/components/run-dialog";
import { useProfile, useRuns } from "@/hooks/use-app-data";
import { monthRange, shiftMonth, weekdayOf } from "@/lib/calc";
import { fmtMonthYear, fmtNum, fmtTime, fmtWeekdayShort, parseDay, todayStr } from "@/lib/format";
import { clean, isDay, pageHead } from "@/lib/head";
import {
  bestEfforts,
  fmtDuration,
  fmtHours,
  fmtPace,
  lastWeeks,
  monthToDate,
  paceOf,
  RUN_DISTANCES,
  runsBetween,
  totals,
  weekKm,
  type BestEffort,
  type Run,
  type RunDistance,
} from "@/lib/runs";
import { cn } from "@/lib/utils";

type Aba = "calendario" | "progresso" | "recordes";
interface Search {
  aba?: Aba;
  mes?: string;
  dia?: string;
}
const ABAS: { id: Aba | undefined; label: string }[] = [
  { id: undefined, label: "Atividades" },
  { id: "calendario", label: "Calendário" },
  { id: "progresso", label: "Progresso" },
  { id: "recordes", label: "Recordes" },
];

export const Route = createFileRoute("/_authenticated/corrida/")({
  validateSearch: (s: Record<string, unknown>): Search => {
    const m = s["mes"];
    return clean<Search>({
      aba: ABAS.find((x) => x.id === s["aba"])?.id,
      mes: typeof m === "string" && /^\d{4}-\d{2}$/.test(m) ? m : undefined,
      dia: isDay(s["dia"]) ? s["dia"] : undefined,
    });
  },
  head: () =>
    pageHead("Corrida", "Suas corridas, meta semanal de km, calendário, progresso e recordes."),
  component: Corrida,
});

const km = (n: number) => fmtNum(n, n >= 100 ? 0 : n >= 10 ? 1 : 2);

function Corrida() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const runs = useRuns();
  const profile = useProfile();
  const [editing, setEditing] = useState<Run | null>(null);
  const [open, setOpen] = useState(false);
  const [record, setRecord] = useState<RunDistance | null>(null);
  const best = useMemo(() => bestEfforts(runs, profile.run_records), [runs, profile.run_records]);
  const set = (patch: { [K in keyof Search]?: Search[K] | undefined }) =>
    void navigate({ to: ".", search: clean<Search>({ ...search, ...patch }), replace: true });

  const openRun = (r: Run | null) => {
    setEditing(r);
    setOpen(true);
  };
  const prOf = (r: Run) => RUN_DISTANCES.find((d) => best[d.id]?.runId === r.id);

  return (
    <div>
      <PageHeader title="Corrida" back={false} />
      <WeekCard runs={runs} />
      <button type="button" className={cn(btnPrimary, "mt-4")} onClick={() => openRun(null)}>
        <Plus className="size-5" strokeWidth={2.5} />
        Registrar corrida
      </button>

      <div
        role="tablist"
        aria-label="Seções da corrida"
        className="mt-6 mb-4 grid grid-cols-4 gap-1 rounded-xl bg-secondary/60 p-1"
      >
        {ABAS.map((t) => (
          <button
            key={t.label}
            type="button"
            role="tab"
            aria-selected={search.aba === t.id}
            onClick={() => set({ aba: t.id, dia: undefined })}
            className={cn(
              "min-h-10 rounded-lg text-[0.8125rem] font-semibold transition-colors duration-200",
              search.aba === t.id ? "bg-card text-foreground shadow-sm" : "text-muted-foreground",
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div key={search.aba ?? "atividades"} className="animate-page">
        {search.aba === "calendario" ? (
          <RunCalendar
            runs={runs}
            month={search.mes ?? todayStr().slice(0, 7)}
            selected={search.dia}
            onMonth={(mes) => set({ mes, dia: undefined })}
            onSelect={(dia) => set({ dia: dia === search.dia ? undefined : dia })}
            onOpen={openRun}
            prOf={prOf}
          />
        ) : search.aba === "progresso" ? (
          <Progress runs={runs} />
        ) : search.aba === "recordes" ? (
          <Records best={best} onEdit={setRecord} />
        ) : runs.length === 0 ? (
          <EmptyState
            title="Nenhuma corrida ainda"
            text="Registre a distância e o tempo de cada corrida. O pace, a meta da semana e os recordes saem daqui."
          />
        ) : (
          <Activities runs={runs} onOpen={openRun} prOf={prOf} />
        )}
      </div>

      <RunDialog open={open} onOpenChange={setOpen} run={editing} />
      <RecordDialog
        distance={record}
        record={record ? profile.run_records[record] : undefined}
        onOpenChange={(o) => !o && setRecord(null)}
      />
    </div>
  );
}

// ---------- Semana ----------

function WeekGoalBar({ percent, label }: { percent: number; label: string }) {
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(percent)}
      className="h-2 overflow-hidden rounded-full bg-secondary"
    >
      <div className="h-full rounded-full bg-primary" style={{ width: `${percent}%` }} />
    </div>
  );
}

function WeekCard({ runs }: { runs: Run[] }) {
  const profile = useProfile();
  const today = todayStr();
  const w = weekKm(runs, profile.run_goals, today);
  const weeks = lastWeeks(runs, 12, today);
  const max = Math.max(...weeks.map((x) => x.km), w.goal ?? 0, 1);

  return (
    <Card>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="card-title">Esta semana</h2>
        {w.goal ? (
          <span
            className={cn(
              "text-sm",
              w.reached ? "font-semibold text-primary" : "text-muted-foreground",
            )}
          >
            {w.reached ? "Meta batida" : `faltam ${km(w.goal - w.km)} km`}
          </span>
        ) : (
          <Link to="/perfil" className="text-sm font-semibold text-primary">
            Definir meta
          </Link>
        )}
      </div>
      <p className="mt-2 text-4xl font-extrabold tracking-tight tabular-nums">
        {km(w.km)}
        <span className="ml-1.5 text-base font-medium text-muted-foreground">
          {w.goal ? `de ${km(w.goal)} km` : "km"}
        </span>
      </p>
      {w.goal ? (
        <div className="mt-3">
          <WeekGoalBar percent={w.percent} label="Progresso da meta semanal de km" />
        </div>
      ) : null}

      <dl className="mt-4 grid grid-cols-3 gap-3">
        <InlineStat label="Corridas" value={String(w.runs)} />
        <InlineStat label="Tempo" value={w.seconds ? fmtHours(w.seconds) : "—"} />
        <InlineStat
          label="Pace médio"
          value={fmtPace(paceOf(w.seconds, w.km))}
          unit={w.km ? "/km" : undefined}
        />
      </dl>

      {weeks.some((x) => x.km) ? (
        <div className="mt-5" aria-label="Km nas últimas 12 semanas">
          <div className="relative flex h-16 items-end gap-1.5">
            {w.goal ? (
              <span
                aria-hidden
                className="pointer-events-none absolute inset-x-0 border-t border-dashed border-subtle/60"
                style={{ bottom: `${(w.goal / max) * 100}%` }}
              />
            ) : null}
            {weeks.map((x, i) => (
              <div
                key={x.monday}
                title={`${km(x.km)} km`}
                className={cn(
                  "flex-1 origin-bottom rounded-t-[3px] animate-[bar-grow_420ms_var(--ease-out)_backwards]",
                  i === weeks.length - 1 ? "bg-primary" : x.km ? "bg-primary/35" : "bg-secondary",
                )}
                style={{
                  height: `${x.km ? Math.max(6, (x.km / max) * 100) : 4}%`,
                  animationDelay: `${i * 18}ms`,
                }}
              />
            ))}
          </div>
          <div className="mt-1.5 flex justify-between text-[0.6875rem] text-subtle">
            <span>12 semanas</span>
            <span>agora</span>
          </div>
        </div>
      ) : null}
    </Card>
  );
}

function InlineStat({
  label,
  value,
  unit,
}: {
  label: string;
  value: string;
  unit?: string | undefined;
}) {
  return (
    <div className="flex min-w-0 flex-col-reverse justify-end">
      <dd className="truncate text-lg font-bold tabular-nums">
        {value}
        {unit ? (
          <span className="ml-0.5 text-xs font-medium text-muted-foreground">{unit}</span>
        ) : null}
      </dd>
      <dt className="text-xs text-muted-foreground">{label}</dt>
    </div>
  );
}

// ---------- Atividades ----------

function RunCard({
  run,
  onOpen,
  pr,
}: {
  run: Run;
  onOpen: (r: Run) => void;
  pr?: string | undefined;
}) {
  return (
    <button
      type="button"
      onClick={() => onOpen(run)}
      className="block w-full rounded-2xl bg-card p-5 text-left transition-colors hover:bg-card/80"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="card-title truncate">{run.title}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {fmtWeekdayShort(run.date)} · {fmtTime(run.performed_at)}
          </p>
        </div>
        {pr ? (
          <DeltaBadge>
            <Trophy className="size-3.5" strokeWidth={2} />
            Recorde {pr}
          </DeltaBadge>
        ) : null}
      </div>
      <dl className="mt-4 grid grid-cols-3 gap-3">
        <InlineStat label="Distância" value={km(run.distance_km)} unit=" km" />
        <InlineStat
          label="Pace"
          value={fmtPace(paceOf(run.duration_s, run.distance_km))}
          unit="/km"
        />
        <InlineStat label="Tempo" value={fmtDuration(run.duration_s)} />
      </dl>
    </button>
  );
}

function Activities({
  runs,
  onOpen,
  prOf,
}: {
  runs: Run[];
  onOpen: (r: Run) => void;
  prOf: (r: Run) => { label: string } | undefined;
}) {
  const groups = useMemo(() => {
    const out: { month: string; items: Run[] }[] = [];
    for (const r of runs) {
      const month = r.date.slice(0, 7);
      const last = out[out.length - 1];
      if (last && last.month === month) last.items.push(r);
      else out.push({ month, items: [r] });
    }
    return out;
  }, [runs]);

  return (
    <div className="space-y-6">
      {groups.map((g) => {
        const t = totals(g.items);
        return (
          <section key={g.month}>
            <div className="mb-3 flex items-baseline justify-between gap-3">
              <h3 className="label-caps">{fmtMonthYear(`${g.month}-01`)}</h3>
              <p className="text-xs text-muted-foreground tabular-nums">
                {km(t.km)} km · {t.runs} {t.runs === 1 ? "corrida" : "corridas"}
              </p>
            </div>
            <div className="space-y-3">
              {g.items.map((r) => (
                <RunCard key={r.id} run={r} onOpen={onOpen} pr={prOf(r)?.label} />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}

// ---------- Calendário ----------

const WEEKDAYS = ["S", "T", "Q", "Q", "S", "S", "D"];

function RunCalendar({
  runs,
  month,
  selected,
  onMonth,
  onSelect,
  onOpen,
  prOf,
}: {
  runs: Run[];
  month: string;
  selected: string | undefined;
  onMonth: (ym: string) => void;
  onSelect: (d: string) => void;
  onOpen: (r: Run) => void;
  prOf: (r: Run) => { label: string } | undefined;
}) {
  const today = todayStr();
  const { from, to } = monthRange(month);
  const inMonth = runsBetween(runs, from, to);
  const byDay = new Map<string, number>();
  for (const r of inMonth) byDay.set(r.date, (byDay.get(r.date) ?? 0) + r.distance_km);
  const t = totals(inMonth);
  const days: string[] = [];
  for (let d = 1; d <= Number(to.slice(8)); d++)
    days.push(`${month}-${String(d).padStart(2, "0")}`);
  const dayRuns = selected ? runs.filter((r) => r.date === selected) : [];

  return (
    <div className="space-y-4">
      <Card>
        <div className="mb-2 flex items-center justify-between">
          <p className="font-semibold">{fmtMonthYear(from)}</p>
          <div className="-mr-2 flex">
            <button
              type="button"
              aria-label="Mês anterior"
              className={iconBtn}
              onClick={() => onMonth(shiftMonth(month, -1))}
            >
              <ChevronLeft className="size-5" strokeWidth={1.75} />
            </button>
            <button
              type="button"
              aria-label="Próximo mês"
              className={iconBtn}
              disabled={month >= today.slice(0, 7)}
              onClick={() => onMonth(shiftMonth(month, 1))}
            >
              <ChevronRight className="size-5" strokeWidth={1.75} />
            </button>
          </div>
        </div>
        <div className="grid grid-cols-7 gap-y-1.5 text-center">
          {WEEKDAYS.map((d, i) => (
            <span key={i} className="pb-1 text-xs text-subtle">
              {d}
            </span>
          ))}
          {Array.from({ length: weekdayOf(from) }, (_, i) => (
            <span key={`e${i}`} />
          ))}
          {days.map((d) => {
            const dist = byDay.get(d);
            return (
              <button
                key={d}
                type="button"
                disabled={!dist}
                aria-pressed={selected === d}
                aria-label={
                  dist ? `${parseDay(d).getDate()}: ${km(dist)} km` : String(parseDay(d).getDate())
                }
                onClick={() => onSelect(d)}
                className={cn(
                  "mx-auto flex size-10 flex-col items-center justify-center rounded-full leading-none transition",
                  dist
                    ? "bg-primary text-primary-foreground"
                    : d > today
                      ? "text-subtle/60"
                      : "text-muted-foreground",
                  d === today && !dist && "ring-1 ring-foreground/50",
                  selected === d && "ring-2 ring-foreground ring-offset-2 ring-offset-card",
                )}
              >
                {dist ? (
                  <>
                    <span className="text-[0.8125rem] font-bold tabular-nums">{km(dist)}</span>
                    <span className="mt-px text-[0.5625rem] font-semibold opacity-70">km</span>
                  </>
                ) : (
                  <span className="text-sm">{parseDay(d).getDate()}</span>
                )}
              </button>
            );
          })}
        </div>
        <dl className="mt-5 grid grid-cols-3 gap-3 border-t border-border/60 pt-4">
          <InlineStat label="Distância" value={km(t.km)} unit=" km" />
          <InlineStat label="Corridas" value={String(t.runs)} />
          <InlineStat label="Dias correndo" value={String(byDay.size)} />
        </dl>
      </Card>

      {dayRuns.length ? (
        <div key={selected} className="animate-page space-y-3">
          {dayRuns.map((r) => (
            <RunCard key={r.id} run={r} onOpen={onOpen} pr={prOf(r)?.label} />
          ))}
        </div>
      ) : (
        <p className="text-center text-sm text-muted-foreground">
          Toque num dia verde para ver a corrida.
        </p>
      )}
    </div>
  );
}

// ---------- Progresso ----------

function pct(cur: number, prev: number): string | null {
  if (!prev) return null;
  const p = Math.round(((cur - prev) / prev) * 100);
  return `${p > 0 ? "+" : ""}${p}%`;
}

function Progress({ runs }: { runs: Run[] }) {
  const today = todayStr();
  const ym = today.slice(0, 7);
  const { cur, prev } = monthToDate(runs, ym, today);
  const prevName = format(parseDay(`${shiftMonth(ym, -1)}-01`), "MMMM", { locale: ptBR });
  const months = useMemo(
    () =>
      Array.from({ length: 6 }, (_, i) => {
        const m = shiftMonth(ym, i - 5);
        const { from, to } = monthRange(m);
        return { month: m, ...totals(runsBetween(runs, from, to)) };
      }),
    [runs, ym],
  );
  const [sel, setSel] = useState<number | null>(null);
  const shown = months[sel ?? months.length - 1];

  const rows = [
    {
      label: "Distância",
      cur: `${km(cur.km)} km`,
      d: pct(cur.km, prev.km),
      tone: toneOf(cur.km - prev.km),
    },
    {
      label: "Corridas",
      cur: String(cur.runs),
      d:
        cur.runs - prev.runs
          ? `${cur.runs - prev.runs > 0 ? "+" : ""}${cur.runs - prev.runs}`
          : null,
      tone: toneOf(cur.runs - prev.runs),
    },
    {
      label: "Tempo",
      cur: cur.seconds ? fmtHours(cur.seconds) : "—",
      d: pct(cur.seconds, prev.seconds),
      tone: toneOf(cur.seconds - prev.seconds),
    },
    {
      label: "Pace médio",
      cur: cur.pace ? `${fmtPace(cur.pace)} /km` : "—",
      // Pace menor é melhor: mostra a diferença em segundos por km.
      d:
        cur.pace && prev.pace && Math.round(prev.pace - cur.pace)
          ? `${prev.pace > cur.pace ? "−" : "+"}${Math.abs(Math.round(prev.pace - cur.pace))} s`
          : null,
      tone: cur.pace && prev.pace ? toneOf(prev.pace - cur.pace) : "flat",
    },
  ] as const;

  return (
    <div className="space-y-4">
      <Card className="p-0">
        <div className="px-5 pt-5 pb-1">
          <h2 className="card-title">Este mês</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Comparado com o mesmo período de {prevName}
          </p>
        </div>
        <ul className="divide-y divide-border/60">
          {rows.map((r) => (
            <li key={r.label} className="flex items-center justify-between gap-3 px-5 py-3.5">
              <span className="text-sm text-muted-foreground">{r.label}</span>
              <span className="flex items-center gap-2.5">
                <span className="font-bold tabular-nums">{r.cur}</span>
                {r.d ? <DeltaBadge tone={r.tone}>{r.d}</DeltaBadge> : null}
              </span>
            </li>
          ))}
        </ul>
      </Card>

      <Card>
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="card-title">Km por mês</h2>
          {shown ? (
            <p className="text-sm text-muted-foreground tabular-nums">
              {format(parseDay(`${shown.month}-01`), "MMM yyyy", { locale: ptBR })}:{" "}
              <span className="font-semibold text-foreground">{km(shown.km)} km</span>
            </p>
          ) : null}
        </div>
        <div className="mt-3">
          <TrendChart
            height={180}
            data={months.map((m) => ({
              label: format(parseDay(`${m.month}-01`), "MMM", { locale: ptBR }),
              value: m.km,
            }))}
            selected={sel ?? months.length - 1}
            onSelect={setSel}
          />
        </div>
      </Card>

      <Card className="p-0">
        <div className="grid grid-cols-[1fr_auto_auto_auto] gap-x-4 px-5 pt-4 pb-2 text-xs text-muted-foreground">
          <span>Mês</span>
          <span className="w-14 text-right">Km</span>
          <span className="w-8 text-right">Corr.</span>
          <span className="w-12 text-right">Pace</span>
        </div>
        <ul className="divide-y divide-border/60">
          {[...months].reverse().map((m) => (
            <li
              key={m.month}
              className="grid grid-cols-[1fr_auto_auto_auto] gap-x-4 px-5 py-3 text-sm tabular-nums"
            >
              <span className="capitalize">
                {format(parseDay(`${m.month}-01`), "MMMM", { locale: ptBR })}
              </span>
              <span className="w-14 text-right font-semibold">{km(m.km)}</span>
              <span className="w-8 text-right">{m.runs}</span>
              <span className="w-12 text-right text-muted-foreground">{fmtPace(m.pace)}</span>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}

// ---------- Recordes ----------

function Records({
  best,
  onEdit,
}: {
  best: Record<RunDistance, BestEffort | null>;
  onEdit: (d: RunDistance) => void;
}) {
  return (
    <div className="space-y-3">
      <Card className="p-0">
        <ul className="divide-y divide-border/60">
          {RUN_DISTANCES.map((d) => {
            const b = best[d.id];
            return (
              <li key={d.id}>
                <button
                  type="button"
                  onClick={() => onEdit(d.id)}
                  className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-5 py-4 text-left"
                >
                  <span className="min-w-0">
                    <span className="block font-semibold">{d.label}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {"sub" in d ? `${d.sub} · ` : ""}
                      {b
                        ? `${b.source === "run" ? "Corrida registrada" : "Informado por você"}${b.date ? ` · ${format(parseDay(b.date), "dd/MM/yy")}` : ""}`
                        : "Sem recorde"}
                    </span>
                  </span>
                  {b ? (
                    <span className="text-right">
                      <span className="block text-lg font-bold tabular-nums">
                        {fmtDuration(b.seconds)}
                      </span>
                      <span className="block text-xs text-muted-foreground tabular-nums">
                        {fmtPace(b.seconds / d.km)} /km
                      </span>
                    </span>
                  ) : (
                    <span className="flex items-center gap-1 text-sm font-semibold text-primary">
                      <Plus className="size-4" strokeWidth={2.25} />
                      Adicionar
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </Card>
      <p className="px-1 text-xs text-muted-foreground">
        Quando você registra uma corrida na distância exata (por exemplo 5,0 a 5,1 km) e bate o
        tempo, o recorde muda sozinho.
      </p>
    </div>
  );
}
