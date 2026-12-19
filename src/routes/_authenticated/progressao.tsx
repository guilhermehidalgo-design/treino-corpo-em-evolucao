import { createFileRoute, Link } from "@tanstack/react-router";
import { ChevronDown, Search as SearchIcon } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { FormDialog } from "@/components/dialogs";
import { TrendChart } from "@/components/line-chart";
import { Card, Chip, DeltaBadge, EmptyState, fieldCls, PageHeader, Stat, toneOf } from "@/components/mt";
import { useAction, useHistory, useProfile } from "@/hooks/use-app-data";
import { isStagnant, repRangeRecords, sessionMetrics, type MetricKey, type Session, type SessionMetrics } from "@/lib/calc";
import { saveProfile } from "@/lib/data";
import type { ExerciseHistory } from "@/lib/derive";
import { addDaysStr, fmtFull, fmtNum, fmtShort, fmtSigned, todayStr } from "@/lib/format";
import { clean, isDay, pageHead } from "@/lib/head";

type Periodo = "4s" | "3m" | "12m" | "custom";
interface Search {
  exercicio?: string;
  metrica?: MetricKey;
  periodo?: Periodo;
  de?: string;
  ate?: string;
}
const METRICS: { id: MetricKey; label: string; unit: string; dec: number }[] = [
  { id: "maxLoad", label: "Maior carga", unit: "kg", dec: 2 },
  { id: "avgLoad", label: "Carga média", unit: "kg", dec: 1 },
  { id: "volume", label: "Volume total", unit: "kg", dec: 0 },
  { id: "repsAtMax", label: "Reps na maior carga", unit: "reps", dec: 0 },
  { id: "e1rm", label: "1RM estimada", unit: "kg", dec: 1 },
];
const PERIODS: { id: Periodo | undefined; label: string }[] = [
  { id: "4s", label: "4 semanas" },
  { id: "3m", label: "3 meses" },
  { id: "12m", label: "12 meses" },
  { id: undefined, label: "Tudo" },
  { id: "custom", label: "Personalizado" },
];

export const Route = createFileRoute("/_authenticated/progressao")({
  validateSearch: (s: Record<string, unknown>): Search => {
    const e = s["exercicio"];
    const m = s["metrica"];
    const p = s["periodo"];
    return clean<Search>({
      exercicio: typeof e === "string" ? e : undefined,
      metrica: METRICS.find((x) => x.id === m)?.id,
      periodo: p === "4s" || p === "3m" || p === "12m" || p === "custom" ? p : undefined,
      de: isDay(s["de"]) ? s["de"] : undefined,
      ate: isDay(s["ate"]) ? s["ate"] : undefined,
    });
  },
  head: () => pageHead("Progressão", "Evolução das cargas em cada exercício ao longo do tempo."),
  component: Progressao,
});

function Progressao() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const history = useHistory();
  const profile = useProfile();
  const [picker, setPicker] = useState(false);
  const remember = useAction(saveProfile, ["profile"]);

  const list = useMemo(() => [...history.values()].sort((a, b) => a.name.localeCompare(b.name, "pt-BR")), [history]);
  const key = search.exercicio ?? profile.last_progress_exercise_key ?? undefined;
  const ex = key ? history.get(key) : undefined;

  // Guarda o último exercício consultado para o card do Início.
  const consulted = search.exercicio && history.has(search.exercicio) ? search.exercicio : undefined;
  const { mutate } = remember;
  useEffect(() => {
    if (consulted && consulted !== profile.last_progress_exercise_key) mutate({ last_progress_exercise_key: consulted });
  }, [consulted, profile.last_progress_exercise_key, mutate]);

  const set = (patch: Partial<{ [K in keyof Search]: Search[K] | undefined }>) =>
    void navigate({ to: ".", search: clean<Search>({ ...search, ...patch }), replace: true });

  if (list.length === 0) {
    return (
      <div>
        <PageHeader title="Progressão" />
        <EmptyState title="Ainda sem dados" text="O gráfico de progressão aparece depois do seu primeiro treino registrado." />
      </div>
    );
  }

  return (
    <div>
      <PageHeader title="Progressão" />
      {ex ? (
        <>
          <button
            type="button"
            className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-2xl bg-card p-4 text-left"
            onClick={() => setPicker(true)}
          >
            <span className="min-w-0">
              <span className="label-caps block">Exercício</span>
              <span className="mt-1 block truncate text-2xl font-bold">{ex.name}</span>
            </span>
            <ChevronDown className="size-5 text-muted-foreground" />
          </button>
          <ExerciseView key={ex.key} ex={ex} search={search} set={set} />
        </>
      ) : (
        <>
          <p className="mb-3 text-muted-foreground">Escolha um exercício para ver a evolução das cargas.</p>
          <ExerciseList list={list} onPick={(k) => set({ exercicio: k })} />
        </>
      )}

      <FormDialog open={picker} onOpenChange={setPicker} title="Escolher exercício" description="Só aparecem exercícios com séries registradas.">
        <ExerciseList
          list={list}
          onPick={(k) => {
            setPicker(false);
            set({ exercicio: k });
          }}
        />
      </FormDialog>
    </div>
  );
}

