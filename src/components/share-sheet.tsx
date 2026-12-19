import { CalendarDays, Download, Dumbbell, ImagePlus, Share2, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
  useAchievements,
  useHistory,
  useMealData,
  useProfile,
  useRuns,
  useWeights,
  useWorkouts,
} from "@/hooks/use-app-data";
import { todayStr } from "@/lib/format";
import { recordOf } from "@/lib/runs";
import {
  medalCard,
  openShare,
  runCard,
  weekCard,
  workoutCard,
  type ShareCard,
  type ShareRequest,
} from "@/lib/share";
import { drawShare, loadShareFonts, SHARE_H, SHARE_W, svgToImage } from "@/lib/share-draw";
import { weekSummary } from "@/lib/week";
import { FormDialog } from "./dialogs";
import { Runner } from "./icons";
import { Medal } from "./medal";
import { btnPrimary, btnSecondary } from "./mt";
import { cn } from "@/lib/utils";

const ART = { runner: Runner, dumbbell: Dumbbell, calendar: CalendarDays };

function useCard(r: ShareRequest): ShareCard | null {
  const workouts = useWorkouts();
  const runs = useRuns();
  const history = useHistory();
  const weights = useWeights();
  const meals = useMealData().logs;
  const records = useProfile().run_records;
  const { medals } = useAchievements();
  return useMemo(() => {
    if (r.kind === "run") {
      const run = runs.find((x) => x.id === r.id);
      return run ? runCard(run, recordOf(runs, records, run.id)) : null;
    }
    if (r.kind === "workout") {
      const w = workouts.find((x) => x.id === r.id);
      return w ? workoutCard(w, history) : null;
    }
    if (r.kind === "medal") {
      const m = medals.find((x) => x.def.id === r.id && x.unlocked);
      return m ? medalCard(m) : null;
    }
    return weekCard(weekSummary({ workouts, runs, meals, weights }, r.date, todayStr()));
  }, [r, workouts, runs, history, weights, meals, records, medals]);
}

function Sheet({ request }: { request: ShareRequest }) {
  const card = useCard(request);
  const canvas = useRef<HTMLCanvasElement>(null);
  const artBox = useRef<HTMLDivElement>(null);
  const [photo, setPhoto] = useState<HTMLImageElement | null>(null);
  // A imagem fica pronta antes do toque: o iPhone só abre o compartilhamento se ele vier direto do toque.
  const [file, setFile] = useState<File | null>(null);

  useEffect(() => {
    if (!card) return;
    let gone = false;
    setFile(null);
    void (async () => {
      const svg = artBox.current?.querySelector("svg");
      const [art] = await Promise.all([
        svg ? svgToImage(svg, 900).catch(() => null) : null,
        loadShareFonts(),
      ]);
      if (gone || !canvas.current) return;
      drawShare(canvas.current, card, art, photo);
      canvas.current.toBlob(
        (b) =>
          !gone &&
          b &&
          setFile(new File([b], `my-training-${card.file}.jpg`, { type: "image/jpeg" })),
        "image/jpeg",
        0.92,
      );
    })();
    return () => {
      gone = true;
    };
  }, [card, photo]);

  if (!card) return <p className="text-sm text-muted-foreground">Este registro não existe mais.</p>;

  const pick = (f: File | undefined) => {
    if (!f) return;
    const url = URL.createObjectURL(f);
    const img = new Image();
    img.src = url;
    img
      .decode()
      .then(() => setPhoto(img))
      .catch(() => toast.error("Não foi possível abrir esta foto."));
  };
  const canShare = !!file && !!navigator.canShare?.({ files: [file] });
  const send = async () => {
    if (!file) return;
    if (canShare) {
      try {
        await navigator.share({ files: [file] });
        openShare(null);
      } catch (e) {
        if ((e as Error).name !== "AbortError")
          toast.error("Não foi possível compartilhar. Tente de novo.");
      }
      return;
    }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(file);
    a.download = file.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
  };
  const art = card.art;
  const Icon = typeof art === "string" ? ART[art] : null;

  return (
    <div className="space-y-3">
      <canvas
        ref={canvas}
        width={SHARE_W}
        height={SHARE_H}
        role="img"
        aria-label={`Imagem: ${card.title}`}
        className="mx-auto block h-[min(58dvh,30rem)] w-auto rounded-xl ring-1 ring-border"
      />
      {/* Desenho que entra na imagem; aqui só serve de molde. */}
      <div
        ref={artBox}
        aria-hidden
        className="pointer-events-none absolute size-0 overflow-hidden opacity-0"
      >
        {Icon ? (
          <Icon className="text-primary" strokeWidth={1.1} />
        ) : typeof art === "object" ? (
          <Medal rarity={art.rarity} icon={art.icon} unlocked />
        ) : null}
      </div>
      <div className="grid grid-cols-2 gap-2">
        {photo ? (
          <button type="button" className={btnSecondary} onClick={() => setPhoto(null)}>
            <X className="size-4" strokeWidth={2} />
            Tirar foto
          </button>
        ) : (
          <label className={cn(btnSecondary, "cursor-pointer")}>
            <ImagePlus className="size-4" strokeWidth={2} />
            Pôr foto
            <input
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={(e) => pick(e.target.files?.[0])}
            />
          </label>
        )}
        <button
          type="button"
          className={cn(btnPrimary, "rounded-xl px-3 text-sm normal-case tracking-normal")}
          disabled={!file}
          onClick={() => void send()}
        >
          {canShare || !file ? (
            <Share2 className="size-4" strokeWidth={2} />
          ) : (
            <Download className="size-4" strokeWidth={2} />
          )}
          {canShare || !file ? "Compartilhar" : "Salvar"}
        </button>
      </div>
    </div>
  );
}

export default function ShareSheet({ request }: { request: ShareRequest }) {
  return (
    <FormDialog
      open
      onOpenChange={(o) => !o && openShare(null)}
      title="Compartilhar"
      description="Veja a imagem e compartilhe ou salve."
    >
      <Sheet key={JSON.stringify(request)} request={request} />
    </FormDialog>
  );
}
