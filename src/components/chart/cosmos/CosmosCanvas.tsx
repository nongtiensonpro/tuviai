import React, { useEffect, useRef } from 'react';
import type { PalaceName } from '../../../core/types/ZiweiTypes';
import {
  COSMOS_SIHUA_COLORS,
  mulberry32,
  type CosmosConstellation,
  type CosmosSkyModel,
} from './cosmosModel';

interface CosmosCanvasProps {
  model: CosmosSkyModel;
  selectedName?: PalaceName;
  previewName?: PalaceName | null;
  playing: boolean;
  meteorsEnabled: boolean;
  reducedMotion: boolean;
  pointerRef: React.RefObject<{ x: number; y: number }>;
}

const TAU = Math.PI * 2;
const SIHUA_SEQUENCE = ['Lộc', 'Quyền', 'Khoa', 'Kỵ'] as const;

function withAlpha(hex: string, alpha: number): string {
  const normalized = hex.replace('#', '');
  const value = normalized.length === 3
    ? normalized.split('').map((part) => `${part}${part}`).join('')
    : normalized;
  const number = Number.parseInt(value, 16);
  const red = (number >> 16) & 255;
  const green = (number >> 8) & 255;
  const blue = number & 255;
  return `rgba(${red}, ${green}, ${blue}, ${alpha})`;
}

function getConstellationPoint(
  constellation: CosmosConstellation,
  width: number,
  height: number,
): { x: number; y: number } {
  return {
    x: constellation.x * width,
    y: constellation.y * height,
  };
}

function buildStaticLayer(model: CosmosSkyModel, width: number, height: number): HTMLCanvasElement {
  const layer = document.createElement('canvas');
  layer.width = Math.max(1, Math.round(width));
  layer.height = Math.max(1, Math.round(height));
  const context = layer.getContext('2d');
  if (!context) {
    return layer;
  }

  const skyGradient = context.createLinearGradient(0, 0, width, height);
  skyGradient.addColorStop(0, '#02040b');
  skyGradient.addColorStop(0.38, '#070b18');
  skyGradient.addColorStop(0.72, '#0b0b14');
  skyGradient.addColorStop(1, '#03050b');
  context.fillStyle = skyGradient;
  context.fillRect(0, 0, width, height);

  // Dải tinh vân chéo, chỉ dựng một lần khi resize để giảm chi phí mỗi frame.
  context.save();
  context.translate(width * 0.48, height * 0.38);
  context.rotate(-0.42);
  const milkyWay = context.createLinearGradient(-width * 0.65, 0, width * 0.65, 0);
  milkyWay.addColorStop(0, 'rgba(58, 88, 138, 0)');
  milkyWay.addColorStop(0.28, 'rgba(70, 104, 158, 0.075)');
  milkyWay.addColorStop(0.5, 'rgba(164, 134, 98, 0.095)');
  milkyWay.addColorStop(0.72, 'rgba(83, 105, 155, 0.055)');
  milkyWay.addColorStop(1, 'rgba(58, 88, 138, 0)');
  context.fillStyle = milkyWay;
  context.fillRect(-width, -height * 0.19, width * 2, height * 0.38);
  context.restore();

  for (const constellation of model.constellations) {
    const point = getConstellationPoint(constellation, width, height);
    const radius = Math.max(width, height) * 0.19;
    const nebula = context.createRadialGradient(point.x, point.y, 0, point.x, point.y, radius);
    nebula.addColorStop(0, withAlpha(constellation.color, 0.11));
    nebula.addColorStop(0.36, withAlpha(constellation.color, 0.035));
    nebula.addColorStop(1, withAlpha(constellation.color, 0));
    context.fillStyle = nebula;
    context.fillRect(point.x - radius, point.y - radius, radius * 2, radius * 2);
  }

  return layer;
}