function ExerciseList({ list, onPick }: { list: ExerciseHistory[]; onPick: (key: string) => void }) {
  const [q, setQ] = useState("");
  const shown = list.filter((e) => e.name.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <div>
      <label className="relative block">
        <span className="sr-only">Buscar exercício</span>
        <SearchIcon className="absolute top-1/2 left-4 size-4 -translate-y-1/2 text-muted-foreground" />
        <input className={`${fieldCls} h-12 pl-11 text-base font-medium`} placeholder="Buscar exercício" value={q} onChange={(e) => setQ(e.target.value)} />
      </label>
      <ul className="mt-3 max-h-[50dvh] space-y-2 overflow-y-auto">
        {shown.map((e) => (
          <li key={e.key}>
            <button
              type="button"
              className="grid min-h-14 w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl bg-secondary/50 px-4 text-left active:bg-secondary"
              onClick={() => onPick(e.key)}
            >
              <span className="truncate font-semibold">{e.name}</span>
              <span className="text-sm text-muted-foreground">
                {e.sessions.length} {e.sessions.length === 1 ? "treino" : "treinos"}
              </span>
            </button>
          </li>
        ))}
        {shown.length === 0 ? <li className="py-4 text-center text-muted-foreground">Nenhum exercício encontrado.</li> : null}
      </ul>
    </div>
  );
}

interface Point {
  session: Session;
  m: SessionMetrics;
}
function best(points: Point[], f: (m: SessionMetrics) => number): Point | undefined {
  return points.reduce<Point | undefined>((b, p) => (!b || f(p.m) > f(b.m) ? p : b), undefined);
}

