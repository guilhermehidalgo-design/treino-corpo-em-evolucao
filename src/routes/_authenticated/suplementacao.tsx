import { NutritionSwitch } from "@/components/nutrition-switch";
import { createFileRoute } from "@tanstack/react-router";
import { Check, Pause, Pencil, Pill, Play, Plus, Trash2, X } from "lucide-react";
import { useMemo, useState } from "react";
import { ConfirmDialog } from "@/components/dialogs";
import { TrendChart, type ChartPoint } from "@/components/line-chart";
import {
  Card,
  Chip,
  DeltaBadge,
  EmptyState,
  iconBtn,
  PageHeader,
  toneOf as deltaTone,
} from "@/components/mt";
import { MiniStat, MonthNav, monthShort, ProgressBar } from "@/components/rotina";
import { scheduleStart, SupplementDialog, weekdaysLabel } from "@/components/supplement-dialog";
import { ToneCalendar, ToneDot } from "@/components/tone-calendar";
import { useAction, useSupplementData } from "@/hooks/use-app-data";
import {
  addDays,
  adherence,
  dosesForDay,
  latestSchedule,
  monthRange,
  pointsDiff,
  shiftMonth,
  summarizeDoses,
  supplementDayTone,
  weekStart,
  type Adherence,
  type Dose,
  type Tone,
} from "@/lib/calc";
import { deleteSupplement, saveSchedule, setDose, type Supplement } from "@/lib/data";
import {
  fmtFull,
  fmtNum,
  fmtShort,
  fmtSigned,
  fmtTime,
  fmtWeekdayShort,
  todayStr,
} from "@/lib/format";
import { clean, isDay, pageHead } from "@/lib/head";
import { cn } from "@/lib/utils";

type Aba = "calendario" | "historico" | "desempenho";
interface Search {
  aba?: Aba;
  dia?: string;
  mes?: string;
  item?: string;
}

export const Route = createFileRoute("/_authenticated/suplementacao")({
  validateSearch: (s: Record<string, unknown>): Search => {
    const a = s["aba"];
    const m = s["mes"];
    const i = s["item"];
    return clean<Search>({
      aba: a === "calendario" || a === "historico" || a === "desempenho" ? a : undefined,
      dia: isDay(s["dia"]) ? s["dia"] : undefined,
      mes: typeof m === "string" && /^\d{4}-\d{2}$/.test(m) ? m : undefined,
      item: typeof i === "string" ? i : undefined,
    });
  },
  head: () =>
    pageHead(
      "Suplementação",
      "Sua rotina de suplementos: registro do dia, calendário, histórico e adesão.",
    ),
  component: Suplementacao,
});

const TABS: { id: Aba | undefined; label: string }[] = [
  { id: undefined, label: "Hoje" },
  { id: "calendario", label: "Calendário" },
  { id: "historico", label: "Histórico" },
  { id: "desempenho", label: "Desempenho" },
];

const SUPPLEMENT_LEGEND: { tone: Tone; label: string }[] = [
  { tone: "good", label: "Todos tomados" },
  { tone: "warn", label: "Parte tomada" },
  { tone: "bad", label: "Nenhum tomado" },
  { tone: "none", label: "Sem programação" },
];

type SetSearch = (patch: Partial<{ [K in keyof Search]: Search[K] | undefined }>) => void;

function Suplementacao() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const set: SetSearch = (patch) =>
    void navigate({ to: ".", search: clean<Search>({ ...search, ...patch }), replace: true });

  return (
    <div>
      <PageHeader title="Nutrição" back={false} />
      <NutritionSwitch current="/suplementacao" />
      <div className="-mx-5 mb-4 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none]">
        {TABS.map((t) => (
          <Chip
            key={t.label}
            active={search.aba === t.id}
            onClick={() => set({ aba: t.id, dia: undefined, item: undefined })}
          >
            {t.label}
          </Chip>
        ))}
      </div>
      <div key={search.aba ?? "hoje"} className="animate-page">
        {search.aba === "calendario" ? (
          <CalendarView search={search} set={set} />
        ) : search.aba === "historico" ? (
          <HistoryView search={search} set={set} />
        ) : search.aba === "desempenho" ? (
          <PerformanceView />
        ) : (
          <TodayView />
        )}
      </div>
    </div>
  );
}

