import { createLucideIcon } from "lucide-react";

/** Pessoa correndo, no traço dos outros ícones (o pacote não tem uma). */
export const Runner = createLucideIcon("Runner", [
  ["circle", { cx: "16.2", cy: "3.6", r: "1.9", key: "head" }],
  ["path", { d: "M13.6 7.2 8.6 8.2 6.6 12", key: "back-arm" }],
  ["path", { d: "m13.6 7.2 2.6 4 3.8-1.8", key: "front-arm" }],
  ["path", { d: "M13.6 7.2 11 13l4.6 3.2-4.2 4.4", key: "front-leg" }],
  ["path", { d: "m11 13-1.8 4.4L4.6 21", key: "back-leg" }],
]);

/** Prato entre garfo e faca: aba Nutrição. */
export const Plate = createLucideIcon("Plate", [
  ["path", { d: "M1.2 3.5v4a2 2 0 0 0 4 0v-4", key: "fork-tines" }],
  ["path", { d: "M3.2 3.5v17", key: "fork" }],
  ["circle", { cx: "12", cy: "12", r: "4.6", key: "plate" }],
  ["path", { d: "M21.2 20.5v-17c-1.6 1-2.3 3.1-2.3 5.8v4h2.3", key: "knife" }],
]);
