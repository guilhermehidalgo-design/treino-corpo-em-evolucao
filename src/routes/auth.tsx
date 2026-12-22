import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { Eye, EyeOff } from "lucide-react";
import { btnPrimary, Field, fieldBox, fieldInput, fieldLabel } from "@/components/mt";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { authErrorMessage, MIN_PASSWORD } from "@/lib/auth-errors";

type Modo = "entrar" | "criar" | "recuperar";

export const Route = createFileRoute("/auth")({
  validateSearch: (s: Record<string, unknown>): { modo?: Modo } => {
    const m = s["modo"];
    return m === "criar" || m === "recuperar" ? { modo: m } : {};
  },
  head: () => ({
    meta: [
      { title: "Entrar — EVOLUA" },
      { name: "description", content: "Entre ou crie sua conta no EVOLUA." },
      { property: "og:title", content: "Entrar — EVOLUA" },
      { property: "og:description", content: "Entre ou crie sua conta no EVOLUA." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

const TITLES: Record<Modo, string> = {
  entrar: "Que bom te ver.",
  criar: "Comece a evoluir.",
  recuperar: "Nova senha",
};
const SUBTITLES: Record<Modo, string> = {
  entrar: "Entre para registrar o treino de hoje.",
  criar: "Treinos, corrida e nutrição em um só lugar.",
  recuperar: "Informe seu e-mail para receber um link e criar uma nova senha.",
};

/** Senha com botão de mostrar e esconder. */
function PasswordField({ label, ...p }: React.ComponentProps<"input"> & { label: string }) {
  const [show, setShow] = useState(false);
  return (
    <div className={cn(fieldBox, "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 pr-1")}>
      <label className="min-w-0">
        <span className={fieldLabel}>{label}</span>
        <input type={show ? "text" : "password"} className={fieldInput} {...p} />
      </label>
      <button
        type="button"
        aria-label={show ? "Esconder senha" : "Mostrar senha"}
        aria-pressed={show}
        className="flex size-11 items-center justify-center rounded-lg text-muted-foreground"
        onClick={() => setShow(!show)}
      >
        {show ? (
          <EyeOff className="size-5" strokeWidth={1.75} />
        ) : (
          <Eye className="size-5" strokeWidth={1.75} />
        )}
      </button>
    </div>
  );
}

function AuthPage() {
  const modo = Route.useSearch().modo ?? "entrar";
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => {
      if (data.session) void navigate({ to: "/inicio", replace: true });
    });
  }, [navigate]);

  useEffect(() => {
    setError("");
    setNotice("");
  }, [modo]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setNotice("");
    const mail = email.trim();
    if (modo === "criar") {
      if (!name.trim()) return setError("Informe seu nome.");
      if (password.length < MIN_PASSWORD)
        return setError(`A senha deve ter pelo menos ${MIN_PASSWORD} caracteres.`);
      if (password !== confirm) return setError("As senhas são diferentes.");
    }
    setBusy(true);
    try {
      if (modo === "entrar") {
        const { error: err } = await supabase.auth.signInWithPassword({ email: mail, password });
        if (err) return setError(authErrorMessage(err));
        await navigate({ to: "/inicio", replace: true });
      } else if (modo === "criar") {
        const { data, error: err } = await supabase.auth.signUp({
          email: mail,
          password,
          options: { emailRedirectTo: window.location.origin, data: { full_name: name.trim() } },
        });
        if (err) return setError(authErrorMessage(err));
        if (data.user && data.user.identities?.length === 0)
          return setError("Este e-mail já está cadastrado.");
        if (data.session) await navigate({ to: "/inicio", replace: true });
        else
          setNotice(
            "Conta criada. Enviamos um link de confirmação para o seu e-mail — abra-o para entrar.",
          );
      } else {
        const { error: err } = await supabase.auth.resetPasswordForEmail(mail, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (err) return setError(authErrorMessage(err));
        setNotice("Se este e-mail tiver conta, você receberá um link para criar uma nova senha.");
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col px-6 pt-[max(env(safe-area-inset-top),2.5rem)] pb-[max(env(safe-area-inset-bottom),2rem)]">
      <div className="flex items-center gap-3">
        <img src="/favicon.svg" alt="" className="size-11 rounded-xl" />
        <div>
          <p className="text-xl leading-none font-extrabold tracking-tight">EVOLUA</p>
          <p className="mt-1 text-[0.6875rem] tracking-[0.14em] text-muted-foreground">
            UMA VIDA EM MOVIMENTO
          </p>
        </div>
      </div>

      {/* O formulário fica embaixo, perto do polegar. */}
      <form onSubmit={submit} className="mt-auto space-y-3 pt-12" noValidate>
        <h1 className="text-[2.125rem] leading-tight font-extrabold tracking-tight">
          {TITLES[modo]}
        </h1>
        <p className="-mt-1 pb-2 text-muted-foreground">{SUBTITLES[modo]}</p>

        {modo !== "recuperar" ? (
          <div
            role="tablist"
            aria-label="Entrar ou criar conta"
            className="grid grid-cols-2 gap-1 rounded-xl bg-secondary/60 p-1"
          >
            {(["entrar", "criar"] as const).map((m) => (
              <Link
                key={m}
                to="/auth"
                search={m === "criar" ? { modo: m } : {}}
                replace
                role="tab"
                aria-selected={modo === m}
                className={cn(
                  "flex min-h-10 items-center justify-center rounded-lg text-sm font-semibold",
                  modo === m ? "bg-foreground text-background" : "text-muted-foreground",
                )}
              >
                {m === "entrar" ? "Entrar" : "Criar conta"}
              </Link>
            ))}
          </div>
        ) : null}

        {modo === "criar" ? (
          <Field
            label="Nome"
            autoComplete="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={100}
          />
        ) : null}
        <Field
          label="E-mail"
          type="email"
          inputMode="email"
          autoComplete="email"
          autoCapitalize="none"
          enterKeyHint="next"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          maxLength={255}
        />
        {modo !== "recuperar" ? (
          <PasswordField
            label="Senha"
            autoComplete={modo === "criar" ? "new-password" : "current-password"}
            enterKeyHint={modo === "criar" ? "next" : "go"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            maxLength={72}
          />
        ) : null}
        {modo === "criar" ? (
          <PasswordField
            label="Confirmar senha"
            autoComplete="new-password"
            enterKeyHint="go"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            maxLength={72}
          />
        ) : null}
        {modo === "entrar" ? (
          <div className="-mt-1 flex justify-end">
            <Link
              to="/auth"
              search={{ modo: "recuperar" }}
              className="py-2 text-sm text-muted-foreground"
            >
              Esqueci minha senha
            </Link>
          </div>
        ) : null}

        {error ? (
          <p role="alert" className="rounded-xl bg-secondary px-4 py-3 text-sm">
            {error}
          </p>
        ) : null}
        {notice ? (
          <p role="status" className="rounded-xl bg-primary-soft px-4 py-3 text-sm text-primary">
            {notice}
          </p>
        ) : null}

        <button
          type="submit"
          className={cn(btnPrimary, "min-h-14")}
          disabled={busy || !email.trim() || (modo !== "recuperar" && !password)}
        >
          {busy
            ? "Aguarde…"
            : modo === "entrar"
              ? "Entrar"
              : modo === "criar"
                ? "Criar conta"
                : "Enviar link"}
        </button>
        {modo === "recuperar" ? (
          <Link
            to="/auth"
            replace
            className="flex min-h-11 items-center justify-center text-sm font-semibold text-primary"
          >
            Voltar para entrar
          </Link>
        ) : null}
      </form>
    </main>
  );
}
