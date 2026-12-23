import { useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ChevronRight, LineChart, LogOut, Pencil, Plus, Scale, Trash2, Trophy } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { CommitmentDialog, ConfirmDialog, FormDialog } from "@/components/dialogs";
import { btnPrimary, btnSecondary, Card, Field, iconBtn, PageHeader, Stat } from "@/components/mt";
import {
  useAchievements,
  useAction,
  useCommitments,
  useGoals,
  useProfile,
  useWeights,
} from "@/hooks/use-app-data";
import { supabase } from "@/integrations/supabase/client";
import { ageOn, daysUntil, goalForWeek, splitCommitments, weekStart } from "@/lib/calc";
import {
  deleteCommitment,
  saveProfile,
  saveRunGoal,
  saveWeeklyGoal,
  saveWeight,
  type Commitment,
} from "@/lib/data";
import { runGoalForWeek } from "@/lib/runs";
import { deleteMyAccount } from "@/lib/account.functions";
import { callName, fmtDayLong, fmtNum, parseDecimal, todayStr } from "@/lib/format";
import { pageHead } from "@/lib/head";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/perfil")({
  head: () => pageHead("Meu Perfil", "Seus dados pessoais e atalhos de evolução."),
  component: Perfil,
});

function Perfil() {
  const profile = useProfile();
  const weights = useWeights();
  const { user } = Route.useRouteContext();
  const navigate = Route.useNavigate();
  const qc = useQueryClient();
  const current = weights[0];
  const goals = useGoals();
  const commitments = useCommitments();
  const today = todayStr();
  const currentGoal = goalForWeek(goals, today);
  const { upcoming, past } = splitCommitments(commitments, today);
  const [dialog, setDialog] = useState<{ open: boolean; entry: Commitment | null }>({
    open: false,
    entry: null,
  });
  const [erasing, setErasing] = useState(false);
  const [removing, setRemoving] = useState<Commitment | null>(null);
  const del = useAction(deleteCommitment, ["commitments"], { success: "Evento excluído." });

  const [name, setName] = useState(profile.full_name);
  const [nickname, setNickname] = useState(profile.nickname);
  const achievements = useAchievements();
  const [birth, setBirth] = useState(profile.birth_date ?? "");
  const age = profile.birth_date ? ageOn(profile.birth_date, today) : profile.age;
  const [height, setHeight] = useState(
    profile.height_cm === null ? "" : fmtNum(profile.height_cm, 1),
  );
  const [weight, setWeight] = useState(current ? fmtNum(current.weight_kg) : "");
  const [goal, setGoal] = useState(String(currentGoal));
  const currentKm = runGoalForWeek(profile.run_goals, today);
  const [kmGoal, setKmGoal] = useState(currentKm ? fmtNum(currentKm, 1) : "");

  // Os dados ficam travados até tocar em Editar, para não mudar nada sem querer.
  const [editing, setEditing] = useState(false);
  const cancel = () => {
    setName(profile.full_name);
    setNickname(profile.nickname);
    setBirth(profile.birth_date ?? "");
    setHeight(profile.height_cm === null ? "" : fmtNum(profile.height_cm, 1));
    setWeight(current ? fmtNum(current.weight_kg) : "");
    setGoal(String(currentGoal));
    setKmGoal(currentKm ? fmtNum(currentKm, 1) : "");
    setEditing(false);
  };

  const save = useAction(
    async () => {
      // A idade passa a vir da data de nascimento; sem ela, fica a idade que já estava salva.
      const a = birth ? ageOn(birth, todayStr()) : profile.age;
      const h = parseDecimal(height);
      const kg = parseDecimal(weight);
      await saveProfile({
        full_name: name.trim(),
        nickname: nickname.trim(),
        age: a,
        height_cm: h,
        birth_date: birth || null,
      });
      // Um peso diferente vira uma nova pesagem de hoje; as anteriores ficam no histórico.
      if (kg !== null && kg !== current?.weight_kg) await saveWeight({ date: todayStr(), kg });
      // A nova meta vale a partir desta semana; as semanas anteriores mantêm a meta que tinham.
      const g = Number(goal);
      if (g !== currentGoal || goals.length === 0)
        await saveWeeklyGoal({ weekStart: weekStart(todayStr()), goal: g });
      // Meta de km segue a mesma regra: vale desta semana em diante.
      const k = kmGoal.trim() ? parseDecimal(kmGoal) : null;
      if (k !== currentKm) await saveRunGoal({ weekStart: weekStart(todayStr()), km: k });
    },
    ["profile", "weights", "goals"],
    { success: "Perfil atualizado.", onDone: () => setEditing(false) },
  );

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const a = birth ? ageOn(birth, today) : null;
    const h = parseDecimal(height);
    const kg = parseDecimal(weight);
    if (!name.trim()) return void toast.error("Informe seu nome.");
    if (a !== null && (a < 10 || a > 120))
      return void toast.error("Informe uma data de nascimento válida.");
    if (height.trim() && (h === null || h < 80 || h > 260))
      return void toast.error("Informe a altura em centímetros, por exemplo 178.");
    if (weight.trim() && (kg === null || kg <= 0 || kg > 500))
      return void toast.error("Informe um peso válido, por exemplo 78,5.");
    const g = Number(goal);
    if (!goal.trim() || !Number.isInteger(g) || g < 1 || g > 14)
      return void toast.error("Informe a meta semanal em treinos, de 1 a 14.");
    const k = parseDecimal(kmGoal);
    if (kmGoal.trim() && (k === null || k <= 0 || k > 500))
      return void toast.error("Informe a meta de corrida em km por semana, por exemplo 20.");
    save.mutate(undefined);
  };

  const signOut = async () => {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    await navigate({ to: "/auth", replace: true });
  };

  return (
    <div>
      <PageHeader title="Meu Perfil" back={false} />
      {/* Dados da conta e atalhos no mesmo cartão. */}
      <Card className="overflow-hidden p-0">
        <div className="p-4">
          <p className="text-2xl font-bold">{callName(profile) || "Sem nome"}</p>
          {profile.nickname ? <p className="truncate">{profile.full_name}</p> : null}
          <p className="truncate text-muted-foreground">{user.email}</p>
          <div className="mt-4 grid grid-cols-3 gap-2">
            <Stat label="Idade" value={age ?? "—"} sub={age ? "anos" : undefined} />
            <Stat
              label="Altura"
              value={profile.height_cm === null ? "—" : fmtNum(profile.height_cm, 1)}
              sub={profile.height_cm === null ? undefined : "cm"}
            />
            <Stat
              label="Peso atual"
              value={current ? fmtNum(current.weight_kg) : "—"}
              sub={current ? "kg" : undefined}
            />
          </div>
        </div>
        <nav className="divide-y divide-border border-t border-border">
          <Link
            to="/conquistas"
            className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-4 py-3.5 active:bg-secondary/50"
          >
            <Trophy className="size-5 text-primary" strokeWidth={1.5} />
            <span className="min-w-0">
              <span className="block font-semibold">Conquistas</span>
              <span className="block truncate text-sm text-muted-foreground">
                Nível {achievements.level.level} • {achievements.unlockedCount} de{" "}
                {achievements.medals.length} medalhas
              </span>
            </span>
            <ChevronRight className="size-5 text-muted-foreground" />
          </Link>
          <Link
            to="/peso"
            className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-4 py-3.5 active:bg-secondary/50"
          >
            <Scale className="size-5 text-primary" strokeWidth={1.5} />
            <span className="font-semibold">Evolução do Peso</span>
            <ChevronRight className="size-5 text-muted-foreground" />
          </Link>
          <Link
            to="/progressao"
            className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-4 py-3.5 active:bg-secondary/50"
          >
            <LineChart className="size-5 text-primary" strokeWidth={1.5} />
            <span className="font-semibold">Progressão de cargas</span>
            <ChevronRight className="size-5 text-muted-foreground" />
          </Link>
        </nav>
      </Card>

      <form onSubmit={submit} className="mt-4 space-y-3" noValidate>
        <h2 className="label-caps">Meus dados</h2>
        <fieldset disabled={!editing} className="m-0 min-w-0 space-y-3 border-0 p-0">
          <Field
            label="Nome completo"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={100}
            autoComplete="name"
          />
          <div className="grid grid-cols-2 gap-3">
            <Field
              label="Apelido"
              placeholder="Opcional"
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              maxLength={30}
              autoComplete="nickname"
            />
            <Field
              label="Nascimento"
              type="date"
              value={birth}
              max={today}
              onChange={(e) => setBirth(e.target.value)}
            />
            <Field
              label="Altura (cm)"
              inputMode="decimal"
              value={height}
              onChange={(e) => setHeight(e.target.value)}
              maxLength={6}
            />
            <Field
              label="Peso atual (kg)"
              inputMode="decimal"
              value={weight}
              onChange={(e) => setWeight(e.target.value)}
              maxLength={6}
            />
            <Field
              label="Treinos por semana"
              inputMode="numeric"
              value={goal}
              onChange={(e) => setGoal(e.target.value.replace(/\D/g, "").slice(0, 2))}
            />
            <Field
              id="meta-km"
              label="Km por semana"
              inputMode="decimal"
              placeholder="Sem meta"
              value={kmGoal}
              onChange={(e) => setKmGoal(e.target.value.replace(/[^\d.,]/g, "").slice(0, 5))}
            />
          </div>
        </fieldset>
        {editing ? (
          <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)] gap-2">
            <button
              type="button"
              className={btnSecondary}
              disabled={save.isPending}
              onClick={cancel}
            >
              Cancelar
            </button>
            <button type="submit" className={btnPrimary} disabled={save.isPending}>
              {save.isPending ? "Salvando…" : "Salvar"}
            </button>
          </div>
        ) : (
          <button type="button" className={btnSecondary} onClick={() => setEditing(true)}>
            <Pencil className="size-4" strokeWidth={1.75} />
            Editar
          </button>
        )}
      </form>

      <section id="compromissos" className="mt-6 scroll-mt-4">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
          <h2 className="label-caps">Meus eventos</h2>
          <button
            type="button"
            className="flex min-h-10 items-center gap-1.5 rounded-full bg-secondary px-4 text-sm font-semibold"
            onClick={() => setDialog({ open: true, entry: null })}
          >
            <Plus className="size-4" strokeWidth={2} />
            Adicionar
          </button>
        </div>
        {commitments.length === 0 ? (
          <Card className="mt-3">
            <p className="font-semibold">Nenhum evento cadastrado.</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Adicione sua próxima prova para acompanhar a contagem regressiva no Início.
            </p>
          </Card>
        ) : null}
        <CommitmentList
          title="Próximos eventos"
          items={upcoming}
          today={today}
          onEdit={(c) => setDialog({ open: true, entry: c })}
          onRemove={setRemoving}
        />
        <CommitmentList
          title="Eventos realizados"
          items={past}
          today={today}
          onEdit={(c) => setDialog({ open: true, entry: c })}
          onRemove={setRemoving}
        />
      </section>

      <CommitmentDialog
        open={dialog.open}
        entry={dialog.entry}
        onOpenChange={(open) => setDialog((d) => ({ ...d, open }))}
      />
      <ConfirmDialog
        open={!!removing}
        onOpenChange={() => setRemoving(null)}
        title="Excluir este evento?"
        text="Ele sai da sua lista de eventos e não poderá ser recuperado."
        onConfirm={() => removing && del.mutate(removing.id)}
      />

      <button type="button" className={`${btnSecondary} mt-6`} onClick={() => void signOut()}>
        <LogOut className="size-4" strokeWidth={1.75} />
        Sair da conta
      </button>
      <button
        type="button"
        className="mx-auto mt-2 block min-h-11 px-4 text-sm text-subtle"
        onClick={() => setErasing(true)}
      >
        Excluir conta
      </button>
      <FormDialog
        open={erasing}
        onOpenChange={setErasing}
        title="Excluir conta"
        description="Apaga a conta e todos os registros, sem volta."
      >
        {erasing ? <EraseForm userId={user.id} onDone={signOut} /> : null}
      </FormDialog>
    </div>
  );
}

