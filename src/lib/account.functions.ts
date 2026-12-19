import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { eraseAccount } from "./account";

/** Apaga a conta de quem está logado. O id vem sempre da sessão conferida no servidor, nunca da tela. */
export const deleteMyAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await eraseAccount(supabaseAdmin, context.userId);
    return { ok: true };
  });
