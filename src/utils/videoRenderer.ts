export type VideoAspectRatio = '16:9' | '9:16' | '1:1';
export type VideoMotion = 'zoom-in' | 'zoom-out' | 'pan-left' | 'pan-right' | 'drift';
export type VideoEffect = 'none' | 'lightleak' | 'snow' | 'rain' | 'dust';

export interface RenderVideoOptions {
  imageUrls: string[];
  aspectRatio: VideoAspectRatio;
  durationSeconds: number;
  motion: VideoMotion;
  effect: VideoEffect;
  caption?: string;
  onProgress?: (progress: number) => void;
  signal?: AbortSignal;
}

export interface RenderedVideoResult {
  blob: Blob;
  url: string;
  mimeType: string;
  extension: 'webm' | 'mp4';
  width: number;
  height: number;
  durationSeconds: number;
}

interface Particle {
  x: number;
  y: number;
  r: number;
  speed: number;
  drift: number;
  phase: number;
  alpha: number;
}

const VIDEO_DIMENSIONS: Record<VideoAspectRatio, {width: number; height: number}> = {
  '16:9': {width: 1280, height: 720},
  '9:16': {width: 720, height: 1280},
  '1:1': {width: 720, height: 720},
};

function pickSupportedMimeType(): string {
  if (typeof MediaRecorder === 'undefined') {
    throw new Error('Ваш браузер не поддерживает создание видеофайлов.');
  }
  const candidates = [
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm',
    'video/mp4',
  ];
  for (const mime of candidates) {
    if (MediaRecorder.isTypeSupported(mime)) {
      return mime;
    }
  }
  return '';
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Не удалось загрузить изображение для видео.'));
    img.src = src;
  });
}

function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0xffffffff;
  };
}

function buildParticles(effect: VideoEffect, count: number): Particle[] {
  const rand = createSeededRandom(effect.length * 997 + 42);
  const particles: Particle[] = [];
  for (let i = 0; i < count; i += 1) {
    particles.push({
      x: rand(),
      y: rand(),
      r: rand(),
      speed: 0.4 + rand() * 0.9,
      drift: (rand() - 0.5) * 2,
      phase: rand() * Math.PI * 2,
      alpha: 0.35 + rand() * 0.55,
    });
  }
  return particles;
}

function easeInOutSine(t: number): number {
  return 0.5 - 0.5 * Math.cos(Math.PI * Math.max(0, Math.min(1, t)));
}

function drawCoverWithMotion(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  canvasW: number,
  canvasH: number,
  progress: number,
  motion: VideoMotion,
  alpha: number,
) {
  const imgRatio = img.naturalWidth / Math.max(1, img.naturalHeight);
  const canvasRatio = canvasW / canvasH;

  let baseW = canvasW;
  let baseH = canvasH;
  if (imgRatio > canvasRatio) {
    baseH = canvasH;
    baseW = canvasH * imgRatio;
  } else {
    baseW = canvasW;
    baseH = canvasW / imgRatio;
  }

  const eased = easeInOutSine(progress);
  let scale = 1.08;
  let offsetX = 0;
  let offsetY = 0;

  switch (motion) {
    case 'zoom-in':
      scale = 1.02 + 0.16 * eased;
      break;
    case 'zoom-out':
      scale = 1.18 - 0.16 * eased;
      break;
    case 'pan-left':
      scale = 1.14;
      offsetX = (0.5 - eased) * (baseW * 0.08);
      break;
    case 'pan-right':
      scale = 1.14;
      offsetX = (eased - 0.5) * (baseW * 0.08);
      break;
    case 'drift':
      scale = 1.1 + 0.05 * Math.sin(progress * Math.PI);
      offsetX = Math.sin(progress * Math.PI * 2) * (baseW * 0.025);
      offsetY = Math.cos(progress * Math.PI) * (baseH * 0.02);
      break;
  }

  const drawW = baseW * scale;
  const drawH = baseH * scale;
  const x = (canvasW - drawW) / 2 + offsetX;
  const y = (canvasH - drawH) / 2 + offsetY;

  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.drawImage(img, x, y, drawW, drawH);
  ctx.restore();
}

