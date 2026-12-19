import { Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { useAction } from "@/hooks/use-app-data";
import { deleteWorkout, saveRun, saveRunRecord } from "@/lib/data";
import { fmtNum, parseDay, parseDecimal, todayStr } from "@/lib/format";
import {
  defaultRunTitle,
  fmtDuration,
  fmtPace,
  paceOf,
  RUN_DISTANCES,
  toSeconds,
  type Run,
  type RunDistance,
  type RunRecord,
} from "@/lib/runs";
import { ConfirmDialog, FormDialog } from "./dialogs";
import { btnPrimary, fieldCls } from "./mt";

/** Horário salvo da corrida: o original ao editar; hoje, agora; outro dia, 9h. */
function performedAtFor(date: string, original?: string): string {
  const d = parseDay(date);
  const t = original ? new Date(original) : date === todayStr() ? new Date() : null;
  if (t) d.setHours(t.getHours(), t.getMinutes(), t.getSeconds());
  else d.setHours(9); // fora dos horários das medalhas de madrugada, almoço e noite
  return d.toISOString();
}
function split(seconds: number): [string, string, string] {
  if (!seconds) return ["", "", ""];
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.round(seconds % 60);
  return [h ? String(h) : "", String(m), String(s).padStart(2, "0")];
}

/** Três campos curtos (h : min : s) para tempo. */
function TimeFields({
  value,
  onChange,
  label,
}: {
  value: [string, string, string];
  onChange: (v: [string, string, string]) => void;
  label: string;
}) {
  const parts = [
    { ph: "h", max: 2 },
    { ph: "min", max: 2 },
    { ph: "s", max: 2 },
  ];
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 text-sm text-muted-foreground">{label}</legend>
      <div className="grid grid-cols-[1fr_auto_1fr_auto_1fr] items-center gap-1.5">
        {parts.map((p, i) => (
          <div key={p.ph} className="contents">
            {i > 0 ? <span className="text-lg font-bold text-subtle">:</span> : null}
            <input
              className={`${fieldCls} px-2 text-center`}
              inputMode="numeric"
              placeholder={p.ph}
              aria-label={p.ph === "h" ? "Horas" : p.ph === "min" ? "Minutos" : "Segundos"}
              value={value[i]}
              onChange={(e) => {
                const next = [...value] as [string, string, string];
                next[i] = e.target.value.replace(/\D/g, "").slice(0, p.max);
                onChange(next);
              }}
            />
          </div>
        ))}
      </div>
    </fieldset>
  );
}

export function RunDialog({
  open,
  onOpenChange,
  run,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  run: Run | null;
}) {
  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={run ? "Editar corrida" : "Registrar corrida"}
      description="Informe a distância e o tempo total; o pace é calculado sozinho."
    >
      {open ? (
        <RunForm key={run?.id ?? "nova"} run={run} onDone={() => onOpenChange(false)} />
      ) : null}
    </FormDialog>
  );
}

