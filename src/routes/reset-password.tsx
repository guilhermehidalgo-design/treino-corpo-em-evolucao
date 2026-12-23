import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { btnPrimary, Field, Logo } from "@/components/mt";
import { supabase } from "@/integrations/supabase/client";
import { authErrorMessage, MIN_PASSWORD } from "@/lib/auth-errors";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Nova senha — EVOLUA" },
      { name: "description", content: "Defina uma nova senha para a sua conta EVOLUA." },
      { property: "og:title", content: "Nova senha — EVOLUA" },
      { property: "og:description", content: "Defina uma nova senha para a sua conta EVOLUA." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ResetPassword,
});

function ResetPassword() {
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (password.length < MIN_PASSWORD)
      return setError(`A senha deve ter pelo menos ${MIN_PASSWORD} caracteres.`);
    if (password !== confirm) return setError("As senhas são diferentes.");
    setError("");
    setBusy(true);
    try {
      // O link do e-mail abre uma sessão de recuperação; sem ela o link é inválido ou expirou.
      const { data } = await supabase.auth.getSession();
      if (!data.session)
        return setError("Link inválido ou expirado. Peça um novo link em “Esqueci minha senha”.");
      const { error: err } = await supabase.auth.updateUser({ password });
      if (err) return setError(authErrorMessage(err));
      toast.success("Senha alterada.");
      await navigate({ to: "/inicio", replace: true });
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col px-6 pt-[max(env(safe-area-inset-top),3rem)] pb-12">
      <Logo />
      <form onSubmit={submit} className="mt-12 space-y-4" noValidate>
        <h1 className="text-3xl font-extrabold tracking-tight">Nova senha</h1>
        <Field
          label="Nova senha"
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          maxLength={72}
        />
        <Field
          label="Confirmar nova senha"
          type="password"
          autoComplete="new-password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          maxLength={72}
        />
        {error ? (
          <p role="alert" className="rounded-xl bg-secondary px-4 py-3 text-sm">
            {error}
          </p>
        ) : null}
        <button type="submit" className={btnPrimary} disabled={busy || !password}>
          {busy ? "Aguarde…" : "Salvar nova senha"}
        </button>
      </form>
      <Link
        to="/auth"
        search={{ modo: "recuperar" }}
        className="mt-8 text-center text-muted-foreground"
      >
        Pedir um novo link
      </Link>
    </main>
  );
}
