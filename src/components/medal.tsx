import {
  Activity,
  Apple,
  Award,
  BadgeCheck,
  Binoculars,
  BookMarked,
  BookOpen,
  Cake,
  CalendarCheck,
  CalendarCheck2,
  CalendarDays,
  CalendarMinus,
  CalendarPlus,
  CalendarRange,
  Carrot,
  ChefHat,
  ChevronsUp,
  CircleCheckBig,
  ClipboardList,
  Clock,
  Cog,
  Crown,
  Droplet,
  Dumbbell,
  Eye,
  Flame,
  FlaskConical,
  Footprints,
  Gauge,
  Gem,
  Gift,
  Globe,
  Grid2x2,
  HeartPulse,
  Hourglass,
  Infinity as InfinityIcon,
  Leaf,
  LineChart,
  ListChecks,
  MapPin,
  Medal as MedalIcon,
  Moon,
  Mountain,
  NotebookPen,
  PartyPopper,
  PersonStanding,
  Pill,
  Repeat,
  Rocket,
  RotateCcw,
  Route,
  Salad,
  Scale,
  Shield,
  ShieldCheck,
  Shuffle,
  Sparkles,
  Star,
  Sun,
  SunMedium,
  Sunrise,
  Target,
  TestTubes,
  Timer,
  TrendingUp,
  Trophy,
  Utensils,
  UtensilsCrossed,
  Weight,
  Wheat,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { useId } from "react";
import type { Rarity } from "@/lib/achievements";
import { RunShoe } from "./icons";
import { cn } from "@/lib/utils";

export const ICONS: Record<string, LucideIcon> = {
  Activity,
  Apple,
  Award,
  BadgeCheck,
  Binoculars,
  BookMarked,
  BookOpen,
  Cake,
  CalendarCheck,
  CalendarCheck2,
  CalendarDays,
  CalendarMinus,
  CalendarPlus,
  CalendarRange,
  Carrot,
  ChefHat,
  ChevronsUp,
  CircleCheckBig,
  ClipboardList,
  Clock,
  Cog,
  Crown,
  Droplet,
  Dumbbell,
  Eye,
  Flame,
  FlaskConical,
  RunShoe,
  Footprints,
  Gauge,
  Gem,
  Gift,
  Globe,
  Grid2x2,
  HeartPulse,
  Hourglass,
  Infinity: InfinityIcon,
  Leaf,
  LineChart,
  ListChecks,
  MapPin,
  Medal: MedalIcon,
  Moon,
  Mountain,
  NotebookPen,
  PartyPopper,
  PersonStanding,
  Pill,
  Repeat,
  Rocket,
  RotateCcw,
  Route,
  Salad,
  Scale,
  Shield,
  ShieldCheck,
  Shuffle,
  Sparkles,
  Star,
  Sun,
  SunMedium,
  Sunrise,
  Target,
  TestTubes,
  Timer,
  TrendingUp,
  Trophy,
  Utensils,
  UtensilsCrossed,
  Weight,
  Wheat,
  Zap,
};

export const RARITY_TEXT: Record<Rarity, string> = {
  bronze: "text-rarity-bronze",
  silver: "text-rarity-silver",
  gold: "text-rarity-gold",
  platinum: "text-rarity-platinum",
  diamond: "text-rarity-diamond",
  legendary: "text-rarity-legendary",
};

/** Polígono regular (ou estrela, com raio interno) num quadro 100×100. */
function polygon(points: number, outer: number, inner?: number, rotate = -90): string {
  const out: string[] = [];
  const total = inner ? points * 2 : points;
  for (let i = 0; i < total; i++) {
    const r = inner && i % 2 ? inner : outer;
    const a = ((rotate + (360 / total) * i) * Math.PI) / 180;
    out.push(`${(50 + r * Math.cos(a)).toFixed(2)},${(50 + r * Math.sin(a)).toFixed(2)}`);
  }
  return out.join(" ");
}

// O formato cresce com a raridade: círculo → hexágono → octógono → selo de 16 pontas.
function Shape({
  rarity,
  scale = 1,
  ...p
}: { rarity: Rarity; scale?: number } & React.SVGProps<SVGElement>) {
  const s = (n: number) => n * scale;
  if (rarity === "platinum")
    return (
      <polygon
        points={polygon(6, s(47))}
        strokeLinejoin="round"
        {...(p as React.SVGProps<SVGPolygonElement>)}
      />
    );
  if (rarity === "diamond")
    return (
      <polygon
        points={polygon(8, s(47), undefined, -67.5)}
        strokeLinejoin="round"
        {...(p as React.SVGProps<SVGPolygonElement>)}
      />
    );
  if (rarity === "legendary")
    return (
      <polygon
        points={polygon(16, s(48), s(43))}
        strokeLinejoin="round"
        {...(p as React.SVGProps<SVGPolygonElement>)}
      />
    );
  return <circle cx="50" cy="50" r={s(46)} {...(p as React.SVGProps<SVGCircleElement>)} />;
}

export function Medal({
  rarity,
  icon,
  unlocked,
  secret,
  size = 64,
  shine,
  className,
}: {
  rarity: Rarity;
  icon: string;
  unlocked: boolean;
  secret?: boolean | undefined;
  size?: number;
  /** Reflexo de luz que passa uma vez pelo metal (ao abrir ou ganhar a medalha). */
  shine?: boolean;
  className?: string;
}) {
  const id = useId();
  const metal = `var(--rarity-${rarity})`;
  const hidden = secret && !unlocked;
  const Icon = hidden ? null : ICONS[icon];
  const num = !hidden && icon.startsWith("num:") ? icon.slice(4) : null;
  const glow = unlocked && (rarity === "legendary" || rarity === "diamond");

  return (
    <svg
      viewBox="0 0 100 100"
      width={size}
      height={size}
      aria-hidden
      className={cn("shrink-0", className)}
      style={
        glow
          ? { filter: `drop-shadow(0 0 8px color-mix(in oklch, ${metal} 45%, transparent))` }
          : undefined
      }
    >
      {unlocked ? (
        <defs>
          <clipPath id={`${id}c`}>
            <Shape rarity={rarity} />
          </clipPath>
          <linearGradient id={`${id}g`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" style={{ stopColor: `color-mix(in oklch, ${metal} 55%, white)` }} />
            <stop offset="0.5" style={{ stopColor: metal }} />
            <stop offset="1" style={{ stopColor: `color-mix(in oklch, ${metal} 55%, black)` }} />
          </linearGradient>
        </defs>
      ) : null}
      <Shape rarity={rarity} fill={unlocked ? `url(#${id}g)` : "var(--secondary)"} />
      <Shape
        rarity={rarity}
        scale={0.8}
        fill="none"
        strokeWidth={1.5}
        style={{
          stroke: unlocked ? "color-mix(in oklch, white 45%, transparent)" : "var(--border)",
        }}
      />
      {hidden ? (
        <text
          x="50"
          y="62"
          textAnchor="middle"
          fontSize="34"
          fontWeight="800"
          style={{ fill: "var(--subtle)" }}
        >
          ?
        </text>
      ) : num ? (
        <text
          x="50"
          y={num.length > 3 ? 58 : num.length > 2 ? 59 : 61}
          textAnchor="middle"
          fontSize={num.length > 3 ? 20 : num.length > 2 ? 25 : 30}
          fontWeight="800"
          letterSpacing="-1"
          style={{
            fill: unlocked ? "oklch(0.2 0.01 150)" : "var(--subtle)",
            fontVariantNumeric: "lining-nums",
          }}
        >
          {num}
        </text>
      ) : Icon ? (
        <Icon
          x={31}
          y={31}
          width={38}
          height={38}
          strokeWidth={2.1}
          style={{ color: unlocked ? "oklch(0.2 0.01 150)" : "var(--subtle)" }}
        />
      ) : null}
      {shine && unlocked ? (
        // Um reflexo de luz atravessa o metal uma vez: o momento da conquista.
        <g clipPath={`url(#${id}c)`}>
          <g transform="rotate(20 50 50)">
            <rect x="-30" y="-20" width="18" height="140" fill="white" className="animate-sheen" />
          </g>
        </g>
      ) : null}
    </svg>
  );
}
