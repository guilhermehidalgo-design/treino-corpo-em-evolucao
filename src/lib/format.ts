import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

/** Datas de calendário são sempre strings locais "yyyy-MM-dd" (nunca UTC). */
export function dayStr(d: Date): string {
  return format(d, "yyyy-MM-dd");
}
export function todayStr(): string {
  return dayStr(new Date());
}
export function parseDay(s: string): Date {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1);
}
export function addDaysStr(s: string, n: number): string {
  const d = parseDay(s);
  d.setDate(d.getDate() + n);
  return dayStr(d);
}
function cap(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
const f = (s: string, p: string) => format(parseDay(s), p, { locale: ptBR });

export const fmtDayLong = (s: string) => f(s, "d 'de' MMMM 'de' yyyy");
export const fmtWeekdayLong = (s: string) => f(s, "EEEE, d 'de' MMMM");
export const fmtDayMonth = (s: string) => f(s, "d 'de' MMMM");
export const fmtShort = (s: string) => f(s, "dd/MM");
export const fmtFull = (s: string) => f(s, "dd/MM/yyyy");
export const fmtWeekdayShort = (s: string) => cap(f(s, "EEE, dd/MM").replace(".", ""));
export const fmtMonthYear = (s: string) => cap(f(s, "MMMM yyyy"));
export const fmtTime = (iso: string) => format(new Date(iso), "HH:mm");

/** Saudação pela hora local: 5h às 11h59 bom dia, 12h às 17h59 boa tarde, o resto boa noite. */
export function greeting(hour: number): string {
  return hour >= 5 && hour < 12 ? "Bom dia" : hour >= 12 && hour < 18 ? "Boa tarde" : "Boa noite";
}
/** Como chamar a pessoa: o apelido ou, sem ele, o primeiro nome. */
export function callName(p: { full_name: string; nickname: string }): string {
  return p.nickname.trim() || (p.full_name.trim().split(/\s+/)[0] ?? "");
}

export function fmtNum(n: number, max = 2): string {
  return n.toLocaleString("pt-BR", { maximumFractionDigits: max });
}
export function fmtKg(n: number, max = 2): string {
  return `${fmtNum(n, max)} kg`;
}
export function fmtSigned(n: number, max = 2): string {
  const r = Number(n.toFixed(max));
  if (r === 0) return "0";
  return (r > 0 ? "+" : "−") + fmtNum(Math.abs(r), max);
}
export function parseDecimal(v: string): number | null {
  const t = v.trim().replace(",", ".");
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}
/** "Treino A — Peito e Tríceps" -> ["Treino A", "Peito e Tríceps"] */
export function splitTemplateName(name: string): [string, string | null] {
  const m = name.match(/^(.*?)\s+[—–-]\s+(.*)$/);
  return m ? [m[1] ?? name, m[2] ?? null] : [name, null];
}
