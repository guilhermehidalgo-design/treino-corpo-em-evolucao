import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { btnPrimary, Field, Logo } from "@/components/mt";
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
      { title: "Entrar — My Training" },
      { name: "description", content: "Entre ou crie sua conta no My Training." },
      { property: "og:title", content: "Entrar — My Training" },
      { property: "og:description", content: "Entre ou crie sua conta no My Training." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

const TITLES: Record<Modo, string> = { entrar: "Entrar", criar: "Criar conta", recuperar: "Esqueci minha senha" };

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
      if (password.length < MIN_PASSWORD) return setError(`A senha deve ter pelo menos ${MIN_PASSWORD} caracteres.`);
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
        if (data.user && data.user.identities?.length === 0) return setError("Este e-mail já está cadastrado.");
        if (data.session) await navigate({ to: "/inicio", replace: true });
        else setNotice("Conta criada. Enviamos um link de confirmação para o seu e-mail — abra-o para entrar.");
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
    <main className="mx-auto flex min-h-dvh max-w-md flex-col px-6 py-12">
      <Logo />
      <form onSubmit={submit} className="mt-12 space-y-4" noValidate>
        <h1 className="text-3xl font-extrabold tracking-tight">{TITLES[modo]}</h1>
        {modo === "recuperar" ? (
          <p className="text-muted-foreground">Informe seu e-mail para receber um link e criar uma nova senha.</p>
        ) : null}
        {modo === "criar" ? (
          <Field label="Nome" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={100} />
        ) : null}
        <Field
          label="E-mail"
          type="email"
          inputMode="email"
          autoComplete="email"
          autoCapitalize="none"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          maxLength={255}
        />
        {modo !== "recuperar" ? (
          <Field
            label="Senha"
            type="password"
            autoComplete={modo === "criar" ? "new-password" : "current-password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            maxLength={72}
          />
        ) : null}
        {modo === "criar" ? (
          <Field
            label="Confirmar senha"
            type="password"
            autoComplete="new-password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            maxLength={72}
          />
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

        <button type="submit" className={btnPrimary} disabled={busy || !email.trim() || (modo !== "recuperar" && !password)}>
          {busy ? "Aguarde…" : modo === "entrar" ? "Entrar" : modo === "criar" ? "Criar conta" : "Enviar link"}
        </button>
      </form>

      <nav className="mt-8 flex flex-col items-center gap-4 text-base">
        {modo === "entrar" ? (
          <>
            <Link to="/auth" search={{ modo: "criar" }} className="font-semibold text-primary">
              Criar conta
            </Link>
            <Link to="/auth" search={{ modo: "recuperar" }} className="text-muted-foreground">
              Esqueci minha senha
            </Link>
          </>
        ) : (
          <Link to="/auth" className="font-semibold text-primary">
            Já tenho conta — Entrar
          </Link>
        )}
      </nav>
    </main>
  );
}
