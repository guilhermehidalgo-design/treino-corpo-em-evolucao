import { Link } from "@tanstack/react-router";
import { Dumbbell, Plus } from "lucide-react";
import { useState } from "react";
import { FormDialog } from "./dialogs";
import { RunShoe } from "./icons";
import { RunDialog } from "./run-dialog";

const tile =
  "flex min-h-28 flex-col items-center justify-center gap-2.5 rounded-xl bg-secondary text-[0.9375rem] font-semibold";

/** Botão Treinar do Início: pergunta corrida ou musculação e já abre o registro certo. */
export function TrainPicker() {
  const [step, setStep] = useState<"pick" | "run" | null>(null);
  const close = (o: boolean) => !o && setStep(null);
  return (
    <>
      <button
        type="button"
        onClick={() => setStep("pick")}
        className="flex min-w-22 flex-col items-center justify-center gap-0.5 rounded-2xl bg-primary px-4 text-primary-foreground"
      >
        <Plus className="size-6" strokeWidth={2.5} />
        <span className="text-sm font-bold">Treinar</span>
      </button>
      <FormDialog open={step === "pick"} onOpenChange={close} title="Treinar" description="O que você vai registrar?">
        <div className="grid grid-cols-2 gap-2">
          <button type="button" className={tile} onClick={() => setStep("run")}>
            <RunShoe className="size-9 text-primary" strokeWidth={1.6} />
            Corrida
          </button>
          <Link to="/registrar" className={tile}>
            <Dumbbell className="size-9 text-primary" strokeWidth={1.6} />
            Musculação
          </Link>
        </div>
      </FormDialog>
      <RunDialog open={step === "run"} onOpenChange={close} run={null} />
    </>
  );
}
