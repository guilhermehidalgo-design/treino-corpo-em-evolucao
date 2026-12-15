import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { btnPrimary, btnSecondary, Logo } from "@/components/mt";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "My Training — Your Personal Performance" },
      { name: "description", content: "Seu diário pessoal de musculação e evolução corporal." },
      { property: "og:title", content: "My Training — Your Personal Performance" },
      { property: "og:description", content: "Seu diário pessoal de musculação e evolução corporal." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Index,
});

function Index() {
  const navigate = useNavigate();
  // Quem já entrou uma vez abre direto no Início.
  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => {
      if (data.session) void navigate({ to: "/inicio", replace: true });
    });
  }, [navigate]);

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-between px-6 py-12">
      <Logo />
      <div>
        <h1 className="text-5xl leading-[1.05] font-extrabold tracking-tight">
          Vamos
          <br />
          evoluir<span className="text-primary">.</span>
        </h1>
        <p className="mt-4 max-w-xs text-lg text-muted-foreground">
          Registre seus treinos, acompanhe suas cargas e veja sua evolução.
        </p>
      </div>
      <div className="space-y-3">
        <Link to="/auth" className={btnPrimary}>
          Entrar
        </Link>
        <Link to="/auth" search={{ modo: "criar" }} className={btnSecondary}>
          Criar conta
        </Link>
      </div>
    </main>
  );
}