function RunForm({ run, onDone }: { run: Run | null; onDone: () => void }) {
  const today = todayStr();
  const [title, setTitle] = useState(run?.title ?? "");
  const [date, setDate] = useState(run?.date ?? today);
  const [km, setKm] = useState(run ? fmtNum(run.distance_km) : "");
  const [time, setTime] = useState<[string, string, string]>(split(run?.duration_s ?? 0));
  const [confirm, setConfirm] = useState(false);
  const save = useAction(saveRun, ["workouts"], {
    success: run ? "Corrida atualizada." : "Corrida registrada.",
    onDone,
  });
  const del = useAction(deleteWorkout, ["workouts"], { success: "Corrida excluída.", onDone });

  const distance = parseDecimal(km);
  const seconds = toSeconds(...time);
  const pace = distance ? paceOf(seconds, distance) : null;
  const autoTitle = defaultRunTitle(
    run ? new Date(run.performed_at).getHours() : new Date().getHours(),
  );

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (distance === null || distance <= 0 || distance > 500)
      return void toast.error("Informe a distância em km, por exemplo 5,2.");
    if (seconds <= 0) return void toast.error("Informe o tempo total da corrida.");
    if (Number(time[1] || 0) > 59 || Number(time[2] || 0) > 59)
      return void toast.error("Minutos e segundos vão até 59.");
    if (!date) return void toast.error("Informe a data da corrida.");
    save.mutate({
      id: run?.id ?? null,
      title: title.trim() || autoTitle,
      date,
      performedAt: performedAtFor(date, run?.performed_at),
      distanceKm: distance,
      durationS: seconds,
    });
  };

  return (
    <form onSubmit={submit} className="space-y-3" noValidate>
      <label className="block">
        <span className="mb-2 block text-sm text-muted-foreground">Título</span>
        <input
          className={fieldCls}
          value={title}
          maxLength={80}
          placeholder={autoTitle}
          onChange={(e) => setTitle(e.target.value)}
        />
      </label>
      <div className="grid grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] gap-3">
        <label className="block min-w-0">
          <span className="mb-2 block text-sm text-muted-foreground">Distância (km)</span>
          <input
            className={fieldCls}
            inputMode="decimal"
            placeholder="0,0"
            value={km}
            onChange={(e) => setKm(e.target.value.replace(/[^\d.,]/g, "").slice(0, 6))}
          />
        </label>
        <label className="block min-w-0">
          <span className="mb-2 block text-sm text-muted-foreground">Data</span>
          <input
            type="date"
            className={`${fieldCls} px-3 text-base`}
            value={date}
            max={today}
            onChange={(e) => setDate(e.target.value)}
          />
        </label>
      </div>
      <TimeFields label="Tempo total" value={time} onChange={setTime} />

      <div className="grid grid-cols-2 rounded-xl bg-secondary/50 px-4 py-3">
        <div>
          <p className="text-xs text-muted-foreground">Pace</p>
          <p className="text-xl font-bold">
            {fmtPace(pace)} <span className="text-sm font-medium text-muted-foreground">/km</span>
          </p>
        </div>
        <div>
          <p className="text-xs text-muted-foreground">Tempo</p>
          <p className="text-xl font-bold">{seconds > 0 ? fmtDuration(seconds) : "—"}</p>
        </div>
      </div>

      <button type="submit" className={btnPrimary} disabled={save.isPending}>
        {save.isPending ? "Salvando…" : run ? "Salvar alterações" : "Salvar corrida"}
      </button>
      {run ? (
        <>
          <button
            type="button"
            className="mx-auto flex min-h-11 items-center gap-2 text-sm font-semibold text-muted-foreground"
            onClick={() => setConfirm(true)}
          >
            <Trash2 className="size-4" strokeWidth={1.75} />
            Excluir corrida
          </button>
          <ConfirmDialog
            open={confirm}
            onOpenChange={setConfirm}
            title="Excluir esta corrida?"
            text="Ela sai do histórico, do calendário e dos totais. Não dá para desfazer."
            onConfirm={() => del.mutate(run.id)}
          />
        </>
      ) : null}
    </form>
  );
}

export function RecordDialog({
  distance,
  record,
  onOpenChange,
}: {
  distance: RunDistance | null;
  record: RunRecord | undefined;
  onOpenChange: (o: boolean) => void;
}) {
  const d = RUN_DISTANCES.find((x) => x.id === distance);
  return (
    <FormDialog
      open={!!distance}
      onOpenChange={onOpenChange}
      title={d ? `Recorde dos ${d.label}` : "Recorde"}
      description="Seu melhor tempo nesta distância, mesmo de antes de usar o app."
    >
      {distance ? (
        <RecordForm
          key={distance}
          distance={distance}
          record={record}
          onDone={() => onOpenChange(false)}
        />
      ) : null}
    </FormDialog>
  );
}

function RecordForm({
  distance,
  record,
  onDone,
}: {
  distance: RunDistance;
  record: RunRecord | undefined;
  onDone: () => void;
}) {
  const [time, setTime] = useState<[string, string, string]>(split(record?.seconds ?? 0));
  const [date, setDate] = useState(record?.date ?? "");
  const save = useAction(saveRunRecord, ["profile"], { success: "Recorde salvo.", onDone });
  const km = RUN_DISTANCES.find((x) => x.id === distance)?.km ?? 1;
  const seconds = toSeconds(...time);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (seconds <= 0) return void toast.error("Informe o tempo do recorde.");
    if (Number(time[1] || 0) > 59 || Number(time[2] || 0) > 59)
      return void toast.error("Minutos e segundos vão até 59.");
    save.mutate({ distance, seconds, date: date || null });
  };

  return (
    <form onSubmit={submit} className="space-y-3" noValidate>
      <TimeFields label="Tempo" value={time} onChange={setTime} />
      <label className="block">
        <span className="mb-2 block text-sm text-muted-foreground">Data (opcional)</span>
        <input
          type="date"
          className={`${fieldCls} px-3 text-base`}
          value={date}
          max={todayStr()}
          onChange={(e) => setDate(e.target.value)}
        />
      </label>
      <p className="text-sm text-muted-foreground">
        Pace:{" "}
        <span className="font-semibold text-foreground">
          {fmtPace(seconds > 0 ? seconds / km : null)} /km
        </span>
      </p>
      <button type="submit" className={btnPrimary} disabled={save.isPending}>
        {save.isPending ? "Salvando…" : "Salvar recorde"}
      </button>
      {record ? (
        <button
          type="button"
          className="mx-auto flex min-h-11 items-center gap-2 text-sm font-semibold text-muted-foreground"
          onClick={() => save.mutate({ distance, seconds: null, date: null })}
        >
          <Trash2 className="size-4" strokeWidth={1.75} />
          Remover recorde informado
        </button>
      ) : null}
    </form>
  );
}
