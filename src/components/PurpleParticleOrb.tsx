import React, { useEffect, useRef } from "react";
import {
  ASSEMBLE_SECONDS,
  DOT_CENTER,
  MAX_DELAY_SECONDS,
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
 * pontinho pulsa, uma faixa de brilho passa de tempos em tempos e o conjunto
 * inclina com o mouse. Com "reduzir movimento" ativo, aparece já montado e parado.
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

    let rotX = 0;
    let rotY = 0;
    let targetRotX = 0;
    let targetRotY = 0;

    const handleMouseMove = (e: MouseEvent) => {
      if (!interactive) return;
      const rect = canvas.getBoundingClientRect();
      const clientX = e.clientX - rect.left - width / 2;
      const clientY = e.clientY - rect.top - height / 2;
      targetRotY = (clientX / width) * 0.55;
      targetRotX = -(clientY / height) * 0.55;
    };

    if (interactive) {
      window.addEventListener("mousemove", handleMouseMove, { passive: true });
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

      // Interpolação física ultra-suave (Lerp com velocidade consistente)
      const lerpFactor = Math.min(delta * 4.5, 0.15);
      const drift = reducedMotion ? 0 : 1;
      rotX += (targetRotX - rotX) * lerpFactor + Math.sin(time * 0.8) * 0.0006 * drift;
      rotY += (targetRotY - rotY) * lerpFactor + Math.cos(time * 0.6) * 0.0012 * drift;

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
        const wave = reducedMotion ? 0 : Math.sin(time * p.waveSpeed + p.waveOffset) * (p.isLetter ? 3.0 : 6.0);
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
        window.removeEventListener("mousemove", handleMouseMove);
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
