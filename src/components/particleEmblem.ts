// Partículas do emblema "·y" (login): formato, cor por posição, pontinho e montagem de entrada.

/** Traçado do "y" do emblema Syngular (o mesmo de public/favicon.svg, viewBox 32x32). */
const BRAND_Y_PATH =
  'M12.5 10.5H16.2L18.8 17.8L21.4 10.5H25.1L20.6 21.2C19.6 23.6 18.3 25.2 16.7 26.1C15.2 27 13.3 27.2 11.2 26.8V23.7C12.4 23.9 13.4 23.8 14.2 23.4C15 22.9 15.6 22 16.1 20.7L12.5 10.5Z';
const DOT = { x: 8, y: 11, r: 3.2 };
const GLYPH_CENTER = { x: 14.95, y: 17.5 };
const GLYPH_SCALE = 21;
const SPREAD = 1.08;
const OFF_W = 460;
const OFF_H = 620;

export interface Particle3D {
  origX: number;
  origY: number;
  origZ: number;
  /** Posição de onde a partícula parte na montagem de entrada. */
  startX: number;
  startY: number;
  startZ: number;
  /** Atraso (s) antes de começar a voar para o lugar. */
  delay: number;
  size: number;
  color: string;
  glowColor: string;
  baseAlpha: number;
  isLetter: boolean;
  isDot: boolean;
  /** Posição na diagonal do emblema (0 = canto superior esquerdo, 1 = inferior direito), para o reflexo. */
  diagonal: number;
  waveOffset: number;
  waveSpeed: number;
}

/** Degradê do claro (alto, à esquerda) ao roxo da marca (cauda do y). */
const GRADIENT = [
  { core: '#ffffff', glow: 'rgba(233, 213, 255, 0.45)' },
  { core: '#f3e8ff', glow: 'rgba(216, 180, 254, 0.50)' },
  { core: '#d8b4fe', glow: 'rgba(192, 132, 252, 0.55)' },
  { core: '#c084fc', glow: 'rgba(168, 85, 247, 0.50)' },
  { core: '#a78bfa', glow: 'rgba(139, 92, 246, 0.50)' },
  { core: '#8b5cf6', glow: 'rgba(124, 58, 237, 0.50)' },
  { core: '#7c4dff', glow: 'rgba(92, 36, 255, 0.50)' },
];

export const ASSEMBLE_SECONDS = 1.4;
export const MAX_DELAY_SECONDS = 0.55;

/** Chega rápido e assenta suave. */
export const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);

/** Centro do pontinho no espaço das partículas (para o pulso). */
export const DOT_CENTER = {
  x: (DOT.x - GLYPH_CENTER.x) * GLYPH_SCALE * SPREAD,
  y: (DOT.y - GLYPH_CENTER.y) * GLYPH_SCALE * SPREAD,
};

const randomOnShell = (min: number, max: number) => {
  const theta = Math.random() * Math.PI * 2;
  const phi = (Math.random() - 0.5) * Math.PI;
  const r = min + Math.random() * (max - min);
  return { x: r * Math.cos(theta) * Math.cos(phi), y: r * Math.sin(phi) * 1.15, z: r * Math.sin(theta) * Math.cos(phi) };
};

function sampleGlyph(): { x: number; y: number }[] {
  const off = document.createElement('canvas');
  off.width = OFF_W;
  off.height = OFF_H;
  const ctx = off.getContext('2d');
  if (!ctx) return [];
  const glyph = new Path2D();
  glyph.arc(DOT.x, DOT.y, DOT.r, 0, Math.PI * 2);
  glyph.addPath(new Path2D(BRAND_Y_PATH));
  ctx.translate(OFF_W / 2 - GLYPH_CENTER.x * GLYPH_SCALE, OFF_H / 2 - GLYPH_CENTER.y * GLYPH_SCALE);
  ctx.scale(GLYPH_SCALE, GLYPH_SCALE);
  ctx.fillStyle = '#ffffff';
  ctx.fill(glyph);

  const data = ctx.getImageData(0, 0, OFF_W, OFF_H).data;
  const points: { x: number; y: number }[] = [];
  const step = 7;
  for (let py = 0; py < OFF_H; py += step) {
    for (let px = 0; px < OFF_W; px += step) {
      if (data[(py * OFF_W + px) * 4 + 3] > 120) {
        points.push({ x: (px - OFF_W / 2) * SPREAD, y: (py - OFF_H / 2) * SPREAD });
      }
    }
  }
  return points;
}