// ---------- Hoje ----------

function TodayView() {
  const { supplements, versions, index } = useSupplementData();
  const today = todayStr();
  const doses = dosesForDay(supplements, versions, index, today, today);
  const sum = summarizeDoses(doses);
  const [dialog, setDialog] = useState<{ open: boolean; entry: Supplement | null }>({
    open: false,
    entry: null,
  });
  const [removing, setRemoving] = useState<Supplement | null>(null);
  const del = useAction(deleteSupplement, ["supplements"], {
    success: "Suplemento excluído. O histórico continua guardado.",
  });
  const pause = useAction(saveSchedule, ["schedules"]);
  const mine = supplements.filter((s) => !s.deleted_on);

  return (
    <div className="space-y-4">
      <section>
        <div className="mb-3 grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3">
          <h2 className="label-caps">Doses de hoje</h2>
          {sum.total > 0 ? (
            <span className="text-sm text-muted-foreground">
              <span className="font-semibold text-foreground">{sum.taken}</span> de {sum.total}{" "}
              tomados
            </span>
          ) : null}
        </div>
        {sum.total > 0 && sum.taken === sum.total ? (
          <Card className="mb-3 animate-page bg-primary-soft ring-1 ring-primary">
            <p className="card-title text-primary">Rotina concluída!</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Todos os suplementos programados para hoje foram registrados.
            </p>
          </Card>
        ) : null}
        {doses.length === 0 ? (
          <Card>
            <p className="font-semibold">Dia sem suplementação</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {mine.length === 0
                ? "Cadastre seus suplementos abaixo para montar a rotina."
                : "Nenhum suplemento programado para hoje."}
            </p>
          </Card>
        ) : (
          <ul className="space-y-2">
            {doses.map((d) => (
              <DoseRow key={d.supplement.id} dose={d} date={today} today={today} />
            ))}
          </ul>
        )}
      </section>

      <section className="pt-4">
        <div className="mb-3 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
          <h2 className="label-caps">Meus suplementos</h2>
          <button
            type="button"
            className="flex min-h-10 items-center gap-1.5 rounded-full bg-secondary px-4 text-sm font-semibold"
            onClick={() => setDialog({ open: true, entry: null })}
          >
            <Plus className="size-4" strokeWidth={2} />
            Adicionar
          </button>
        </div>
        {mine.length === 0 ? (
          <EmptyState
            title="Nenhum suplemento cadastrado"
            text="Adicione creatina, whey, vitaminas… e escolha os dias da semana de cada um."
          />
        ) : (
          <ul className="space-y-2">
            {mine.map((s) => {
              const v = latestSchedule(versions, s.id);
              const ended = !!s.end_date && s.end_date < today;
              const active = !!v?.active && !ended;
              return (
                <li
                  key={s.id}
                  className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2 rounded-2xl bg-card py-3 pr-1 pl-5"
                >
                  <div className="min-w-0">
                    <p className="font-semibold break-words">{s.name}</p>
                    <p className="text-sm text-muted-foreground">
                      {s.dosage ? `${s.dosage} · ` : ""}
                      {weekdaysLabel(v?.weekdays ?? [])}
                    </p>
                    <p
                      className={cn(
                        "mt-1.5 flex items-center gap-1.5 text-xs font-medium",
                        active ? "text-primary" : "text-subtle",
                      )}
                    >
                      <span
                        aria-hidden
                        className={cn(
                          "size-1.5 rounded-full transition-colors",
                          active ? "bg-primary" : "bg-subtle",
                        )}
                      />
                      {ended
                        ? `Encerrado em ${fmtFull(s.end_date ?? "")}`
                        : active
                          ? s.start_date > today
                            ? `Começa em ${fmtShort(s.start_date)}`
                            : "Ativo"
                          : "Pausado"}
                    </p>
                    {s.notes ? (
                      <p className="mt-1 text-sm break-words text-muted-foreground">{s.notes}</p>
                    ) : null}
                  </div>
                  <div className="flex">
                    {v && !ended ? (
                      <button
                        type="button"
                        aria-label={v.active ? `Pausar ${s.name}` : `Reativar ${s.name}`}
                        className={iconBtn}
                        disabled={pause.isPending}
                        onClick={() =>
                          pause.mutate({
                            supplementId: s.id,
                            validFrom: scheduleStart(versions, s),
                            weekdays: v.weekdays,
                            active: !v.active,
                          })
                        }
                      >
                        {v.active ? (
                          <Pause className="size-4" strokeWidth={1.75} />
                        ) : (
                          <Play className="size-4" strokeWidth={1.75} />
                        )}
                      </button>
                    ) : null}
                    <button
                      type="button"
                      aria-label={`Editar ${s.name}`}
                      className={iconBtn}
                      onClick={() => setDialog({ open: true, entry: s })}
                    >
                      <Pencil className="size-4" strokeWidth={1.75} />
                    </button>
                    <button
                      type="button"
                      aria-label={`Excluir ${s.name}`}
                      className={iconBtn}
                      onClick={() => setRemoving(s)}
                    >
                      <Trash2 className="size-4" strokeWidth={1.75} />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <SupplementDialog
        open={dialog.open}
        entry={dialog.entry}
        versions={versions}
        onOpenChange={(open) => setDialog((d) => ({ ...d, open }))}
      />
      <ConfirmDialog
        open={!!removing}
        onOpenChange={() => setRemoving(null)}
        title="Excluir este suplemento?"
        text="Ele sai da sua rotina a partir de hoje. Os registros dos dias anteriores continuam no histórico."
        onConfirm={() => removing && del.mutate({ id: removing.id, today })}
      />
    </div>
  );
}

/** Uma dose de um dia: marcar como tomada, registrar que não tomou ou corrigir. */
function DoseRow({ dose, date, today }: { dose: Dose<Supplement>; date: string; today: string }) {
  const act = useAction(setDose, ["doses"]);
  const s = dose.supplement;
  const mark = (status: "taken" | "missed" | null) =>
    act.mutate({ supplementId: s.id, date, status });
  const future = date > today;
  const busy = act.isPending;
  // Mostra o novo estado na hora; se a gravação falhar, volta ao que está salvo.
  const pending = busy && act.variables ? act.variables.status : undefined;
  if (pending !== undefined)
    dose = {
      ...dose,
      status: pending ?? (date < today ? "missed" : "pending"),
      recorded: pending !== null,
      confirmedAt: pending ? new Date().toISOString() : null,
    };

  return (
    <li
      className={cn(
        "rounded-2xl bg-card p-4 ring-1 ring-transparent transition-shadow duration-300",
        dose.status === "taken" && "ring-primary/40",
      )}
    >
      <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3">
        <span
          className={cn(
            "flex size-10 shrink-0 items-center justify-center rounded-xl transition-colors duration-300",
            dose.status === "taken"
              ? "bg-primary text-primary-foreground"
              : dose.status === "missed"
                ? "bg-secondary text-subtle"
                : "bg-secondary text-primary",
          )}
        >
          {dose.status === "taken" ? (
            <Check key="t" className="size-5 animate-pop" strokeWidth={2.5} />
          ) : dose.status === "missed" ? (
            <X key="m" className="size-5 animate-pop" strokeWidth={2} />
          ) : (
            <Pill className="size-5" strokeWidth={1.75} />
          )}
        </span>
        <div className="min-w-0">
          <p className="font-semibold break-words">{s.name}</p>
          <p className="text-sm text-muted-foreground">
            {s.dosage ? `${s.dosage} · ` : ""}
            {future
              ? "Programado"
              : dose.status === "taken"
                ? `Tomado${dose.confirmedAt ? ` • registrado às ${fmtTime(dose.confirmedAt)}` : ""}`
                : dose.status === "missed"
                  ? dose.recorded
                    ? `Não tomado${dose.confirmedAt ? ` • registrado às ${fmtTime(dose.confirmedAt)}` : ""}`
                    : "Não tomado (sem registro)"
                  : "Pendente"}
          </p>
        </div>
      </div>
      {future ? null : dose.status === "pending" ? (
        <div className="mt-3 grid grid-cols-[minmax(0,1fr)_auto] gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => mark("taken")}
            className="min-h-12 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-50"
          >
            Marcar como tomado
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => mark("missed")}
            className="min-h-12 rounded-xl bg-secondary px-4 text-sm font-semibold disabled:opacity-50"
          >
            Não tomei
          </button>
        </div>
      ) : (
        <div className="mt-3 flex flex-wrap gap-2">
          {dose.status !== "taken" ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => mark("taken")}
              className="min-h-10 rounded-full bg-primary-soft px-4 text-sm font-semibold text-primary disabled:opacity-50"
            >
              Marcar como tomado
            </button>
          ) : null}
          {dose.status === "taken" && date < today ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => mark("missed")}
              className="min-h-10 rounded-full bg-secondary px-4 text-sm font-semibold disabled:opacity-50"
            >
              Marcar como não tomado
            </button>
          ) : null}
          {dose.recorded && date === today ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => mark(null)}
              className="min-h-10 rounded-full bg-secondary px-4 text-sm font-semibold disabled:opacity-50"
            >
              Desfazer registro
            </button>
          ) : null}
        </div>
      )}
    </li>
  );
}

