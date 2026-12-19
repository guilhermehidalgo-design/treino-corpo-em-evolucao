import { Minus, Plus, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { fmtDuration } from "@/lib/runs";

// Descanso entre séries. Guarda a hora em que termina (e não os segundos que faltam): assim continua
// certo mesmo se a tela ficar em segundo plano ou se a pessoa sair e voltar ao treino.
const PREF = "mt:descanso";
const END = "mt:descanso-fim";
const MIN = 15;
const MAX = 600;

function load(key: string): number {
  try {
    return Number(localStorage.getItem(key)) || 0;
  } catch {
    return 0;
  }
}
function store(key: string, v: number) {
  try {
    if (v) localStorage.setItem(key, String(v));
    else localStorage.removeItem(key);
  } catch {
    /* armazenamento indisponível: o descanso vale só nesta tela */
  }
}

let audio: AudioContext | null = null;
/** O navegador só libera som depois de um toque: prepara no toque que marca a série. */
function prepareSound() {
  try {
    // "ambient" mistura com a música que estiver tocando, sem pausar nada.
    const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
    if (session) session.type = "ambient";
    audio ??= new AudioContext();
    void audio.resume();
  } catch {
    audio = null;
  }
}
function ring() {
  navigator.vibrate?.([200, 100, 200]);
  if (!audio || audio.state !== "running") return;
  for (const at of [0, 0.22]) {
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    const t = audio.currentTime + at;
    osc.frequency.value = 880;
    gain.gain.setValueAtTime(0.25, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    osc.connect(gain).connect(audio.destination);
    osc.start(t);
    osc.stop(t + 0.2);
  }
}

export function useRest() {
  const [end, setEndState] = useState(() => {
    const e = load(END);
    return e > Date.now() ? e : 0;
  });
  const setEnd = useCallback((v: number) => {
    store(END, v);
    setEndState(v);
  }, []);
  const start = useCallback(() => {
    prepareSound();
    setEnd(Date.now() + (load(PREF) || 90) * 1000);
  }, [setEnd]);
  const stop = useCallback(() => setEnd(0), [setEnd]);
  /** Muda o descanso atual e o tempo usado nos próximos. */
  const adjust = useCallback(
    (d: number) => {
      store(PREF, Math.min(MAX, Math.max(MIN, (load(PREF) || 90) + d)));
      setEnd(Math.max(Date.now(), end) + d * 1000);
    },
    [end, setEnd],
  );
  return { end, start, stop, adjust };
}

const btn =
  "flex h-10 items-center justify-center gap-0.5 rounded-xl bg-secondary px-3 text-sm font-semibold active:bg-input";

export function RestTimer({ rest }: { rest: ReturnType<typeof useRest> }) {
  const { end, stop, adjust } = rest;
  const [now, setNow] = useState(Date.now);
  const left = Math.max(0, Math.ceil((end - now) / 1000));
  const over = left === 0;
  const rang = useRef(false);

  useEffect(() => {
    rang.current = false;
    setNow(Date.now());
    // Mantém a tela acesa só durante o descanso, para o aviso tocar.
    let lock: { release: () => Promise<void> } | null = null;
    let gone = false;
    void navigator.wakeLock
      ?.request("screen")
      .then((l) => (gone ? void l.release() : (lock = l)))
      .catch(() => undefined);
    const t = setInterval(() => {
      const n = Date.now();
      setNow(n);
      if (n >= end && !rang.current) {
        rang.current = true;
        // Voltou para o app bem depois do fim: sem aviso atrasado.
        if (n - end < 3000) ring();
      }
      if (n >= end + 8000) stop();
    }, 250);
    return () => {
      gone = true;
      clearInterval(t);
      void lock?.release().catch(() => undefined);
    };
  }, [end, stop]);

  return (
    <div
      role="timer"
      aria-label="Descanso"
      className={cn(
        "mb-2 grid grid-cols-[minmax(0,1fr)_auto_auto_auto] items-center gap-2 rounded-2xl py-2 pr-2 pl-4",
        over ? "bg-primary text-primary-foreground" : "bg-card ring-1 ring-border",
      )}
    >
      <p className="flex items-baseline gap-2">
        <span className={cn("text-xs", over ? "sr-only" : "text-muted-foreground")}>Descanso</span>
        <span className="text-2xl leading-10 font-extrabold tabular-nums">
          {over ? "Próxima série" : fmtDuration(left)}
        </span>
      </p>
      {over ? (
        <span className="col-span-2" />
      ) : (
        <>
          <button
            type="button"
            aria-label="Menos 15 segundos"
            className={btn}
            onClick={() => (left <= MIN ? stop() : adjust(-15))}
          >
            <Minus className="size-3.5" strokeWidth={2.5} />
            15
          </button>
          <button
            type="button"
            aria-label="Mais 15 segundos"
            className={btn}
            onClick={() => adjust(15)}
          >
            <Plus className="size-3.5" strokeWidth={2.5} />
            15
          </button>
        </>
      )}
      <button
        type="button"
        aria-label="Encerrar descanso"
        className="flex size-10 items-center justify-center"
        onClick={stop}
      >
        <X className="size-5" />
      </button>
    </div>
  );
}
