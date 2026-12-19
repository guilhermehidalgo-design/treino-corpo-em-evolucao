import { useState, type FormEvent, type ReactNode } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useAction } from "@/hooks/use-app-data";
import { saveCommitment, saveWeight, type Commitment, type WeightEntry } from "@/lib/data";
import { fmtNum, parseDecimal, todayStr } from "@/lib/format";
import { btnPrimary, Field } from "./mt";

const sheet = "max-h-[90dvh] w-[calc(100%_-_2rem)] max-w-sm overflow-y-auto rounded-2xl border-0 bg-card p-4";

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  text,
  confirmLabel = "Excluir",
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  title: string;
  text: string;
  confirmLabel?: string;
  onConfirm: () => void;
}) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className={sheet}>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{text}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="gap-2">
          <AlertDialogCancel className="h-12 rounded-xl border-0 bg-secondary">Cancelar</AlertDialogCancel>
          <AlertDialogAction className="h-12 rounded-xl bg-foreground text-background hover:bg-foreground/90" onClick={onConfirm}>
            {confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export function FormDialog({
  open,
  onOpenChange,
  title,
  description,
  children,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={sheet}>
        <DialogHeader className="text-left">
          <DialogTitle>{title}</DialogTitle>
          {/* Só para leitores de tela: na tela, o título basta. */}
          <DialogDescription className="sr-only">{description}</DialogDescription>
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}

/** Diálogo com um único campo de texto (nome de ficha ou de exercício). */
export function NameDialog({
  open,
  onOpenChange,
  title,
  description,
  label,
  initial = "",
  placeholder,
  suggestions,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  title: string;
  description: string;
  label: string;
  initial?: string;
  placeholder?: string;
  suggestions?: string[];
  onSubmit: (name: string) => void;
}) {
  return (
    <FormDialog open={open} onOpenChange={onOpenChange} title={title} description={description}>
      {open ? (
        <NameForm label={label} initial={initial} placeholder={placeholder} suggestions={suggestions} onSubmit={onSubmit} />
      ) : null}
    </FormDialog>
  );
}
function NameForm({
  label,
  initial,
  placeholder,
  suggestions,
  onSubmit,
}: {
  label: string;
  initial: string;
  placeholder: string | undefined;
  suggestions: string[] | undefined;
  onSubmit: (name: string) => void;
}) {
  const [name, setName] = useState(initial);
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (name.trim()) onSubmit(name.trim());
      }}
    >
      <Field
        label={label}
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder={placeholder}
        maxLength={80}
        autoFocus
        list={suggestions ? "name-suggestions" : undefined}
      />
      {suggestions ? (
        <datalist id="name-suggestions">
          {suggestions.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
      ) : null}
      <button type="submit" className={btnPrimary} disabled={!name.trim()}>
        Salvar
      </button>
    </form>
  );
}

export function WeightDialog({
  open,
  onOpenChange,
  entry,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  entry?: WeightEntry | null;
}) {
  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={entry ? "Editar pesagem" : "Adicionar peso"}
      description="Cada pesagem fica guardada no seu histórico."
    >
      {open ? <WeightForm entry={entry ?? null} onDone={() => onOpenChange(false)} /> : null}
    </FormDialog>
  );
}
function WeightForm({ entry, onDone }: { entry: WeightEntry | null; onDone: () => void }) {
  const [date, setDate] = useState(entry?.entry_date ?? todayStr());
  const [kg, setKg] = useState(entry ? fmtNum(entry.weight_kg) : "");
  const [error, setError] = useState("");
  const save = useAction(saveWeight, ["weights"], { success: "Peso registrado.", onDone });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const n = parseDecimal(kg);
    if (n === null || n <= 0 || n > 500) return setError("Informe um peso válido, por exemplo 78,5.");
    if (!date) return setError("Informe a data da pesagem.");
    setError("");
    save.mutate(entry ? { id: entry.id, date, kg: n } : { date, kg: n });
  };
  return (
    <form className="space-y-3" onSubmit={submit}>
      <Field label="Data" type="date" value={date} max={todayStr()} onChange={(e) => setDate(e.target.value)} />
      <Field
        label="Peso (kg)"
        inputMode="decimal"
        placeholder="0,0"
        value={kg}
        onChange={(e) => setKg(e.target.value)}
        autoFocus={!entry}
      />
      {error ? <p className="text-sm text-muted-foreground">{error}</p> : null}
      <button type="submit" className={btnPrimary} disabled={save.isPending}>
        {save.isPending ? "Salvando…" : "Salvar"}
      </button>
    </form>
  );
}

export function CommitmentDialog({
  open,
  onOpenChange,
  entry,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  entry?: Commitment | null;
}) {
  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={entry ? "Editar compromisso" : "Novo compromisso"}
      description="Provas e desafios ficam guardados no seu perfil."
    >
      {open ? <CommitmentForm entry={entry ?? null} onDone={() => onOpenChange(false)} /> : null}
    </FormDialog>
  );
}
function CommitmentForm({ entry, onDone }: { entry: Commitment | null; onDone: () => void }) {
  const [name, setName] = useState(entry?.name ?? "");
  const [distance, setDistance] = useState(entry?.distance ?? "");
  const [goal, setGoal] = useState(entry?.personal_goal ?? "");
  const [date, setDate] = useState(entry?.event_date ?? "");
  const [error, setError] = useState("");
  const save = useAction(saveCommitment, ["commitments"], { success: "Compromisso salvo.", onDone });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setError("Informe o nome do evento.");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return setError("Informe a data do evento.");
    setError("");
    save.mutate({
      ...(entry ? { id: entry.id } : {}),
      name: name.trim(),
      distance: distance.trim() || null,
      personal_goal: goal.trim() || null,
      event_date: date,
    });
  };
  return (
    <form className="space-y-3" onSubmit={submit} noValidate>
      <Field label="Nome do evento" value={name} onChange={(e) => setName(e.target.value)} maxLength={100} autoFocus={!entry} />
      <div className="grid grid-cols-2 gap-3">
        <Field label="Distância" placeholder="21 km" value={distance} onChange={(e) => setDistance(e.target.value)} maxLength={30} />
        <Field label="Data do evento" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
      </div>
      <Field label="Objetivo pessoal (opcional)" placeholder="Completar a prova" value={goal} onChange={(e) => setGoal(e.target.value)} maxLength={140} />
      {error ? <p className="text-sm text-muted-foreground">{error}</p> : null}
      <button type="submit" className={btnPrimary} disabled={save.isPending}>
        {save.isPending ? "Salvando…" : "Salvar"}
      </button>
    </form>
  );
}
