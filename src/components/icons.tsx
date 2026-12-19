import { createLucideIcon } from "lucide-react";

const tilt = { transform: "rotate(-18 12 12)" };

/** Tênis de corrida inclinado, no mesmo traço dos outros ícones (o pacote não tem um). */
export const RunShoe = createLucideIcon("RunShoe", [
  [
    "path",
    {
      ...tilt,
      d: "M1.8 6.2v10.6a2.2 2.2 0 0 0 2.2 2.2h16a2.2 2.2 0 0 0 2.2-2.2c0-2.3-1.4-3.6-3.5-4.1l-1.6-.4c-1.9-.5-3.2-1.7-4.2-3.5L10.7 4.5c-.6 1.7-2 2.7-4 2.7-1.8 0-3.4-.3-4.9-1Z",
      key: "upper",
    },
  ],
  ["path", { ...tilt, d: "M1.8 15.2h20", key: "sole" }],
  ["path", { ...tilt, d: "m10.6 10.4 2-1.5", key: "lace1" }],
  ["path", { ...tilt, d: "m13 12.9 1.7-1.9", key: "lace2" }],
]);