/** Exclusão definitiva: só libera o botão depois de escrever EXCLUIR. */
function EraseForm({ userId, onDone }: { userId: string; onDone: () => Promise<void> }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await deleteMyAccount();
    } catch (err) {
      console.error(err);
      setBusy(false);
      return void toast.error("Não foi possível excluir a conta. Tente de novo.");
    }
    for (const k of Object.keys(localStorage))
      if (k.startsWith("mt:") && k.includes(userId)) localStorage.removeItem(k);
    await onDone();
    toast.success("Conta excluída.");
  };
  return (
    <form onSubmit={(e) => void submit(e)} className="space-y-3">
      <p className="text-sm text-muted-foreground">
        Treinos, corridas, alimentação, peso e medalhas são apagados para sempre. Não dá para
        recuperar.
      </p>
      <Field
        label="Escreva EXCLUIR para confirmar"
        value={text}
        onChange={(e) => setText(e.target.value)}
        autoComplete="off"
        autoCapitalize="characters"
      />
      <button
        type="submit"
        className={cn(btnPrimary, "bg-destructive text-destructive-foreground")}
        disabled={busy || text.trim().toUpperCase() !== "EXCLUIR"}
      >
        {busy ? "Excluindo…" : "Excluir para sempre"}
      </button>
    </form>
  );
}

