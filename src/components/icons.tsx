import { createLucideIcon } from "lucide-react";

// Inclinado para a frente, com o calcanhar no ar, como na passada.
const tilt = { transform: "rotate(14 12 12)" };

/** Tênis de corrida (solado alto e riscos de velocidade), no traço dos outros ícones. */
export const RunShoe = createLucideIcon("RunShoe", [
  [
    "path",
    {
      ...tilt,
      d: "M6 12.8c.3-2.3 0-4.5.2-7 .9 1.6 2.1 2.2 3.5 2 1.5-.2 2.3-1.5 2.5-3.3l1.6-.4c1 2.9 2.7 4.7 5 5.8 2.2 1 3.7 1.3 4 3.3",
      key: "upper",
    },
  ],
  [
    "path",
    {
      ...tilt,
      d: "m6 12.8-2 4.7c-.3.7.1 1.3.9 1.3h10.2c3.2 0 6.1-1.6 7.7-5.6",
      key: "sole",
    },
  ],
  [
    "path",
    {
      ...tilt,
      d: "M6 12.8c2.6 1.5 5.6 1.8 8.5 1.5 2.9-.3 5.4-1.1 8.3-1.1",
      key: "midsole",
    },
  ],
  ["path", { ...tilt, d: "m13.6 8.5 1.5-1.2", key: "lace1" }],
  ["path", { ...tilt, d: "m15.5 10.2 1.2-1.4", key: "lace2" }],
  ["path", { ...tilt, d: "M1.6 7.2h2", key: "speed1" }],
  ["path", { ...tilt, d: "M.6 10.4H3", key: "speed2" }],
  ["path", { ...tilt, d: "M1 13.6h1.4", key: "speed3" }],
]);
