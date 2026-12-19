import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { eraseAccount, USER_TABLES } from "@/lib/account";

function fake(failOn?: string) {
  const log: string[] = [];
  const admin = {
    auth: {
      admin: {
        getUserById: async (id: string) =>
          failOn === "get"
            ? { data: { user: null }, error: new Error("sem chave") }
            : { data: { user: { id } }, error: null },
        deleteUser: async (id: string) => (log.push(`login:${id}`), { error: null }),
      },
    },
    from: (t: string) => ({
      delete: () => ({
        eq: async (col: string, id: string) => (
          log.push(`${t}:${col}=${id}`),
          { error: failOn === t ? new Error("falhou") : null }
        ),
      }),
    }),
  };
  return { log, admin: admin as unknown as Parameters<typeof eraseAccount>[0] };
}

describe("excluir conta", () => {
  it("apaga só os registros da própria pessoa e o login por último", async () => {
    const { log, admin } = fake();
    await eraseAccount(admin, "u1");
    expect(log).toHaveLength(USER_TABLES.length + 1);
    expect(log.slice(0, -1).every((l) => l.endsWith(":user_id=u1"))).toBe(true);
    expect(log.at(-1)).toBe("login:u1");
  });
  it("sem acesso, não apaga nada; falha no meio mantém o login", async () => {
    const a = fake("get");
    await expect(eraseAccount(a.admin, "u1")).rejects.toThrow();
    expect(a.log).toEqual([]);
    const b = fake("workouts");
    await expect(eraseAccount(b.admin, "u1")).rejects.toThrow();
    expect(b.log.some((l) => l.startsWith("login"))).toBe(false);
    await expect(eraseAccount(a.admin, "")).rejects.toThrow();
  });
  it("cobre todas as tabelas do banco que guardam dados da pessoa", () => {
    const dir = "drizzle/migrations";
    const sql = readdirSync(dir)
      .filter((f) => f.endsWith(".sql"))
      .map((f) => readFileSync(`${dir}/${f}`, "utf8"))
      .join("\n");
    const tables = [
      ...sql.matchAll(/CREATE TABLE (?:IF NOT EXISTS )?public\.(\w+) \(([\s\S]*?)\n\);/g),
    ]
      .filter((m) => /\buser_id\b/.test(m[2] ?? ""))
      .map((m) => m[1]);
    expect([...USER_TABLES].sort()).toEqual(tables.sort());
  });
});
