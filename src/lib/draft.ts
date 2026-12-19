import type { FormState } from "@/components/workout-form";

// Rascunhos dos treinos em andamento, um por ficha, guardados no aparelho para não perder nada
// se a tela for fechada sem querer. O treino só vai para o banco ao finalizar.
export interface Draft {
  templateId: string;
  templateName: string;
  state: FormState;
}
const key = (userId: string) => `mt:rascunho:${userId}`;

/** Do mais recente para o mais antigo. */
export function readDrafts(userId: string): Draft[] {
  try {
    const raw = localStorage.getItem(key(userId));
    if (!raw) return [];
    // Versões antigas guardavam um rascunho só.
    const v = JSON.parse(raw) as Draft | Draft[];
    return Array.isArray(v) ? v : [v];
  } catch {
    return [];
  }
}
function save(userId: string, list: Draft[]): void {
  try {
    if (list.length) localStorage.setItem(key(userId), JSON.stringify(list));
    else localStorage.removeItem(key(userId));
  } catch {
    /* armazenamento indisponível: segue sem rascunho */
  }
}
export function writeDraft(userId: string, d: Draft): void {
  save(userId, [d, ...readDrafts(userId).filter((x) => x.templateId !== d.templateId)]);
}
export function clearDraft(userId: string, templateId: string): void {
  save(
    userId,
    readDrafts(userId).filter((x) => x.templateId !== templateId),
  );
}