function ExerciseView({
  ex,
  search,
  set,
}: {
  ex: ExerciseHistory;
  search: Search;
  set: (patch: Partial<{ [K in keyof Search]: Search[K] | undefined }>) => void;
}) {
  const [selected, setSelected] = useState<number | null>(null);
  const metric = METRICS.find((m) => m.id === search.metrica) ?? METRICS[0];
  const today = todayStr();

  const points = useMemo(() => {
    let from: string | undefined;
    let to: string | undefined;
    if (search.periodo === "4s") from = addDaysStr(today, -27);
    else if (search.periodo === "3m") from = addDaysStr(today, -91);
    else if (search.periodo === "12m") from = addDaysStr(today, -365);
    else if (search.periodo === "custom") {
      from = search.de;
      to = search.ate;
    }
    const out: Point[] = [];
    for (const s of ex.sessions) {
      const m = sessionMetrics(s.sets);
      if (m && (!from || s.date >= from) && (!to || s.date <= to)) out.push({ session: s, m });
    }
    return out;
  }, [ex, search.periodo, search.de, search.ate, today]);

  useEffect(() => setSelected(null), [points, search.metrica]);

  if (!metric) return null;
  const val = (p: Point) => p.m[metric.id];
  const show = (n: number) => `${fmtNum(n, metric.dec)} ${metric.unit}`;
  const first = points[0];
  const last = points[points.length - 1];
  const sel = selected !== null ? points[selected] : undefined;
  const record = best(points, (m) => m.maxLoad);
  const topVolume = best(points, (m) => m.volume);
  const top1rm = best(points, (m) => m.e1rm);
  const stagnant = isStagnant(ex.sessions);
  const ranges = repRangeRecords(ex.sessions);
  const diff = first && last ? last.m.maxLoad - first.m.maxLoad : 0;

  return (
    <div className="mt-4 space-y-3">
      {stagnant ? (
        <p className="rounded-xl bg-secondary/60 px-4 py-3 text-sm text-muted-foreground">Sem progresso há 4 treinos</p>
      ) : null}

      <Card>
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
          {METRICS.map((m) => (
            <Chip key={m.id} active={m.id === metric.id} onClick={() => set({ metrica: m.id === "maxLoad" ? undefined : m.id })}>
              {m.label}
            </Chip>
          ))}
        </div>

        <div className="mt-4 border-l-2 border-primary pl-3">
          <p className="text-sm text-muted-foreground">
            {metric.label} ({metric.unit}){metric.id === "e1rm" ? " — valor estimado (Epley)" : ""}
          </p>
          <p className="text-2xl font-bold">{sel ? show(val(sel)) : last ? show(val(last)) : "—"}</p>
          <p className="text-sm text-muted-foreground">
            {sel ? fmtFull(sel.session.date) : last ? `Último treino • ${fmtFull(last.session.date)}` : "Sem treinos no período"}
          </p>
        </div>

        {points.length >= 2 ? (
          <div className="mt-3">
            <TrendChart
              data={points.map((p) => ({ label: fmtShort(p.session.date), value: Number(val(p).toFixed(2)) }))}
              selected={selected}
              onSelect={setSelected}
            />
            {sel ? (
              <Link
                to="/historico/$treinoId"
                params={{ treinoId: sel.session.workoutId }}
                className="mt-2 flex min-h-11 items-center justify-center rounded-xl bg-secondary text-sm font-semibold"
              >
                Abrir treino de {fmtFull(sel.session.date)}
              </Link>
            ) : (
              <p className="mt-2 text-center text-xs text-subtle">Toque em um ponto para ver a data e o valor exato.</p>
            )}
          </div>
        ) : (
          <p className="mt-4 rounded-xl bg-secondary/50 px-4 py-6 text-center text-sm text-muted-foreground">
            {points.length === 1
              ? "Só há um treino neste período. A progressão aparece a partir do segundo treino."
              : "Nenhum treino com este exercício no período escolhido."}
          </p>
        )}

        <div className="-mx-4 mt-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
          {PERIODS.map((p) => (
            <Chip key={p.label} active={search.periodo === p.id} onClick={() => set({ periodo: p.id })}>
              {p.label}
            </Chip>
          ))}
        </div>
        {search.periodo === "custom" ? (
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
      </Card>

      {points.length > 0 ? (
        <Card>
          <p className="text-lg font-semibold">Indicadores do período</p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Stat label="Recorde de carga" value={record ? `${fmtNum(record.m.maxLoad)} kg` : "—"} sub={record ? fmtFull(record.session.date) : undefined} />
            <Stat label="Melhor 1RM estimada" value={top1rm ? `${fmtNum(top1rm.m.e1rm, 1)} kg` : "—"} sub={top1rm ? fmtFull(top1rm.session.date) : undefined} />
            <Stat label="Maior volume em um treino" value={topVolume ? `${fmtNum(topVolume.m.volume, 0)} kg` : "—"} sub={topVolume ? fmtFull(topVolume.session.date) : undefined} />
            <Stat label="Treinos com o exercício" value={points.length} sub={last ? `Último: ${fmtFull(last.session.date)}` : undefined} />
          </div>
          {first && last && points.length >= 2 ? (
            <div className="mt-2 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl bg-secondary/50 p-3.5">
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground">Carga máxima: primeiro → último treino</p>
                <p className="mt-1 text-xl font-bold">
                  {fmtNum(first.m.maxLoad)} kg → {fmtNum(last.m.maxLoad)} kg
                </p>
              </div>
              <DeltaBadge tone={toneOf(diff)}>
                {fmtSigned(diff)} kg
                {first.m.maxLoad > 0 ? ` (${fmtSigned((diff / first.m.maxLoad) * 100, 1)}%)` : ""}
              </DeltaBadge>
            </div>
          ) : null}
        </Card>
      ) : null}

      <Card>
        <p className="text-lg font-semibold">Recordes por faixa de repetições</p>
        <p className="text-sm text-muted-foreground">Melhor carga já registrada em cada faixa.</p>
        <ul className="mt-3 divide-y divide-border">
          {ranges.map((r) => (
            <li key={r.label} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-3">
              <span className="text-muted-foreground">{r.label}</span>
              <span className="text-right">
                <span className="font-bold">{r.weight === null ? "—" : `${fmtNum(r.weight)} kg`}</span>
                {r.date ? <span className="ml-2 text-sm text-subtle">{fmtFull(r.date)}</span> : null}
              </span>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
