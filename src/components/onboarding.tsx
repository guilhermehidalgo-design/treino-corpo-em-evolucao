import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { useAction, useProfile } from "@/hooks/use-app-data";
import { supabase } from "@/integrations/supabase/client";
import { weekStart } from "@/lib/calc";
import { saveOnboarding } from "@/lib/data";
import { fmtNum, parseDecimal, todayStr } from "@/lib/format";
import { birthToText, maskDate, parseBirth, parseHeight, parseWeight } from "@/lib/onboarding";
import { cn } from "@/lib/utils";
import { startSeen } from "./achievement-toasts";
import { btnPrimary, Chip, Field, iconBtn } from "./mt";

const STEPS = 4;
const SUPPLEMENTS = [
  "Creatina",
  "Whey protein",
  "Pré-treino",
  "Cafeína",
  "Multivitamínico",
  "Ômega 3",
  "Vitamina D",
];
const OTHER = "Outro";

/** Cadastro do primeiro acesso: quatro telas curtas, gravadas de uma vez no final. */
export function Onboarding({ userId }: { userId: string }) {
  const profile = useProfile();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const today = todayStr();
  const [step, setStep] = useState(0);
  const [error, setError] = useState("");

  const [name, setName] = useState(profile.full_name);
  const [askName] = useState(!profile.full_name.trim());
  const [nickname, setNickname] = useState(profile.nickname);
  const [birth, setBirth] = useState(birthToText(profile.birth_date));
  const [height, setHeight] = useState(
    profile.height_cm === null ? "" : fmtNum(profile.height_cm, 1),
  );
  const [weight, setWeight] = useState("");
  const [workouts, setWorkouts] = useState<number | null>(null);
  const [km, setKm] = useState<number | "other" | null>(null);
  const [kmText, setKmText] = useState("");
  const [mealDays, setMealDays] = useState<number | null>(null);
  const [supps, setSupps] = useState<string[]>([]);
  const [doses, setDoses] = useState<Record<string, string>>({});
  const [otherName, setOtherName] = useState("");
  const [event, setEvent] = useState("");
  const [eventDate, setEventDate] = useState("");

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [step]);

  const save = useAction(
    saveOnboarding,
    ["goals", "mealGoals", "supplements", "schedules", "commitments", "weights", "profile"],
    {},
  );

  const problem = (): string => {
    if (step === 0) {
      if (!name.trim()) return "Informe seu nome.";
      if (!parseBirth(birth, today))
        return "Informe sua data de nascimento, por exemplo 14/03/1995.";
      if (parseHeight(height) === null)
        return "Informe sua altura em centímetros, por exemplo 178.";
      if (parseWeight(weight) === null) return "Informe seu peso em kg, por exemplo 78,5.";
    }
    if (step === 1) {
      if (workouts === null) return "Escolha quantos treinos você quer fazer por semana.";
      if (km === null) return "Escolha sua meta de corrida ou toque em “Não corro”.";
      const k = parseDecimal(kmText);
      if (km === "other" && (k === null || k <= 0 || k > 500))
        return "Informe quantos km por semana, por exemplo 25.";
    }
    if (step === 2) {
      if (mealDays === null) return "Escolha quantos dias ou toque em “Sem meta”.";
      if (supps.includes(OTHER) && !otherName.trim()) return "Informe o nome do outro suplemento.";
    }
    if (step === 3) {
      if (event.trim() && !eventDate) return "Informe a data do evento.";
      if (!event.trim() && eventDate) return "Informe o nome do evento.";
      if (eventDate && eventDate < today) return "A data do evento precisa ser de hoje em diante.";
    }
    return "";
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const p = problem();
    setError(p);
    if (p) return;
    if (step < STEPS - 1) return setStep(step + 1);
    const b = parseBirth(birth, today);
    const h = parseHeight(height);
    const kg = parseWeight(weight);
    if (!b || h === null || kg === null || workouts === null) return;
    startSeen(userId);
    save.mutate({
      today,
      weekStart: weekStart(today),
      name: name.trim(),
      nickname: nickname.trim(),
      birth: b,
      heightCm: h,
      kg,
      workouts,
      km: km === "other" ? parseDecimal(kmText) : km || null,
      mealDays: mealDays || null,
      supplements: supps.map((s) => ({
        name: s === OTHER ? otherName.trim() : s,
        dosage: doses[s]?.trim() || null,
      })),
      event: event.trim() ? { name: event.trim(), date: eventDate } : null,
    });
  };

  const back = () => {
    setError("");
    setStep(step - 1);
  };
  const signOut = async () => {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    await navigate({ to: "/auth", replace: true });
  };
  const toggle = (s: string) =>
    setSupps((x) => (x.includes(s) ? x.filter((y) => y !== s) : [...x, s]));
  const firstName = name.trim().split(" ")[0];

  return (
    <form
      onSubmit={submit}
      noValidate
      className="mx-auto flex min-h-dvh max-w-md flex-col px-5 pt-[calc(env(safe-area-inset-top)+0.75rem)]"
    >
      <header className="flex h-11 items-center gap-3">
        {step > 0 ? (
          <button
            type="button"
            aria-label="Voltar"
            className={cn(iconBtn, "-ml-2")}
            onClick={back}
            disabled={save.isPending}
          >
            <ArrowLeft className="size-5" />
          </button>
        ) : null}
        <div
          role="progressbar"
          aria-label="Etapa do cadastro"
          aria-valuemin={1}
          aria-valuemax={STEPS}
          aria-valuenow={step + 1}
          className="flex flex-1 gap-1.5"
        >
          {Array.from({ length: STEPS }, (_, i) => (
            <span
              key={i}
              className={cn("h-1 flex-1 rounded-full", i <= step ? "bg-primary" : "bg-secondary")}
            />
          ))}
        </div>
        {step === 0 ? (
          <button
            type="button"
            className="min-h-10 px-1 text-sm text-muted-foreground"
            onClick={() => void signOut()}
          >
            Sair
          </button>
        ) : null}
      </header>

      <div className="flex-1 pt-5 pb-6">
        {step === 0 ? (
          <>
            <Title>{askName || !firstName ? "Vamos começar" : `Vamos começar, ${firstName}`}</Title>
            <div className="space-y-3">
              {askName ? (
                <Field
                  label="Nome"
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={100}
                />
              ) : null}
              <Field
                label="Apelido (opcional)"
                placeholder="Como o app deve te chamar"
                autoComplete="nickname"
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                maxLength={30}
              />
              <Field
                label="Data de nascimento"
                inputMode="numeric"
                placeholder="dd/mm/aaaa"
                value={birth}
                onChange={(e) => setBirth(maskDate(e.target.value))}
              />
              <div className="grid grid-cols-2 gap-3">
                <Field
                  label="Altura (cm)"
                  inputMode="decimal"
                  placeholder="178"
                  value={height}
                  onChange={(e) => setHeight(e.target.value)}
                  maxLength={6}
                />
                <Field
                  label="Peso atual (kg)"
                  inputMode="decimal"
                  placeholder="78,5"
                  value={weight}
                  onChange={(e) => setWeight(e.target.value)}
                  maxLength={6}
                />
              </div>
            </div>
          </>
        ) : null}

        {step === 1 ? (
          <>
            <Title>Suas metas da semana</Title>
            <Group label="Treinos de musculação por semana">
              <div className="grid grid-cols-7 gap-1.5">
                {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                  <Option key={n} active={workouts === n} onClick={() => setWorkouts(n)}>
                    {n}
                  </Option>
                ))}
              </div>
            </Group>
            <Group label="Corrida por semana">
              <div className="grid grid-cols-4 gap-1.5">
                <Option active={km === 0} onClick={() => setKm(0)}>
                  Não corro
                </Option>
                {[5, 10, 15, 20, 30, 40].map((n) => (
                  <Option key={n} active={km === n} onClick={() => setKm(n)}>
                    {n} km
                  </Option>
                ))}
                <Option active={km === "other"} onClick={() => setKm("other")}>
                  Outra
                </Option>
              </div>
              {km === "other" ? (
                <div className="mt-3">
                  <Field
                    label="Quantos km por semana"
                    inputMode="decimal"
                    autoFocus
                    value={kmText}
                    onChange={(e) => setKmText(e.target.value.replace(/[^\d.,]/g, "").slice(0, 5))}
                  />
                </div>
              ) : null}
            </Group>
          </>
        ) : null}

        {step === 2 ? (
          <>
            <Title>Sua nutrição</Title>
            <Group label="Dias por semana seguindo o plano alimentar">
              <div className="grid grid-cols-3 gap-1.5">
                {[3, 4, 5, 6, 7].map((n) => (
                  <Option key={n} active={mealDays === n} onClick={() => setMealDays(n)}>
                    {n} dias
                  </Option>
                ))}
                <Option active={mealDays === 0} onClick={() => setMealDays(0)}>
                  Sem meta
                </Option>
              </div>
            </Group>
            <Group label="Suplementos que você toma (opcional)">
              <div className="flex flex-wrap gap-2">
                {[...SUPPLEMENTS, OTHER].map((s) => (
                  <Chip key={s} active={supps.includes(s)} onClick={() => toggle(s)}>
                    {s}
                  </Chip>
                ))}
              </div>
              {supps.length > 0 ? (
                <ul className="mt-4 space-y-2">
                  {supps.map((s) => (
                    <li key={s} className="grid grid-cols-[minmax(0,1fr)_8rem] items-center gap-3">
                      {s === OTHER ? (
                        <MiniInput
                          label="Nome do suplemento"
                          placeholder="Nome"
                          value={otherName}
                          onChange={setOtherName}
                          maxLength={80}
                        />
                      ) : (
                        <span className="truncate font-semibold">{s}</span>
                      )}
                      <MiniInput
                        label={`Dose de ${s}`}
                        placeholder="Dose"
                        value={doses[s] ?? ""}
                        onChange={(v) => setDoses((d) => ({ ...d, [s]: v }))}
                        maxLength={60}
                      />
                    </li>
                  ))}
                </ul>
              ) : null}
            </Group>
          </>
        ) : null}

        {step === 3 ? (
          <>
            <Title>Tem um evento marcado?</Title>
            <div className="space-y-4">
              <Field
                label="Nome do evento (opcional)"
                placeholder="Meia maratona"
                value={event}
                onChange={(e) => setEvent(e.target.value)}
                maxLength={100}
              />
              <Field
                label="Data"
                type="date"
                value={eventDate}
                min={today}
                onChange={(e) => setEventDate(e.target.value)}
              />
            </div>
          </>
        ) : null}
      </div>

      <footer className="safe-bottom sticky bottom-0 bg-background pt-2">
        {error ? (
          <p role="alert" className="mb-2 rounded-xl bg-secondary px-4 py-3 text-sm">
            {error}
          </p>
        ) : null}
        <button type="submit" className={btnPrimary} disabled={save.isPending}>
          {save.isPending
            ? "Salvando…"
            : step < STEPS - 1
              ? "Continuar"
              : event.trim() || eventDate
                ? "Concluir"
                : "Concluir sem evento"}
        </button>
      </footer>
    </form>
  );
}

function Title({ children }: { children: ReactNode }) {
  return (
    <h1 className="mb-6 text-[1.75rem] leading-tight font-extrabold tracking-tight">{children}</h1>
  );
}

function Group({ label, children }: { label: string; children: ReactNode }) {
  return (
    <fieldset className="mb-6 min-w-0">
      <legend className="mb-2 font-semibold">{label}</legend>
      {children}
    </fieldset>
  );
}

function Option({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "h-12 min-w-0 rounded-xl text-sm font-semibold",
        active ? "bg-primary text-primary-foreground" : "bg-secondary text-foreground",
      )}
    >
      {children}
    </button>
  );
}

function MiniInput({
  label,
  onChange,
  ...p
}: {
  label: string;
  placeholder: string;
  value: string;
  maxLength: number;
  onChange: (v: string) => void;
}) {
  return (
    <input
      aria-label={label}
      className="h-11 w-full min-w-0 rounded-xl bg-secondary px-3 text-base outline-hidden placeholder:text-muted-foreground/60 focus-visible:ring-2 focus-visible:ring-primary"
      onChange={(e) => onChange(e.target.value)}
      {...p}
    />
  );
}