/** Partículas do emblema e do halo ao redor, já com cor, pontinho e ponto de partida. */
export function buildEmblemParticles(): Particle3D[] {
  const points = sampleGlyph();
  const xs = points.map(p => p.x);
  const ys = points.map(p => p.y);
  const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const dotR = DOT.r * GLYPH_SCALE * SPREAD + 8;

  const letter = points.map(({ x, y }): Particle3D => {
    const nx = (x - minX) / (maxX - minX || 1);
    const ny = (y - minY) / (maxY - minY || 1);
    const isDot = Math.hypot(x - DOT_CENTER.x, y - DOT_CENTER.y) <= dotR;
    // Luz vindo de cima/esquerda; o pontinho fica entre os tons mais claros
    const shade = isDot ? Math.random() * 0.3 : Math.min(1, Math.max(0, nx * 0.35 + ny * 0.65 + (Math.random() - 0.5) * 0.25));
    const tone = GRADIENT[Math.round(shade * (GRADIENT.length - 1))];
    const start = randomOnShell(260, 520);
    return {
      origX: x + (Math.random() - 0.5) * 3,
      origY: y + (Math.random() - 0.5) * 3,
      origZ: (Math.random() - 0.5) * 95,
      startX: start.x,
      startY: start.y,
      startZ: start.z,
      delay: Math.random() * MAX_DELAY_SECONDS,
      size: Math.random() * 2.2 + 1.2,
      color: tone.core,
      glowColor: tone.glow,
      baseAlpha: Math.random() * 0.4 + 0.6,
      isLetter: true,
      isDot,
      diagonal: (nx + ny) / 2,
      waveOffset: Math.random() * Math.PI * 2,
      waveSpeed: Math.random() * 1.2 + 0.8,
    };
  });

  const halo = Array.from({ length: 180 }, (): Particle3D => {
    const p = randomOnShell(255, 442);
    const tone = GRADIENT[1 + Math.floor(Math.random() * (GRADIENT.length - 2))];
    return {
      origX: p.x,
      origY: p.y,
      origZ: p.z,
      startX: p.x,
      startY: p.y,
      startZ: p.z,
      delay: Math.random() * MAX_DELAY_SECONDS,
      size: Math.random() * 1.6 + 0.8,
      color: tone.core,
      glowColor: tone.glow,
      baseAlpha: Math.random() * 0.4 + 0.2,
      isLetter: false,
      isDot: false,
      diagonal: 0,
      waveOffset: Math.random() * Math.PI * 2,
      waveSpeed: Math.random() * 0.8 + 0.4,
    };
  });

  return [...letter, ...halo];
}

/**
 * Repulsão pelo ponteiro: dentro de `radius` (px) a partícula é empurrada com até
 * `force` px/s²; uma mola (`spring`) amortecida (`damping`) a traz de volta ao lugar.
 */
export const REPEL = { radius: 110, force: 6000, spring: 60, damping: 11 };

/** Batimento do pontinho: 0 quase sempre, sobe a 1 num pulso curto a cada ~2,8 s. */
export const dotPulse = (time: number) => Math.pow((Math.sin(time * 2.25) + 1) / 2, 6);

/**
 * Faixa de brilho diagonal: passa pelo emblema em ~1,4 s a cada 7 s.
 * Devolve 0..1 conforme a partícula está dentro da faixa.
 */
export function sweepGlow(time: number, diagonal: number): number {
  const cycle = time % 7;
  if (cycle > 1.4) return 0;
  const band = -0.25 + (cycle / 1.4) * 1.5;
  const d = diagonal - band;
  return Math.exp(-(d * d) / 0.0035);
}
