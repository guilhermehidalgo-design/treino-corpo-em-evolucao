import { createFileRoute } from "@tanstack/react-router";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { ConfirmDialog, WeightDialog } from "@/components/dialogs";
import { TrendChart } from "@/components/line-chart";
import { btnPrimary, Card, Chip, DeltaBadge, fieldCls, iconBtn, PageHeader, Stat } from "@/components/mt";
import { useAction, useWeights } from "@/hooks/use-app-data";
import { deleteWeight, type WeightEntry } from "@/lib/data";
import { addDaysStr, fmtFull, fmtMonthYear, fmtNum, fmtShort, fmtSigned, todayStr } from "@/lib/format";
import { clean, isDay, pageHead } from "@/lib/head";

type Visao = "mensal" | "custom";
interface Search {
  novo?: boolean;
  visao?: Visao;
  de?: string;
  ate?: string;
}

export const Route = createFileRoute("/_authenticated/peso")({
  validateSearch: (s: Record<string, unknown>): Search => {
    const v = s["visao"];
    return clean<Search>({
      novo: s["novo"] === true || s["novo"] === "true" ? true : undefined,
      visao: v === "mensal" || v === "custom" ? v : undefined,
      de: isDay(s["de"]) ? s["de"] : undefined,
      ate: isDay(s["ate"]) ? s["ate"] : undefined,
    });
  },
  head: () => pageHead("Evolução do Peso", "Registre seu peso corporal e acompanhe a evolução."),
  component: Peso,
});

