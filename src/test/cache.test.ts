import { QueryClient } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { clearCaches, restoreCache, saveCache } from "@/lib/cache";

let store: Map<string, string>;
beforeEach(() => {
  store = new Map();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
    key: (i: number) => [...store.keys()][i] ?? null,
    get length() {
      return store.size;
    },
  });
  // Object.keys(localStorage) lista as chaves guardadas, como no navegador.
  vi.spyOn(Object, "keys").mockImplementation(function (this: unknown, o: object) {
    return o === localStorage
      ? [...store.keys()]
      : Reflect.ownKeys(o).filter(
          (k): k is string =>
            typeof k === "string" && Object.prototype.propertyIsEnumerable.call(o, k),
        );
  });
});

const filled = () => {
  const qc = new QueryClient();
  qc.setQueryData(["profile"], { full_name: "Ana" });
  qc.setQueryData(["workouts"], [{ id: "w1" }]);
  qc.setQueryData(["outra-coisa"], 1);
  return qc;
};

describe("cópia dos dados no aparelho", () => {
  it("abre com os dados guardados", () => {
    saveCache(filled(), "u1", 1_000);
    const qc = new QueryClient();
    expect(restoreCache(qc, "u1", 2_000)).toBe(true);
    expect(qc.getQueryData(["workouts"])).toEqual([{ id: "w1" }]);
    expect(qc.getQueryData(["outra-coisa"])).toBeUndefined();
  });
  it("cada conta só vê a própria cópia", () => {
    saveCache(filled(), "u1");
    expect(restoreCache(new QueryClient(), "u2")).toBe(false);
  });
  it("não sobrescreve dados já carregados nem guarda sem perfil", () => {
    saveCache(filled(), "u1");
    const qc = new QueryClient();
    qc.setQueryData(["profile"], { full_name: "Nova" });
    expect(restoreCache(qc, "u1")).toBe(false);
    saveCache(new QueryClient(), "u3");
    expect(store.has("mt:cache:u3")).toBe(false);
  });
  it("cópia velha demais é descartada e sair da conta apaga tudo", () => {
    saveCache(filled(), "u1", 0);
    expect(restoreCache(new QueryClient(), "u1", 31 * 24 * 3600 * 1000)).toBe(false);
    expect(store.has("mt:cache:u1")).toBe(false);
    saveCache(filled(), "u1");
    store.set("mt:rascunho:u1", "x");
    clearCaches();
    expect([...store.keys()]).toEqual(["mt:rascunho:u1"]);
  });
});
