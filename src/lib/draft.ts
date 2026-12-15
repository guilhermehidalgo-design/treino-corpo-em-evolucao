import type { FormState } from "@/components/workout-form";

// Rascunho do treino em andamento, guardado no aparelho para não perder nada
// se a tela for fechada sem querer. O treino só vai para o banco ao finalizar.
export interface Draft {
  templateId: string;
  templateName: string;
  state: FormState;
}
const key = (userId: string) => `mt:rascunho:${userId}`;

export function readDraft(userId: string): Draft | null {
  try {
    const raw = localStorage.getItem(key(userId));
    return raw ? (JSON.parse(raw) as Draft) : null;
  } catch {
    return null;
  }
}
export function writeDraft(userId: string, d: Draft): void {
  try {
    localStorage.setItem(key(userId), JSON.stringify(d));
  } catch {
    /* armazenamento indisponível: segue sem rascunho */
  }
}
export function clearDraft(userId: string): void {
  try {
    localStorage.removeItem(key(userId));
  } catch {
    /* idem */
  }
}