function CommitmentList({
  title,
  items,
  today,
  onEdit,
  onRemove,
}: {
  title: string;
  items: Commitment[];
  today: string;
  onEdit: (c: Commitment) => void;
  onRemove: (c: Commitment) => void;
}) {
  if (items.length === 0) return null;
  return (
    <div className="mt-4">
      <h3 className="mb-2 text-sm text-muted-foreground">{title}</h3>
      <ul className="space-y-2">
        {items.map((c) => {
          const days = daysUntil(c.event_date, today);
          return (
            <li
              key={c.id}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2 rounded-2xl bg-card py-3 pr-1 pl-5"
            >
              <div className="min-w-0">
                <p className="font-semibold break-words">{c.name}</p>
                <p className="text-sm text-muted-foreground">
                  {fmtDayLong(c.event_date)}
                  {c.distance ? ` • ${c.distance}` : ""}
                </p>
                {c.personal_goal ? (
                  <p className="mt-0.5 text-sm break-words text-muted-foreground">
                    Objetivo: {c.personal_goal}
                  </p>
                ) : null}
                {days >= 0 ? (
                  <p className="mt-1 text-sm font-semibold text-primary">
                    {days === 0 ? "É hoje!" : days === 1 ? "Falta 1 dia" : `Faltam ${days} dias`}
                  </p>
                ) : null}
              </div>
              <div className="flex">
                <button
                  type="button"
                  aria-label={`Editar ${c.name}`}
                  className={iconBtn}
                  onClick={() => onEdit(c)}
                >
                  <Pencil className="size-4" strokeWidth={1.75} />
                </button>
                <button
                  type="button"
                  aria-label={`Excluir ${c.name}`}
                  className={iconBtn}
                  onClick={() => onRemove(c)}
                >
                  <Trash2 className="size-4" strokeWidth={1.75} />
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
