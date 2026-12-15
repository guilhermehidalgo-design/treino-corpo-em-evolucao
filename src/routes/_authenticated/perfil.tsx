import { useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ChevronRight, LineChart, LogOut, Scale } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { btnPrimary, btnSecondary, Card, Field, PageHeader, Stat } from "@/components/mt";
import { useAction, useProfile, useWeights } from "@/hooks/use-app-data";
import { supabase } from "@/integrations/supabase/client";
import { saveProfile, saveWeight } from "@/lib/data";
import { fmtNum, parseDecimal, todayStr } from "@/lib/format";
import { pageHead } from "@/lib/head";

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

  const [name, setName] = useState(profile.full_name);
  const [age, setAge] = useState(profile.age?.toString() ?? "");
  const [height, setHeight] = useState(profile.height_cm === null ? "" : fmtNum(profile.height_cm, 1));
  const [weight, setWeight] = useState(current ? fmtNum(current.weight_kg) : "");

  const save = useAction(
    async () => {
      const a = age.trim() ? Number(age) : null;
      const h = parseDecimal(height);
      const kg = parseDecimal(weight);
      await saveProfile({ full_name: name.trim(), age: a, height_cm: h });
      // Um peso diferente vira uma nova pesagem de hoje; as anteriores ficam no histórico.
      if (kg !== null && kg !== current?.weight_kg) await saveWeight({ date: todayStr(), kg });
    },
    ["profile", "weights"],
    { success: "Perfil atualizado." },
  );

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const a = age.trim() ? Number(age) : null;
    const h = parseDecimal(height);
    const kg = parseDecimal(weight);
    if (!name.trim()) return void toast.error("Informe seu nome.");
    if (a !== null && (!Number.isInteger(a) || a < 10 || a > 120)) return void toast.error("Informe uma idade válida.");
    if (height.trim() && (h === null || h < 80 || h > 260)) return void toast.error("Informe a altura em centímetros, por exemplo 178.");
    if (weight.trim() && (kg === null || kg <= 0 || kg > 500)) return void toast.error("Informe um peso válido, por exemplo 78,5.");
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
      <Card>
        <p className="text-2xl font-bold">{profile.full_name || "Sem nome"}</p>
        <p className="truncate text-muted-foreground">{user.email}</p>
        <div className="mt-4 grid grid-cols-3 gap-2">
          <Stat label="Idade" value={profile.age ?? "—"} sub={profile.age ? "anos" : undefined} />
          <Stat label="Altura" value={profile.height_cm === null ? "—" : fmtNum(profile.height_cm, 1)} sub={profile.height_cm === null ? undefined : "cm"} />
          <Stat label="Peso atual" value={current ? fmtNum(current.weight_kg) : "—"} sub={current ? "kg" : undefined} />
        </div>
      </Card>

      <div className="mt-4 space-y-2">
        <Link to="/peso" className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-2xl bg-card p-4">
          <Scale className="size-5 text-primary" strokeWidth={1.5} />
          <span className="font-semibold">Evolução do Peso</span>
          <ChevronRight className="size-5 text-muted-foreground" />
        </Link>
        <Link to="/progressao" className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-2xl bg-card p-4">
          <LineChart className="size-5 text-primary" strokeWidth={1.5} />
          <span className="font-semibold">Progressão de cargas</span>
          <ChevronRight className="size-5 text-muted-foreground" />
        </Link>
      </div>

      <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
        <h2 className="label-caps">Editar dados</h2>
        <Field label="Nome completo" value={name} onChange={(e) => setName(e.target.value)} maxLength={100} autoComplete="name" />
        <div className="grid grid-cols-2 gap-3">
          <Field label="Idade" inputMode="numeric" value={age} onChange={(e) => setAge(e.target.value.replace(/\D/g, "").slice(0, 3))} />
          <Field label="Altura (cm)" inputMode="decimal" value={height} onChange={(e) => setHeight(e.target.value)} maxLength={6} />
        </div>
        <Field label="Peso atual (kg)" inputMode="decimal" value={weight} onChange={(e) => setWeight(e.target.value)} maxLength={6} />
        <p className="text-sm text-muted-foreground">Alterar o peso aqui cria uma nova pesagem de hoje na Evolução do Peso.</p>
        <button type="submit" className={btnPrimary} disabled={save.isPending}>
          {save.isPending ? "Salvando…" : "Salvar"}
        </button>
      </form>

      <button type="button" className={`${btnSecondary} mt-6`} onClick={() => void signOut()}>
        <LogOut className="size-4" strokeWidth={1.75} />
        Sair da conta
      </button>
    </div>
  );
}
