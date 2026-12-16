import React, { useEffect, useRef } from "react";
import {
  ASSEMBLE_SECONDS,
  DOT_CENTER,
  MAX_DELAY_SECONDS,
  REPEL,
  buildEmblemParticles,
  dotPulse,
  easeOutCubic,
  sweepGlow,
} from "./particleEmblem";

interface PurpleParticleOrbProps {
  className?: string;
  particleCount?: number;
  radius?: number;
  interactive?: boolean;
}

interface ProjectedParticle {
  projX: number;
  projY: number;
  size: number;
  glowSize: number;
  color: string;
  glowColor: string;
  alpha: number;
  glowAlpha: number;
}

/**
 * Emblema "·y" de partículas da tela de entrada: monta-se na abertura, o
 * pontinho pulsa, uma faixa de brilho passa de tempos em tempos e as partículas
 * fogem do ponteiro e voltam ao lugar. Com "reduzir movimento" ativo, aparece já montado e parado.
 */
export const PurpleParticleOrb: React.FC<PurpleParticleOrbProps> = ({
  className = "",
  interactive = true,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

    let animationFrameId: number;
    let width = (canvas.width = canvas.parentElement?.clientWidth || window.innerWidth);
    let height = (canvas.height = canvas.parentElement?.clientHeight || window.innerHeight);

    const handleResize = () => {
      if (!canvas) return;
      width = canvas.width = canvas.parentElement?.clientWidth || window.innerWidth;
      height = canvas.height = canvas.parentElement?.clientHeight || window.innerHeight;
    };
    window.addEventListener("resize", handleResize);

    const particles = buildEmblemParticles();

    // Buffer pré-alocado para evitar alocações de memória constantes (Zero GC)
    const projectedPool: ProjectedParticle[] = particles.map(() => ({
      projX: 0,
      projY: 0,
      size: 0,
      glowSize: 0,
      color: "",
      glowColor: "",
      alpha: 0,
      glowAlpha: 0,
    }));

    // Ponteiro em coordenadas do canvas (null fora dele) e, por partícula,
    // o deslocamento (px) e a velocidade (px/s) causados pela repulsão
    let pointer: { x: number; y: number } | null = null;
    const offX = new Float32Array(particles.length);
    const offY = new Float32Array(particles.length);
    const velX = new Float32Array(particles.length);
    const velY = new Float32Array(particles.length);

    const handlePointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const inside = x >= 0 && y >= 0 && x <= rect.width && y <= rect.height;
      pointer = inside ? { x: x * (width / rect.width), y: y * (height / rect.height) } : null;
    };
    // No toque, o "dedo" some ao soltar; no mouse, ao sair da janela
    const handlePointerUp = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") pointer = null;
    };
    const clearPointer = () => {
      pointer = null;
    };

    if (interactive) {
      window.addEventListener("pointermove", handlePointerMove, { passive: true });
      window.addEventListener("pointerup", handlePointerUp, { passive: true });
      document.documentElement.addEventListener("pointerleave", clearPointer);
      window.addEventListener("blur", clearPointer);
    }

    const startedAt = performance.now();
    const assembledAt = ASSEMBLE_SECONDS + MAX_DELAY_SECONDS;
    let time = 0;
    let lastTimestamp = startedAt;

    const render = (now: number) => {
      const delta = Math.min((now - lastTimestamp) / 1000, 0.033);
      lastTimestamp = now;
      time += delta * 1.2;
      // Segundos desde a abertura; com movimento reduzido, tudo já começa montado
      const elapsed = reducedMotion ? assembledAt : (now - startedAt) / 1000;
      const assembled = elapsed >= assembledAt;
      const pulse = reducedMotion ? 0 : dotPulse(elapsed);
      const sweepTime = elapsed - assembledAt;

      ctx.clearRect(0, 0, width, height);

      const centerX = width / 2;
      const centerY = height / 2;

      // Aura de Brilho Central Suave (Fundo)
      const glowGrad = ctx.createRadialGradient(centerX, centerY, 20, centerX, centerY, 420);
      glowGrad.addColorStop(0, "rgba(168, 85, 247, 0.28)");
      glowGrad.addColorStop(0.4, "rgba(139, 92, 246, 0.14)");
      glowGrad.addColorStop(0.8, "rgba(88, 28, 135, 0.04)");
      glowGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = glowGrad;
      ctx.beginPath();
      ctx.arc(centerX, centerY, 420, 0, Math.PI * 2);
      ctx.fill();

      // Balanço lento e pequeno: o emblema fica quase parado
      const sway = reducedMotion ? 0 : 1;
      const rotX = Math.sin(time * 0.35) * 0.025 * sway;
      const rotY = Math.cos(time * 0.28) * 0.04 * sway;

      const cosX = Math.cos(rotX);
      const sinX = Math.sin(rotX);
      const cosY = Math.cos(rotY);
      const sinY = Math.sin(rotY);
      const fov = 540;

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        const proj = projectedPool[i];

        // Montagem: cada partícula voa do halo até o seu lugar no emblema
        const progress = assembled ? 1 : easeOutCubic(Math.min(1, Math.max(0, (elapsed - p.delay) / ASSEMBLE_SECONDS)));
        const appear = 0.15 + 0.85 * progress;

        // Onda de respiração orgânica
        const wave = reducedMotion ? 0 : Math.sin(time * p.waveSpeed + p.waveOffset) * (p.isLetter ? 1.5 : 6.0);
        let curX = p.startX + (p.origX - p.startX) * progress;
        let curY = p.startY + (p.origY - p.startY) * progress + wave;
        const curZ = p.startZ + (p.origZ - p.startZ) * progress;

        // Batimento do pontinho: expande a partir do próprio centro
        if (p.isDot && pulse > 0) {
          const k = 1 + 0.07 * pulse;
          curX = DOT_CENTER.x + (curX - DOT_CENTER.x) * k;
          curY = DOT_CENTER.y + (curY - DOT_CENTER.y) * k;
        }

        // Rotação 3D
        const x1 = curX * cosY + curZ * sinY;
        const z1 = -curX * sinY + curZ * cosY;
        const y2 = curY * cosX - z1 * sinX;
        const z2 = curY * sinX + z1 * cosX;
        const scale = fov / (fov + z2);

        // Reflexo diagonal passando pelo emblema (só depois de montado)
        const shine = p.isLetter && assembled && !reducedMotion ? sweepGlow(sweepTime, p.diagonal) : 0;
        const dotGlow = p.isDot ? pulse : 0;

        proj.projX = centerX + x1 * scale;
        proj.projY = centerY + y2 * scale;

        // Repulsão: o ponteiro empurra, a mola amortecida traz de volta
        let ax = -REPEL.spring * offX[i] - REPEL.damping * velX[i];
        let ay = -REPEL.spring * offY[i] - REPEL.damping * velY[i];
        if (pointer) {
          const dx = proj.projX + offX[i] - pointer.x;
          const dy = proj.projY + offY[i] - pointer.y;
          const dist = Math.hypot(dx, dy) || 0.001;
          if (dist < REPEL.radius) {
            const push = REPEL.force * (1 - dist / REPEL.radius) ** 2;
            ax += (dx / dist) * push;
            ay += (dy / dist) * push;
          }
        }
        velX[i] += ax * delta;
        velY[i] += ay * delta;
        offX[i] += velX[i] * delta;
        offY[i] += velY[i] * delta;
        proj.projX += offX[i];
        proj.projY += offY[i];
        proj.size = Math.max(0.8, p.size * scale) * (1 + shine * 0.3 + dotGlow * 0.25);
        proj.glowSize = proj.size * (p.isLetter ? 2.8 : 2.2);
        proj.color = shine > 0.85 ? "#ffffff" : p.color;
        proj.glowColor = p.glowColor;

        const depthFactor = Math.min(1, Math.max(0.2, (z2 + 200) / 400));
        const base = p.baseAlpha * (p.isLetter ? depthFactor * 0.6 + 0.4 : depthFactor * 0.5 + 0.15);
        proj.alpha = Math.min(1, base * appear + shine * 0.35 + dotGlow * 0.2);
        proj.glowAlpha = Math.min(1, proj.alpha * 0.6 + dotGlow * 0.25);
      }

      // Passo A: Halos de Brilho Suave (substitui shadowBlur sem perda de FPS)
      for (let i = 0; i < projectedPool.length; i++) {
        const p = projectedPool[i];
        ctx.globalAlpha = p.glowAlpha;
        ctx.fillStyle = p.glowColor;
        ctx.beginPath();
        ctx.arc(p.projX, p.projY, p.glowSize, 0, Math.PI * 2);
        ctx.fill();
      }

      // Passo B: Núcleos Nítidos e Pontos de Luz
      for (let i = 0; i < projectedPool.length; i++) {
        const p = projectedPool[i];
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.projX, p.projY, p.size, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.globalAlpha = 1.0;
      animationFrameId = requestAnimationFrame(render);
    };

    animationFrameId = requestAnimationFrame(render);

    return () => {
      window.removeEventListener("resize", handleResize);
      if (interactive) {
        window.removeEventListener("pointermove", handlePointerMove);
        window.removeEventListener("pointerup", handlePointerUp);
        document.documentElement.removeEventListener("pointerleave", clearPointer);
        window.removeEventListener("blur", clearPointer);
      }
      cancelAnimationFrame(animationFrameId);
    };
  }, [interactive]);

  return (
    <canvas
      ref={canvasRef}
      className={`pointer-events-none absolute inset-0 z-0 h-full w-full will-change-transform ${className}`}
    />
  );
};