function Peso() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const weights = useWeights(); // mais recente primeiro
  const [dialog, setDialog] = useState<{ open: boolean; entry: WeightEntry | null }>({ open: !!search.novo, entry: null });
  const [removing, setRemoving] = useState<WeightEntry | null>(null);
  const del = useAction(deleteWeight, ["weights"], { success: "Pesagem excluída." });
  const today = todayStr();
  const set = (patch: Partial<{ [K in keyof Search]: Search[K] | undefined }>) =>
    void navigate({ to: ".", search: clean<Search>({ ...search, novo: undefined, ...patch }), replace: true });

  const current = weights[0];
  const previous = weights[1];
  const first = weights[weights.length - 1];
  const values = weights.map((w) => w.weight_kg);

  const chart = useMemo(() => {
    const asc = [...weights].reverse();
    if (search.visao === "mensal") {
      const months = new Map<string, number[]>();
      for (const w of asc) {
        const k = w.entry_date.slice(0, 7);
        months.set(k, [...(months.get(k) ?? []), w.weight_kg]);
      }
      return [...months.entries()].slice(-12).map(([k, v]) => ({
        label: `${k.slice(5)}/${k.slice(2, 4)}`,
        value: Number((v.reduce((a, b) => a + b, 0) / v.length).toFixed(2)),
        caption: `Média de ${fmtMonthYear(`${k}-01`)}`,
      }));
    }
    const from = search.visao === "custom" ? search.de : addDaysStr(today, -83);
    const to = search.visao === "custom" ? search.ate : undefined;
    return asc
      .filter((w) => (!from || w.entry_date >= from) && (!to || w.entry_date <= to))
      .map((w) => ({ label: fmtShort(w.entry_date), value: w.weight_kg, caption: fmtFull(w.entry_date) }));
  }, [weights, search.visao, search.de, search.ate, today]);
  const [selected, setSelected] = useState<number | null>(null);
  const sel = selected !== null ? chart[selected] : undefined;
  const lastPoint = chart[chart.length - 1];

  return (
    <div>
      <PageHeader title="Evolução do Peso" />
      <p className="label-caps mb-3">Acompanhamento corporal</p>

      <Card>
        <p className="label-caps">Peso atual</p>
        {current ? (
          <>
            <div className="mt-2 flex flex-wrap items-end gap-3">
              <p className="text-4xl font-bold">{fmtNum(current.weight_kg)} kg</p>
              {first && first.id !== current.id ? (
                <DeltaBadge tone={current.weight_kg === first.weight_kg ? "flat" : "up"} className="mb-1.5">
                  {fmtSigned(current.weight_kg - first.weight_kg)} kg
                </DeltaBadge>
              ) : null}
            </div>
            <p className="mt-2 text-muted-foreground">
              {first && first.id !== current.id ? "Desde o primeiro registro" : `Registrado em ${fmtFull(current.entry_date)}`}
            </p>
          </>
        ) : (
          <p className="mt-2 text-muted-foreground">Registre seu peso para começar a acompanhar a evolução.</p>
        )}
      </Card>

      <Card className="mt-4">
        <p className="text-xl font-semibold">Histórico de evolução</p>
        <div className="-mx-5 mt-3 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none]">
          <Chip active={!search.visao} onClick={() => { setSelected(null); set({ visao: undefined }); }}>
            Semanal
          </Chip>
          <Chip active={search.visao === "mensal"} onClick={() => { setSelected(null); set({ visao: "mensal" }); }}>
            Mensal
          </Chip>
          <Chip active={search.visao === "custom"} onClick={() => { setSelected(null); set({ visao: "custom" }); }}>
            Personalizado
          </Chip>
        </div>
        <p className="mt-2 text-xs text-subtle">
          {search.visao === "mensal" ? "Média de cada mês, últimos 12 meses" : search.visao === "custom" ? "Pesagens entre as datas escolhidas" : "Cada pesagem das últimas 12 semanas"}
        </p>
        {search.visao === "custom" ? (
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

        {chart.length >= 2 ? (
          <>
            <div className="mt-4 border-l-2 border-primary pl-3">
              <p className="text-sm text-muted-foreground">{(sel ?? lastPoint)?.caption}</p>
              <p className="text-xl font-bold">{fmtNum((sel ?? lastPoint)?.value ?? 0)} kg</p>
            </div>
            <div className="mt-2">
              <TrendChart data={chart} selected={selected} onSelect={setSelected} />
            </div>
          </>
        ) : (
          <p className="mt-4 rounded-xl bg-secondary/50 px-4 py-6 text-center text-sm text-muted-foreground">
            {chart.length === 1 ? "O gráfico aparece a partir da segunda pesagem neste período." : "Nenhuma pesagem neste período."}
          </p>
        )}
      </Card>

      <button type="button" className={`${btnPrimary} mt-4`} onClick={() => setDialog({ open: true, entry: null })}>
        <Plus className="size-5" strokeWidth={2.5} />
        Registrar peso
      </button>

      {current && first ? (
        <div className="mt-4 grid grid-cols-2 gap-2">
          <Stat label="Primeiro peso" value={`${fmtNum(first.weight_kg)} kg`} sub={fmtFull(first.entry_date)} />
          <Stat label="Peso atual" value={`${fmtNum(current.weight_kg)} kg`} sub={fmtFull(current.entry_date)} />
          <Stat label="Diferença desde o primeiro" value={`${fmtSigned(current.weight_kg - first.weight_kg)} kg`} />
          <Stat label="Variação da última pesagem" value={previous ? `${fmtSigned(current.weight_kg - previous.weight_kg)} kg` : "—"} />
          <Stat label="Maior peso" value={`${fmtNum(Math.max(...values))} kg`} />
          <Stat label="Menor peso" value={`${fmtNum(Math.min(...values))} kg`} />
        </div>
      ) : null}

      {weights.length > 0 ? (
        <section className="mt-6">
          <h2 className="label-caps mb-3">Pesagens</h2>
          <ul className="space-y-2">
            {weights.map((w, i) => {
              const prev = weights[i + 1];
              return (
                <li key={w.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-2xl bg-card py-2 pr-1 pl-5">
                  <div className="min-w-0">
                    <p className="text-lg font-semibold">{fmtNum(w.weight_kg)} kg</p>
                    <p className="text-sm text-muted-foreground">
                      {fmtFull(w.entry_date)}
                      {prev ? ` • ${fmtSigned(w.weight_kg - prev.weight_kg)} kg` : ""}
                    </p>
                  </div>
                  <div className="flex">
                    <button type="button" aria-label={`Editar pesagem de ${fmtFull(w.entry_date)}`} className={iconBtn} onClick={() => setDialog({ open: true, entry: w })}>
                      <Pencil className="size-4" strokeWidth={1.75} />
                    </button>
                    <button type="button" aria-label={`Excluir pesagem de ${fmtFull(w.entry_date)}`} className={iconBtn} onClick={() => setRemoving(w)}>
                      <Trash2 className="size-4" strokeWidth={1.75} />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      <WeightDialog open={dialog.open} entry={dialog.entry} onOpenChange={(open) => setDialog((d) => ({ ...d, open }))} />
      <ConfirmDialog
        open={!!removing}
        onOpenChange={() => setRemoving(null)}
        title="Excluir esta pesagem?"
        text="O gráfico e os indicadores serão atualizados."
        onConfirm={() => removing && del.mutate(removing.id)}
      />
    </div>
  );
}
