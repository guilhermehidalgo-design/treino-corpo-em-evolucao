// Desenha a imagem de compartilhar (1080×1920, formato de story) no próprio aparelho.
// As cores vêm dos mesmos tokens do app (src/styles.css).
import type { ShareCard } from "./share";

export const SHARE_W = 1080;
export const SHARE_H = 1920;
const X = 90;
const W = SHARE_W - X * 2;
// O Instagram cobre o topo e a base do story: o conteúdo fica entre estas alturas.
const TOP = 270;
const BOTTOM = 1590;

const token = (name: string) =>
  getComputedStyle(document.documentElement).getPropertyValue(`--${name}`).trim();
const font = (size: number, weight: number) => `${weight} ${size}px Inter, system-ui, sans-serif`;

export async function loadShareFonts(): Promise<void> {
  // Sem internet a imagem sai com a fonte do aparelho.
  await Promise.all([500, 700, 800].map((w) => document.fonts.load(font(40, w)).catch(() => [])));
}

/** Copia um ícone ou medalha da tela, com as cores já resolvidas, para poder entrar na imagem. */
export async function svgToImage(svg: SVGSVGElement, size: number): Promise<HTMLImageElement> {
  const copy = svg.cloneNode(true) as SVGSVGElement;
  const from = [svg, ...svg.querySelectorAll<SVGElement>("*")];
  const to = [copy, ...copy.querySelectorAll<SVGElement>("*")];
  from.forEach((el, i) => {
    const cs = getComputedStyle(el);
    const style = [
      "fill",
      "stroke",
      "stroke-width",
      "stop-color",
      "color",
      "font-family",
      "font-size",
      "font-weight",
      "letter-spacing",
    ]
      .map((p) => `${p}:${cs.getPropertyValue(p)}`)
      .join(";");
    to[i]?.setAttribute("style", style.replaceAll('"', "'"));
  });
  copy.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  copy.setAttribute("width", String(size));
  copy.setAttribute("height", String(size));
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(copy))}`;
  await img.decode();
  return img;
}

export function drawShare(
  canvas: HTMLCanvasElement,
  card: ShareCard,
  art: HTMLImageElement | null,
  photo: HTMLImageElement | null,
): void {
  canvas.width = SHARE_W;
  canvas.height = SHARE_H;
  const c = canvas.getContext("2d");
  if (!c) return;
  const fg = token("foreground");
  const green = token("primary");
  // Sobre uma foto o texto de apoio precisa de mais contraste que o cinza do app.
  const muted = photo ? "rgb(255 255 255 / 82%)" : token("muted-foreground");
  const medal = typeof card.art === "object";

  c.fillStyle = token("background");
  c.fillRect(0, 0, SHARE_W, SHARE_H);
  if (photo) {
    const k = Math.max(SHARE_W / photo.naturalWidth, SHARE_H / photo.naturalHeight);
    const w = photo.naturalWidth * k;
    const h = photo.naturalHeight * k;
    c.drawImage(photo, (SHARE_W - w) / 2, (SHARE_H - h) / 2, w, h);
  }

  c.textBaseline = "alphabetic";
  const text = (s: string, x: number, y: number, size: number, weight: number, color: string) => {
    c.font = font(size, weight);
    c.fillStyle = color;
    c.fillText(s, x, y);
    return c.measureText(s).width;
  };
  /** Maior tamanho em que o texto cabe na largura. */
  const fit = (s: string, size: number, weight: number, max: number) => {
    c.font = font(size, weight);
    const w = c.measureText(s).width;
    return w > max ? Math.floor((size * max) / w) : size;
  };
  const cut = (s: string, size: number, weight: number, max: number) => {
    c.font = font(size, weight);
    if (c.measureText(s).width <= max) return s;
    let t = s;
    while (t && c.measureText(`${t}…`).width > max) t = t.slice(0, -1);
    return `${t.trimEnd()}…`;
  };
  const wrap = (s: string, size: number, weight: number, lines: number) => {
    c.font = font(size, weight);
    const out: string[] = [];
    let line = "";
    for (const word of s.split(/\s+/)) {
      const next = line ? `${line} ${word}` : word;
      if (line && c.measureText(next).width > W) {
        out.push(line);
        line = word;
      } else line = next;
    }
    out.push(line);
    const kept = out.slice(0, lines);
    if (out.length > lines) kept[lines - 1] = `${kept[lines - 1] ?? ""} ${out[lines] ?? ""}`;
    return kept.map((l) => cut(l, size, weight, W));
  };

  // Blocos empilhados de baixo para cima: a altura se ajusta ao que cada registro tem.
  const blocks: { h: number; draw: (y: number) => void }[] = [];
  const add = (h: number, draw: (y: number) => void) => blocks.push({ h, draw });

  add(62, (y) => text(cut(card.kicker, 38, 700, W), X, y + 38, 38, 700, photo ? fg : green));
  for (const l of wrap(card.title, 84, 800, 2)) add(96, (y) => text(l, X, y + 78, 84, 800, fg));
  if (card.text)
    for (const l of wrap(card.text, 42, 500, 3)) add(58, (y) => text(l, X, y + 46, 42, 500, muted));
  if (card.badge) {
    const badge = card.badge;
    add(104, (y) => {
      c.font = font(36, 700);
      c.fillStyle = green;
      c.beginPath();
      c.roundRect(X, y + 24, c.measureText(badge).width + 56, 68, 34);
      c.fill();
      text(badge, X + 28, y + 71, 36, 700, token("primary-foreground"));
    });
  }
  const hero = card.hero;
  if (hero) {
    if (hero.label)
      add(94, (y) => text(cut(hero.label ?? "", 42, 500, W), X, y + 80, 42, 500, muted));
    c.font = font(84, 700);
    const unitW = c.measureText(hero.unit).width;
    const size = fit(hero.value, 330, 800, W - unitW - 30);
    // A vírgula desce abaixo da linha do número: a sobra no fim deixa espaço para ela.
    const tail = /[.,]/.test(hero.value) ? size * 0.17 : 20;
    add(size * 0.73 + (hero.label ? 24 : 50) + tail, (y) => {
      const base = y + size * 0.73 + (hero.label ? 24 : 50);
      const w = text(hero.value, X - size * 0.03, base, size, 800, fg);
      text(hero.unit, X + w + 18, base, 84, 700, fg);
    });
  }
  if (card.stats.length) {
    add(190, (y) => {
      c.fillStyle = photo ? "rgb(255 255 255 / 35%)" : token("border");
      c.fillRect(X, y + 44, W, 3);
      const col = W / card.stats.length;
      const size = Math.min(...card.stats.map((s) => fit(s.value, 64, 700, col - 24)));
      card.stats.forEach((s, i) => {
        text(s.label, X + col * i, y + 104, 34, 500, muted);
        text(s.value, X + col * i, y + 176, size, 700, fg);
      });
    });
  }
  card.lines.forEach((l, i) =>
    add(i === 0 ? 100 : 66, (y) => {
      const base = y + (i === 0 ? 86 : 52);
      c.font = font(40, 700);
      const vw = c.measureText(l.value).width;
      text(cut(l.label, 40, 500, W - vw - 40), X, base, 40, 500, muted);
      text(l.value, X + W - vw, base, 40, 700, fg);
    }),
  );

  const height = blocks.reduce((s, b) => s + b.h, 0);
  const start = BOTTOM - height;
  if (photo) {
    // Escurece a foto atrás dos textos, seja ela clara ou escura, e deixa o meio livre.
    const g = c.createLinearGradient(0, 0, 0, SHARE_H);
    const at = (y: number, a: number) =>
      g.addColorStop(Math.min(1, Math.max(0, y / SHARE_H)), `rgb(0 0 0 / ${a}%)`);
    at(0, 60);
    at(TOP + 40, 42);
    at(Math.min(TOP + 260, start - 260), 8);
    at(start - 240, 8);
    at(start, 58);
    at(start + height * 0.5, 74);
    at(SHARE_H, 88);
    c.fillStyle = g;
    c.fillRect(0, 0, SHARE_W, SHARE_H);
  }
  if (art && medal) {
    const size = Math.min(620, start - TOP - 170);
    c.drawImage(art, (SHARE_W - size) / 2, TOP + 80 + (start - TOP - 150 - size) / 2, size, size);
  } else if (art && !photo) {
    // Ícone do esporte bem grande à direita; só o halter sai um pouco da imagem.
    const size = Math.min(card.art === "calendar" ? 560 : 820, start - TOP + 60);
    c.drawImage(art, SHARE_W - size * (card.art === "dumbbell" ? 0.86 : 1), TOP - 40, size, size);
  }
  text("MY TRAINING", X, TOP + 36, 48, 800, fg);
  let y = start;
  for (const b of blocks) {
    b.draw(y);
    y += b.h;
  }
}