function drawEffectOverlay(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  elapsedSec: number,
  durationSec: number,
  effect: VideoEffect,
  particles: Particle[],
) {
  if (effect === 'none') return;

  ctx.save();

  if (effect === 'lightleak') {
    const t = elapsedSec / Math.max(0.1, durationSec);
    ctx.globalCompositeOperation = 'screen';

    const lx = width * (0.2 + 0.6 * easeInOutSine(t));
    const ly = height * (0.28 + 0.18 * Math.sin(t * Math.PI * 2));
    const g1 = ctx.createRadialGradient(lx, ly, 0, lx, ly, Math.max(width, height) * 0.55);
    g1.addColorStop(0, 'rgba(255, 204, 142, 0.30)');
    g1.addColorStop(0.45, 'rgba(255, 160, 102, 0.10)');
    g1.addColorStop(1, 'rgba(255, 160, 102, 0)');
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, width, height);

    const rx = width * (0.82 - 0.35 * t);
    const ry = height * 0.72;
    const g2 = ctx.createRadialGradient(rx, ry, 0, rx, ry, Math.max(width, height) * 0.45);
    g2.addColorStop(0, 'rgba(147, 197, 253, 0.22)');
    g2.addColorStop(1, 'rgba(147, 197, 253, 0)');
    ctx.fillStyle = g2;
    ctx.fillRect(0, 0, width, height);
  } else if (effect === 'snow') {
    const scaleRef = Math.min(width, height) / 720;
    for (const p of particles) {
      const yNorm = (p.y + elapsedSec * p.speed * 0.14) % 1.08 - 0.04;
      const sway = Math.sin(elapsedSec * 1.4 + p.phase) * 0.025 * p.speed;
      const xNorm = (p.x + sway + 1) % 1;
      const radius = (1.6 + p.r * 3.4) * scaleRef;

      ctx.beginPath();
      ctx.arc(xNorm * width, yNorm * height, radius, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255, 255, 255, ${p.alpha * 0.85})`;
      ctx.fill();
    }
  } else if (effect === 'rain') {
    const scaleRef = Math.min(width, height) / 720;
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(219, 234, 254, 0.42)';
    for (const p of particles) {
      const progressY = (p.y + elapsedSec * p.speed * 1.45) % 1.15 - 0.1;
      const progressX = (p.x - progressY * 0.12 + 1.2) % 1.2 - 0.1;
      const len = (18 + p.r * 26) * scaleRef;
      const x1 = progressX * width;
      const y1 = progressY * height;

      ctx.lineWidth = (0.9 + p.r * 1.1) * scaleRef;
      ctx.globalAlpha = p.alpha * 0.65;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x1 - len * 0.18, y1 + len);
      ctx.stroke();
    }
  } else if (effect === 'dust') {
    const scaleRef = Math.min(width, height) / 720;
    ctx.globalCompositeOperation = 'screen';
    for (const p of particles) {
      const yNorm = (1.05 - ((p.y + elapsedSec * p.speed * 0.055) % 1.1));
      const xNorm =
        (p.x + Math.sin(elapsedSec * 0.8 + p.phase) * 0.03 + 1) % 1;
      const radius = (2.5 + p.r * 6.5) * scaleRef;
      const pulse = 0.6 + 0.4 * Math.sin(elapsedSec * 2 + p.phase);

      const g = ctx.createRadialGradient(
        xNorm * width,
        yNorm * height,
        0,
        xNorm * width,
        yNorm * height,
        radius,
      );
      g.addColorStop(0, `rgba(255, 240, 200, ${p.alpha * pulse * 0.65})`);
      g.addColorStop(1, 'rgba(255, 240, 200, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(xNorm * width, yNorm * height, radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) {
        break;
      }
    }
  }
  if (current) {
    lines.push(current);
  }
  return lines.slice(0, maxLines);
}

function drawCaption(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  caption: string,
  elapsedSec: number,
  durationSec: number,
) {
  const trimmed = caption.trim();
  if (!trimmed) return;

  const fadeIn = Math.min(1, elapsedSec / 0.55);
  const fadeOut = Math.min(1, Math.max(0, (durationSec - elapsedSec) / 0.45));
  const opacity = Math.min(fadeIn, fadeOut);
  if (opacity <= 0.01) return;

  const fontSize = Math.round(Math.min(width, height) * 0.048);
  const lineHeight = Math.round(fontSize * 1.28);
  const paddingX = Math.round(width * 0.07);
  const bottomMargin = Math.round(height * 0.07);

  ctx.save();
  ctx.globalAlpha = opacity;

  const scrim = ctx.createLinearGradient(0, height * 0.62, 0, height);
  scrim.addColorStop(0, 'rgba(17, 24, 39, 0)');
  scrim.addColorStop(1, 'rgba(17, 24, 39, 0.72)');
  ctx.fillStyle = scrim;
  ctx.fillRect(0, height * 0.62, width, height * 0.38);

  ctx.font = `600 ${fontSize}px "Manrope", "Golos Text", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.fillStyle = '#FFFFFF';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
  ctx.shadowBlur = 12;

  const lines = wrapText(ctx, trimmed, width - paddingX * 2, 3);
  lines.forEach((line, idx) => {
    const reverseIdx = lines.length - 1 - idx;
    const y = height - bottomMargin - reverseIdx * lineHeight;
    ctx.fillText(line, width / 2, y);
  });

  ctx.restore();
}

export async function renderAnimatedVideo(
  options: RenderVideoOptions,
): Promise<RenderedVideoResult> {
  const {
    imageUrls,
    aspectRatio,
    durationSeconds,
    motion,
    effect,
    caption = '',
    onProgress,
    signal,
  } = options;

  if (imageUrls.length === 0) {
    throw new Error('Добавьте хотя бы одно изображение для создания видео.');
  }

  const mimeType = pickSupportedMimeType();
  const {width, height} = VIDEO_DIMENSIONS[aspectRatio];

  const images = await Promise.all(imageUrls.map((url) => loadImage(url)));
  if (signal?.aborted) {
    throw new DOMException('Рендер отменён.', 'AbortError');
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Не удалось инициализировать холст для видео.');
  }
  if (typeof canvas.captureStream !== 'function') {
    throw new Error('Ваш браузер не поддерживает захват видео с экрана.');
  }

  const particleCount = effect === 'rain' ? 110 : effect === 'snow' ? 85 : 38;
  const particles = buildParticles(effect, particleCount);

  const stream = canvas.captureStream(30);
  const recorderOptions: MediaRecorderOptions = mimeType
    ? {mimeType, videoBitsPerSecond: 4_500_000}
    : {videoBitsPerSecond: 4_500_000};
  const recorder = new MediaRecorder(stream, recorderOptions);
  const actualMime = recorder.mimeType || mimeType || 'video/webm';
  const extension: 'webm' | 'mp4' = actualMime.includes('mp4') ? 'mp4' : 'webm';

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) {
      chunks.push(e.data);
    }
  };

  const durationMs = Math.max(2000, Math.min(20_000, durationSeconds * 1000));
  const slideCount = images.length;
  const slideDurationSec = durationSeconds / slideCount;
  const crossfadeSec = Math.min(0.65, slideDurationSec * 0.25);

  const drawFrameAt = (elapsedMs: number) => {
    const clampedMs = Math.max(0, Math.min(durationMs, elapsedMs));
    const elapsedSec = clampedMs / 1000;

    ctx.fillStyle = '#0F172A';
    ctx.fillRect(0, 0, width, height);

    if (slideCount === 1) {
      drawCoverWithMotion(ctx, images[0], width, height, clampedMs / durationMs, motion, 1);
    } else {
      const floatIdx = Math.min(slideCount - 0.0001, elapsedSec / slideDurationSec);
      const currentIdx = Math.floor(floatIdx);
      const slideLocalSec = elapsedSec - currentIdx * slideDurationSec;
      const slideProgress = slideLocalSec / slideDurationSec;

      const motionsCycle: VideoMotion[] = [
        motion,
        motion === 'zoom-in' ? 'pan-right' : motion === 'pan-left' ? 'zoom-in' : 'zoom-out',
      ];

      drawCoverWithMotion(
        ctx,
        images[currentIdx],
        width,
        height,
        slideProgress,
        motionsCycle[currentIdx % motionsCycle.length],
        1,
      );

      if (currentIdx < slideCount - 1 && slideLocalSec >= slideDurationSec - crossfadeSec) {
        const fadeT = (slideLocalSec - (slideDurationSec - crossfadeSec)) / crossfadeSec;
        drawCoverWithMotion(
          ctx,
          images[currentIdx + 1],
          width,
          height,
          fadeT * (crossfadeSec / slideDurationSec),
          motionsCycle[(currentIdx + 1) % motionsCycle.length],
          easeInOutSine(fadeT),
        );
      }
    }

    drawEffectOverlay(ctx, width, height, elapsedSec, durationSeconds, effect, particles);
    drawCaption(ctx, width, height, caption, elapsedSec, durationSeconds);
  };

  return new Promise<RenderedVideoResult>((resolve, reject) => {
    let rafId = 0;
    let settled = false;

    const cleanup = () => {
      if (rafId) cancelAnimationFrame(rafId);
      stream.getTracks().forEach((track) => track.stop());
      signal?.removeEventListener('abort', handleAbort);
    };

    const handleAbort = () => {
      if (settled) return;
      settled = true;
      if (recorder.state !== 'inactive') {
        try {
          recorder.stop();
        } catch {
          // Ignore stop error
        }
      }
      cleanup();
      reject(new DOMException('Создание видео отменено.', 'AbortError'));
    };

    signal?.addEventListener('abort', handleAbort);

    recorder.onerror = () => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error('Ошибка при записи видеофайла.'));
    };

    recorder.onstop = () => {
      if (settled) return;
      settled = true;
      cleanup();
      const blob = new Blob(chunks, {type: actualMime});
      if (blob.size === 0) {
        reject(new Error('Получился пустой видеофайл. Попробуйте ещё раз.'));
        return;
      }
      onProgress?.(1);
      resolve({
        blob,
        url: URL.createObjectURL(blob),
        mimeType: actualMime,
        extension,
        width,
        height,
        durationSeconds,
      });
    };

    // Draw initial frame before starting recording so frame 0 is crisp
    drawFrameAt(0);
    onProgress?.(0);
    recorder.start(120);

    const startTime = performance.now();
    const tick = (now: number) => {
      if (settled) return;
      const elapsed = now - startTime;
      drawFrameAt(elapsed);
      onProgress?.(Math.min(0.98, elapsed / durationMs));

      if (elapsed >= durationMs) {
        drawFrameAt(durationMs);
        window.setTimeout(() => {
          if (!settled && recorder.state !== 'inactive') {
            recorder.stop();
          }
        }, 120);
        return;
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
  });
}
