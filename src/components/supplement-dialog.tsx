import { useState, type FormEvent } from "react";
import { useAction } from "@/hooks/use-app-data";
import { latestSchedule, type ScheduleVersion } from "@/lib/calc";
import { saveSupplement, type Supplement } from "@/lib/data";
import { todayStr } from "@/lib/format";
import { cn } from "@/lib/utils";
import { FormDialog } from "./dialogs";
import { btnPrimary, Field } from "./mt";

export const WEEKDAY_SHORT = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];
const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];

/** "Todos os dias", "Seg, Qua e Sex"... */
export function weekdaysLabel(days: number[]): string {
  const s = [...days].sort((a, b) => a - b);
  if (s.length === 7) return "Todos os dias";
  if (s.length === 0) return "Nenhum dia";
  const names = s.map((d) => WEEKDAY_SHORT[d] ?? "");
  return names.length === 1
    ? (names[0] ?? "")
    : `${names.slice(0, -1).join(", ")} e ${names[names.length - 1]}`;
}

/** Dia a partir do qual uma nova programação vale: hoje, sem passar por cima de uma programação que ainda vai começar. */
export function scheduleStart(
  versions: ScheduleVersion[],
  supplement: { id: string; start_date: string },
): string {
  const latest = latestSchedule(versions, supplement.id);
  return [todayStr(), supplement.start_date, latest?.valid_from ?? ""].sort().at(-1) ?? todayStr();
}

export function SupplementDialog({
  open,
  onOpenChange,
  entry,
  versions,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  entry: Supplement | null;
  versions: ScheduleVersion[];
}) {
  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={entry ? "Editar suplemento" : "Novo suplemento"}
      description={
        entry
          ? "Mudanças nos dias valem a partir de hoje; o histórico anterior continua igual."
          : "Escolha os dias da semana em que ele deve ser tomado."
      }
    >
      {open ? (
        <SupplementForm entry={entry} versions={versions} onDone={() => onOpenChange(false)} />
      ) : null}
    </FormDialog>
  );
}

function SupplementForm({
  entry,
  versions,
  onDone,
}: {
  entry: Supplement | null;
  versions: ScheduleVersion[];
  onDone: () => void;
}) {
  const current = entry ? latestSchedule(versions, entry.id) : undefined;
  const [name, setName] = useState(entry?.name ?? "");
  const [dosage, setDosage] = useState(entry?.dosage ?? "");
  const [notes, setNotes] = useState(entry?.notes ?? "");
  const [days, setDays] = useState<number[]>(current?.weekdays ?? ALL_DAYS);
  const [start, setStart] = useState(entry?.start_date ?? todayStr());
  const [end, setEnd] = useState(entry?.end_date ?? "");
  const [error, setError] = useState("");
  const save = useAction(saveSupplement, ["supplements", "schedules"], {
    success: entry ? "Suplemento atualizado." : "Suplemento adicionado.",
    onDone,
  });

  const toggle = (d: number) =>
    setDays((ds) =>
      ds.includes(d) ? ds.filter((x) => x !== d) : [...ds, d].sort((a, b) => a - b),
    );

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setError("Informe o nome do suplemento.");
    if (days.length === 0) return setError("Escolha ao menos um dia da semana.");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(start)) return setError("Informe a data de início.");
    if (end && end < start) return setError("A data de término precisa ser depois do início.");
    setError("");
    const changed =
      !current ||
      current.weekdays.length !== days.length ||
      current.weekdays.some((d) => !days.includes(d));
    save.mutate({
      ...(entry ? { id: entry.id } : {}),
      name: name.trim(),
      dosage: dosage.trim() || null,
      notes: notes.trim() || null,
      start_date: start,
      end_date: end || null,
      weekdays: days,
      active: current?.active ?? true,
      scheduleFrom:
        entry && changed ? scheduleStart(versions, { id: entry.id, start_date: start }) : null,
    });
  };

  return (
    <form className="space-y-4" onSubmit={submit} noValidate>
      <Field
        label="Nome"
        placeholder="Creatina"
        value={name}
        onChange={(e) => setName(e.target.value)}
        maxLength={80}
        autoFocus={!entry}
      />
      <Field
        label="Dosagem (opcional)"
        placeholder="5 g"
        value={dosage}
        onChange={(e) => setDosage(e.target.value)}
        maxLength={60}
      />
      <div>
        <div className="mb-2 flex items-center justify-between">
          <span className="text-sm text-muted-foreground">Dias da semana</span>
          <button
            type="button"
            className="text-sm font-semibold text-primary"
            onClick={() => setDays(days.length === 7 ? [] : ALL_DAYS)}
          >
            {days.length === 7 ? "Limpar" : "Todos os dias"}
          </button>
        </div>
        <div className="grid grid-cols-7 gap-1">
          {WEEKDAY_SHORT.map((label, d) => (
            <button
              key={label}
              type="button"
              aria-pressed={days.includes(d)}
              onClick={() => toggle(d)}
              className={cn(
                "h-11 rounded-lg text-xs font-semibold transition",
                days.includes(d)
                  ? "bg-primary text-primary-foreground"
                  : "bg-secondary text-muted-foreground",
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field
          label="Início"
          type="date"
          className="px-3 text-base"
          value={start}
          onChange={(e) => setStart(e.target.value)}
        />
        <Field
          label="Término (opcional)"
          type="date"
          className="px-3 text-base"
          value={end}
          min={start}
          onChange={(e) => setEnd(e.target.value)}
        />
      </div>
      <label className="block">
        <span className="mb-2 block text-sm text-muted-foreground">Observações (opcional)</span>
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          maxLength={280}
          rows={2}
          placeholder="Tomar após o treino"
          className="w-full rounded-xl bg-secondary px-4 py-3 text-base text-foreground outline-hidden placeholder:text-muted-foreground/50 focus-visible:ring-2 focus-visible:ring-primary"
        />
      </label>
      {error ? <p className="text-sm text-muted-foreground">{error}</p> : null}
      <button type="submit" className={btnPrimary} disabled={save.isPending}>
        {save.isPending ? "Salvando…" : "Salvar"}
      </button>
    </form>
  );
}
