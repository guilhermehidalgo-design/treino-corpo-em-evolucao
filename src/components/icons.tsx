import { createLucideIcon } from "lucide-react";

/** Pessoa correndo, no traço dos outros ícones (o pacote não tem uma). */
export const Runner = createLucideIcon("Runner", [
  ["circle", { cx: "16.2", cy: "3.6", r: "1.9", key: "head" }],
  ["path", { d: "M13.6 7.2 8.6 8.2 6.6 12", key: "back-arm" }],
  ["path", { d: "m13.6 7.2 2.6 4 3.8-1.8", key: "front-arm" }],
  ["path", { d: "M13.6 7.2 11 13l4.6 3.2-4.2 4.4", key: "front-leg" }],
  ["path", { d: "m11 13-1.8 4.4L4.6 21", key: "back-leg" }],
]);
