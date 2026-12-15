/** Mensagens de erro de acesso, sempre em português. */
export function authErrorMessage(error: { message?: string; code?: string | undefined } | null): string {
  const msg = (error?.message ?? "").toLowerCase();
  const code = error?.code ?? "";
  if (code === "invalid_credentials" || msg.includes("invalid login")) return "E-mail ou senha incorretos.";
  if (code === "user_already_exists" || msg.includes("already registered")) return "Este e-mail já está cadastrado.";
  if (code === "email_not_confirmed" || msg.includes("not confirmed"))
    return "Confirme seu e-mail pelo link que enviamos antes de entrar.";
  if (code === "weak_password" || msg.includes("password should"))
    return "Senha fraca. Use pelo menos 6 caracteres e evite senhas muito comuns.";
  if (code === "same_password") return "A nova senha deve ser diferente da atual.";
  if (code.includes("rate_limit") || msg.includes("rate limit")) return "Muitas tentativas. Aguarde alguns minutos e tente de novo.";
  if (msg.includes("invalid email") || code === "validation_failed") return "Informe um e-mail válido.";
  if (msg.includes("fetch")) return "Sem conexão. Verifique a internet e tente de novo.";
  return "Não foi possível concluir. Tente de novo.";
}
export const MIN_PASSWORD = 6;