// ---------- Calendário ----------

function CalendarView({ search, set }: { search: Search; set: SetSearch }) {
  const { supplements, versions, index } = useSupplementData();
  const today = todayStr();
  const month = search.mes ?? (search.dia ?? today).slice(0, 7);
  const day = search.dia ?? today;
  const doses = dosesForDay(supplements, versions, index, day, today);
  const sum = summarizeDoses(doses);

  return (
    <div className="space-y-4">
      <Card>
        <ToneCalendar
          month={month}
          onMonth={(mes) => set({ mes })}
          toneOf={(d) =>
            supplementDayTone(dosesForDay(supplements, versions, index, d, today), d, today)
          }
          selected={day}
          onSelect={(dia) => set({ dia, mes: dia.slice(0, 7) })}
          legend={SUPPLEMENT_LEGEND}
        />
      </Card>
      <section>
        <div className="mb-3 grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3">
          <h2 className="font-semibold">{day === today ? "Hoje" : fmtWeekdayShort(day)}</h2>
          {doses.length > 0 && day <= today ? (
            <span className="text-sm text-muted-foreground">
              {sum.taken} de {sum.total} tomados
            </span>
          ) : null}
        </div>
        {doses.length === 0 ? (
          <Card>
            <p className="text-muted-foreground">Nenhum suplemento programado neste dia.</p>
          </Card>
        ) : (
          <ul className="space-y-2">
            {doses.map((d) => (
              <DoseRow key={d.supplement.id} dose={d} date={day} today={today} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

// ---------- Histórico ----------

function HistoryView({ search, set }: { search: Search; set: SetSearch }) {
  const { supplements, versions, index } = useSupplementData();
  const today = todayStr();
  const month = search.mes ?? today.slice(0, 7);
  const { from, to } = monthRange(month);
  const selected = supplements.find((s) => s.id === search.item);
  const list = useMemo(() => (selected ? [selected] : supplements), [selected, supplements]);

  const days = useMemo(() => {
    const out: { date: string; doses: Dose<Supplement>[] }[] = [];
    for (let d = to < today ? to : today; d >= from; d = addDays(d, -1))
      out.push({ date: d, doses: dosesForDay(list, versions, index, d, today) });
    return out;
  }, [list, versions, index, from, to, today]);
  const adh = adherence(list, versions, index, from, to, today);

  return (
    <div className="space-y-4">
      <MonthNav month={month} onMonth={(mes) => set({ mes })} />
      {supplements.length > 0 ? (
        <div className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none]">
          <Chip active={!selected} onClick={() => set({ item: undefined })}>
            Rotina geral
          </Chip>
          {supplements.map((s) => (
            <Chip key={s.id} active={selected?.id === s.id} onClick={() => set({ item: s.id })}>
              {s.name}
              {s.deleted_on ? " (excluído)" : ""}
            </Chip>
          ))}
        </div>
      ) : null}

      <AdherenceCard title={selected ? `${selected.name} no mês` : "Resumo do mês"} a={adh} />

      {from > today ? (
        <Card>
          <p className="text-muted-foreground">Esse mês ainda não começou.</p>
        </Card>
      ) : (
        <ul className="space-y-2">
          {days.map(({ date, doses }) => {
            const sum = summarizeDoses(doses);
            if (selected && doses.length === 0) return null;
            return (
              <li key={date} className="rounded-2xl bg-card p-4">
                <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3">
                  <ToneDot tone={supplementDayTone(doses, date, today)} />
                  <p className="font-semibold">{date === today ? "Hoje" : fmtWeekdayShort(date)}</p>
                  <p className="text-sm text-muted-foreground">
                    {doses.length === 0
                      ? "Sem programação"
                      : selected
                        ? ""
                        : `${sum.taken} de ${sum.total} tomados`}
                  </p>
                </div>
                {doses.length > 0 ? (
                  <ul className="mt-2 space-y-1 pl-6 text-sm">
                    {doses.map((d) => (
                      <li
                        key={d.supplement.id}
                        className="grid grid-cols-[minmax(0,1fr)_auto] gap-2"
                      >
                        <span className="truncate text-muted-foreground">{d.supplement.name}</span>
                        <span className={d.status === "taken" ? "text-primary" : "text-subtle"}>
                          {d.status === "taken"
                            ? "Tomado"
                            : d.status === "missed"
                              ? "Não tomado"
                              : "Pendente"}
                          {d.confirmedAt ? ` • ${fmtTime(d.confirmedAt)}` : ""}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-1 pl-6 text-sm text-subtle">
                    Nenhum suplemento estava programado.
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

// ---------- Desempenho ----------

function PerformanceView() {
  const { supplements, versions, index } = useSupplementData();
  const today = todayStr();

  const d = useMemo(() => {
    const w = weekStart(today);
    const pw = addDays(w, -7);
    const ym = today.slice(0, 7);
    const pm = shiftMonth(ym, -1);
    const a = (from: string, to: string) =>
      adherence(supplements, versions, index, from, to, today);
    const month = a(monthRange(ym).from, monthRange(ym).to);
    const months: ChartPoint[] = [];
    for (let i = 5; i >= 0; i--) {
      const m = shiftMonth(ym, -i);
      const r = a(monthRange(m).from, monthRange(m).to);
      if (r.percent !== null) months.push({ label: monthShort(m), value: r.percent });
    }
    const weeks: ChartPoint[] = [];
    for (let i = 7; i >= 0; i--) {
      const ws = addDays(w, -7 * i);
      const r = a(ws, addDays(ws, 6));
      if (r.percent !== null) weeks.push({ label: fmtShort(ws), value: r.percent });
    }
    return {
      week: a(w, addDays(w, 6)),
      prevWeek: a(pw, addDays(pw, 6)),
      month,
      prevMonth: a(monthRange(pm).from, monthRange(pm).to),
      months,
      weeks,
      bySupplement: supplements
        .map((s) => ({
          s,
          r: adherence([s], versions, index, monthRange(ym).from, monthRange(ym).to, today),
        }))
        .filter((x) => x.r.scheduled > 0),
    };
  }, [supplements, versions, index, today]);

  if (supplements.length === 0) {
    return (
      <EmptyState
        title="Ainda sem dados"
        text="Cadastre seus suplementos e registre as doses para ver sua adesão aqui."
      />
    );
  }
  const chart =
    d.months.length >= 2
      ? { title: "Adesão por mês", data: d.months }
      : d.weeks.length >= 2
        ? { title: "Adesão por semana", data: d.weeks }
        : null;

  return (
    <div className="space-y-4">
      <AdherenceCard
        title="Desempenho semanal"
        a={d.week}
        prev={d.prevWeek}
        prevLabel="com a semana anterior"
      />
      <AdherenceCard
        title="Desempenho mensal"
        a={d.month}
        prev={d.prevMonth}
        prevLabel="com o mês anterior"
      />
      <Card>
        <p className="text-lg font-semibold">{chart?.title ?? "Evolução da consistência"}</p>
        {chart ? (
          <div className="mt-3">
            <TrendChart data={chart.data} height={180} />
          </div>
        ) : (
          <p className="mt-2 text-sm text-muted-foreground">
            O gráfico aparece depois de duas semanas com doses programadas.
          </p>
        )}
      </Card>
      {d.bySupplement.length > 0 ? (
        <Card>
          <p className="text-lg font-semibold">Por suplemento no mês</p>
          <ul className="mt-3 space-y-3">
            {d.bySupplement.map(({ s, r }) => (
              <li key={s.id}>
                <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 text-sm">
                  <span className="truncate">{s.name}</span>
                  <span className="text-muted-foreground">
                    <span className="font-semibold text-foreground">
                      {fmtNum(r.percent ?? 0, 1)}%
                    </span>{" "}
                    • {r.taken}/{r.scheduled}
                  </span>
                </div>
                <ProgressBar percent={r.percent ?? 0} />
              </li>
            ))}
          </ul>
        </Card>
      ) : null}
    </div>
  );
}

function AdherenceCard({
  title,
  a,
  prev,
  prevLabel,
}: {
  title: string;
  a: Adherence;
  prev?: Adherence;
  prevLabel?: string;
}) {
  const diff = prev ? pointsDiff(a.percent, prev.percent) : null;
  return (
    <Card>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <p className="card-title">{title}</p>
        {diff !== null ? (
          <DeltaBadge tone={deltaTone(diff)}>{fmtSigned(diff, 1)} p.p.</DeltaBadge>
        ) : null}
      </div>
      {a.percent === null ? (
        <p className="mt-2 text-muted-foreground">
          Nenhuma dose programada até agora nesse período.
        </p>
      ) : (
        <>
          <p className="mt-2 text-4xl font-bold">
            <span className="text-primary">{fmtNum(a.percent, 1)}%</span>{" "}
            <span className="text-base font-medium text-muted-foreground">
              de adesão
            </span>
          </p>
          <ProgressBar percent={a.percent} />
          <div className="mt-4 grid grid-cols-3 gap-2">
            <MiniStat label="Programadas" value={a.scheduled} />
            <MiniStat label="Tomadas" value={a.taken} accent />
            <MiniStat label="Não tomadas" value={a.missed} />
          </div>
          {prev && prevLabel ? (
            <p className="mt-3 text-sm text-muted-foreground">
              {diff === null
                ? `Sem dados ${prevLabel} para comparar.`
                : `Comparação ${prevLabel}: ${fmtSigned(diff, 1)} pontos percentuais.`}
            </p>
          ) : null}
        </>
      )}
    </Card>
  );
}