export const CosmosCanvas: React.FC<CosmosCanvasProps> = ({
  model,
  selectedName,
  previewName,
  playing,
  meteorsEnabled,
  reducedMotion,
  pointerRef,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const focusRef = useRef({ selectedName, previewName });
  focusRef.current = { selectedName, previewName };
  const redrawRef = useRef<(() => void) | null>(null);

  // Đổi chòm đang chọn/chỉ vào chỉ vẽ lại một khung, không khởi tạo lại animation.
  useEffect(() => {
    redrawRef.current?.();
  }, [selectedName, previewName]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }

    const context = canvas.getContext('2d');
    if (!context) {
      return;
    }

    let width = 1;
    let height = 1;
    let ratio = 1;
    let staticLayer: HTMLCanvasElement | null = null;
    let animationFrame: number | null = null;
    let inViewport = true;
    const startedAt = performance.now();

    const draw = (now: number) => {
      const time = reducedMotion ? 0 : (now - startedAt) / 1000;
      const pointer = pointerRef.current;

      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.clearRect(0, 0, width, height);
      context.globalAlpha = 1;
      context.shadowBlur = 0;
      if (staticLayer) {
        context.drawImage(staticLayer, 0, 0, width, height);
      }

      // Sao nền nhiều lớp: lớp xa di chuyển chậm hơn lớp gần để tạo thị sai.
      for (const star of model.backgroundStars) {
        const twinkle = reducedMotion
          ? 0.62 + 0.38 * Math.sin(star.phase)
          : 0.62 + 0.38 * Math.sin(time * star.speed + star.phase);
        const x = star.x * width + pointer.x * star.depth * 8;
        const y = star.y * height + pointer.y * star.depth * 5;
        const alpha = Math.max(0, Math.min(1, star.alpha * twinkle));

        context.globalAlpha = alpha;
        context.fillStyle = star.color;
        context.beginPath();
        context.arc(x, y, star.radius, 0, TAU);
        context.fill();

        if (star.cross) {
          context.globalAlpha = alpha * 0.5;
          context.strokeStyle = star.color;
          context.lineWidth = 0.55;
          context.beginPath();
          context.moveTo(x - star.radius * 4, y);
          context.lineTo(x + star.radius * 4, y);
          context.moveTo(x, y - star.radius * 4);
          context.lineTo(x, y + star.radius * 4);
          context.stroke();
        }
      }

      const focusName = focusRef.current.previewName ?? focusRef.current.selectedName;
      const focusConstellation = focusName
        ? model.constellations.find((constellation) => constellation.palace.palaceName === focusName)
        : undefined;

      // Quan hệ của chòm đang soi được dệt lại bằng những nét mảnh trên nền trời
      if (focusConstellation) {
        const focusPoint = getConstellationPoint(focusConstellation, width, height);
        const tamHopA = model.constellations.find(
          (constellation) => constellation.palace.chiIndex === (focusConstellation.palace.chiIndex + 4) % 12,
        );
        const tamHopB = model.constellations.find(
          (constellation) => constellation.palace.chiIndex === (focusConstellation.palace.chiIndex + 8) % 12,
        );
        const opposite = model.constellations.find(
          (constellation) => constellation.palace.chiIndex === (focusConstellation.palace.chiIndex + 6) % 12,
        );

        if (tamHopA && tamHopB) {
          const pointA = getConstellationPoint(tamHopA, width, height);
          const pointB = getConstellationPoint(tamHopB, width, height);
          context.globalAlpha = 0.32;
          context.strokeStyle = '#91b9c4';
          context.lineWidth = 1.1;
          context.setLineDash([]);
          context.beginPath();
          context.moveTo(focusPoint.x, focusPoint.y);
          context.lineTo(pointA.x, pointA.y);
          context.lineTo(pointB.x, pointB.y);
          context.closePath();
          context.stroke();
        }

        if (opposite) {
          const oppositePoint = getConstellationPoint(opposite, width, height);
          context.globalAlpha = 0.36;
          context.strokeStyle = '#ef9485';
          context.lineWidth = 1.15;
          context.setLineDash([5, 7]);
          context.beginPath();
          context.moveTo(focusPoint.x, focusPoint.y);
          context.lineTo(oppositePoint.x, oppositePoint.y);
          context.stroke();
          context.setLineDash([]);
        }
      }

      for (const constellation of model.constellations) {
        const isFocused = constellation === focusConstellation;
        const center = getConstellationPoint(constellation, width, height);
        const unit = Math.min(width, height);

        if (isFocused) {
          const halo = context.createRadialGradient(center.x, center.y, 0, center.x, center.y, 105);
          halo.addColorStop(0, withAlpha(constellation.color, 0.17));
          halo.addColorStop(0.5, withAlpha(constellation.color, 0.045));
          halo.addColorStop(1, withAlpha(constellation.color, 0));
          context.globalAlpha = 1;
          context.fillStyle = halo;
          context.fillRect(center.x - 105, center.y - 105, 210, 210);
        }

        const mainPoints = constellation.stars
          .filter((star) => star.isMain)
          .map((star) => ({
            x: center.x + star.dx * unit,
            y: center.y + star.dy * unit,
          }));

        if (mainPoints.length > 1) {
          context.globalAlpha = isFocused ? 0.48 : 0.17;
          context.strokeStyle = constellation.color;
          context.lineWidth = isFocused ? 1.15 : 0.65;
          context.setLineDash(isFocused ? [] : [2, 4]);
          context.beginPath();
          context.moveTo(mainPoints[0]!.x, mainPoints[0]!.y);
          for (let index = 1; index < mainPoints.length; index += 1) {
            context.lineTo(mainPoints[index]!.x, mainPoints[index]!.y);
          }
          context.stroke();
          context.setLineDash([]);
        }

        for (const star of constellation.stars) {
          const twinkle = reducedMotion
            ? 0.72 + 0.28 * Math.sin(star.phase)
            : 0.72 + 0.28 * Math.sin(time * star.speed + star.phase);
          const x = center.x + star.dx * unit;
          const y = center.y + star.dy * unit;

          context.globalAlpha = Math.max(0, Math.min(1, star.alpha * twinkle));
          context.fillStyle = star.color;
          context.shadowColor = star.color;
          context.shadowBlur = star.isMain ? (isFocused ? 17 : 10) : 4;
          context.beginPath();
          context.arc(x, y, star.radius * (isFocused && star.isMain ? 1.15 : 1), 0, TAU);
          context.fill();
          context.shadowBlur = 0;

          if (star.cross) {
            context.globalAlpha *= 0.55;
            context.strokeStyle = star.color;
            context.lineWidth = 0.7;
            context.beginPath();
            context.moveTo(x - star.radius * 3.2, y);
            context.lineTo(x + star.radius * 3.2, y);
            context.moveTo(x, y - star.radius * 3.2);
            context.lineTo(x, y + star.radius * 3.2);
            context.stroke();
          }
        }
      }

      // Mỗi chu kỳ là một vệt sao băng mới; màu xoay theo Lộc/Quyền/Khoa/Kỵ.
      if (meteorsEnabled && !reducedMotion) {
        const period = 6.8;
        const elapsed = Math.max(0, (now - startedAt) / 1000);
        const cycle = Math.floor(elapsed / period);
        const progress = (elapsed % period) / 1.45;

        if (progress < 1) {
          const random = mulberry32(model.seed + cycle * 9973);
          const startX = 0.06 + random() * 0.72;
          const startY = 0.06 + random() * 0.34;
          const deltaX = 0.18 + random() * 0.16;
          const deltaY = 0.15 + random() * 0.12;
          const eased = progress * progress * (3 - 2 * progress);
          const tailProgress = Math.max(0, eased - 0.19);
          const headX = (startX + deltaX * eased) * width;
          const headY = (startY + deltaY * eased) * height;
          const tailX = (startX + deltaX * tailProgress) * width;
          const tailY = (startY + deltaY * tailProgress) * height;
          const sihuaType = SIHUA_SEQUENCE[cycle % SIHUA_SEQUENCE.length]!;
          const color = COSMOS_SIHUA_COLORS[sihuaType];

          const trail = context.createLinearGradient(tailX, tailY, headX, headY);
          trail.addColorStop(0, withAlpha(color, 0));
          trail.addColorStop(0.68, withAlpha(color, 0.18));
          trail.addColorStop(1, withAlpha(color, 0.94));

          context.globalAlpha = Math.min(1, 1.15 - progress * 0.45);
          context.strokeStyle = trail;
          context.lineWidth = 1.7;
          context.lineCap = 'round';
          context.shadowColor = color;
          context.shadowBlur = 9;
          context.beginPath();
          context.moveTo(tailX, tailY);
          context.lineTo(headX, headY);
          context.stroke();

          context.fillStyle = color;
          context.beginPath();
          context.arc(headX, headY, 2.1, 0, TAU);
          context.fill();
          context.shadowBlur = 0;
        }
      }

      context.globalAlpha = 1;
      context.shadowBlur = 0;
    };

    const frame = (now: number) => {
      draw(now);
      animationFrame = window.requestAnimationFrame(frame);
    };

    const start = () => {
      if (!playing || reducedMotion || document.hidden || !inViewport || animationFrame !== null) {
        return;
      }
      animationFrame = window.requestAnimationFrame(frame);
    };

    const stop = () => {
      if (animationFrame !== null) {
        window.cancelAnimationFrame(animationFrame);
        animationFrame = null;
      }
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      ratio = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      staticLayer = buildStaticLayer(model, width, height);
      draw(performance.now());
    };

    const handleVisibility = () => {
      if (document.hidden) {
        stop();
      } else {
        start();
      }
    };

    const resizeObserver = typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(resize)
      : null;
    resizeObserver?.observe(canvas);
    if (!resizeObserver) {
      window.addEventListener('resize', resize);
    }

    const intersectionObserver = typeof IntersectionObserver !== 'undefined'
      ? new IntersectionObserver((entries) => {
        inViewport = entries[0]?.isIntersecting ?? true;
        if (inViewport) {
          start();
        } else {
          stop();
        }
      }, { threshold: 0.03 })
      : null;
    intersectionObserver?.observe(canvas);
    document.addEventListener('visibilitychange', handleVisibility);

    redrawRef.current = () => draw(performance.now());

    resize();
    start();

    return () => {
      stop();
      redrawRef.current = null;
      resizeObserver?.disconnect();
      intersectionObserver?.disconnect();
      if (!resizeObserver) {
        window.removeEventListener('resize', resize);
      }
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [model, playing, meteorsEnabled, reducedMotion, pointerRef]);

  return <canvas ref={canvasRef} className="cosmos-canvas" aria-hidden="true" />;
};
