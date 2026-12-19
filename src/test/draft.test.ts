import { beforeEach, describe, expect, it, vi } from "vitest";
import { clearDraft, readDrafts, writeDraft } from "@/lib/draft";

const d = (templateId: string, reps = "10") => ({
  templateId,
  templateName: templateId,
  state: { date: "2026-12-19", exercises: [{ exercise_id: null, name: "Supino", sets: [{ reps, weight: "60" }] }] },
});

describe("rascunhos de treino", () => {
  beforeEach(() => {
    const m = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => m.get(k) ?? null,
      setItem: (k: string, v: string) => void m.set(k, v),
      removeItem: (k: string) => void m.delete(k),
    });
  });
  it("guarda um por ficha, sem um apagar o outro", () => {
    writeDraft("u", d("a"));
    writeDraft("u", d("b"));
    writeDraft("u", d("a", "12"));
    expect(readDrafts("u").map((x) => [x.templateId, x.state.exercises[0]?.sets[0]?.reps])).toEqual([["a", "12"], ["b", "10"]]);
    clearDraft("u", "a");
    expect(readDrafts("u").map((x) => x.templateId)).toEqual(["b"]);
  });
  it("lê o formato antigo, de um rascunho só", () => {
    localStorage.setItem("mt:rascunho:u", JSON.stringify(d("a")));
    expect(readDrafts("u")).toHaveLength(1);
  });
});
