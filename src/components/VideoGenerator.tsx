import React, {useEffect, useRef, useState} from 'react';
import {
  ArrowLeft,
  Check,
  Download,
  Film,
  ImagePlus,
  Loader2,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import type {ImageStyleOption} from './ImageGenerator';
import {
  RenderedVideoResult,
  VideoAspectRatio,
  VideoEffect,
  VideoMotion,
  renderAnimatedVideo,
} from '../utils/videoRenderer';

const IMAGE_STORAGE_KEY = 'weshi_ai_images_v1';
const IMAGE_COOLDOWN_STORAGE_KEY = 'weshi_ai_image_cooldown_until_v1';
const DEFAULT_COOLDOWN_SECONDS = 30;

type SourceMode = 'prompt' | 'images';

interface GalleryItem {
  id: string;
  prompt: string;
  imageUrl: string;
  mimeType: string;
  aspectRatio?: string;
  style?: ImageStyleOption;
  width?: number;
  height?: number;
  seed?: number;
  createdAt: number;
}

interface SourceFrame {
  id: string;
  label: string;
  url: string;
  isBlobUrl?: boolean;
}

const ASPECT_OPTIONS: Array<{value: VideoAspectRatio; label: string}> = [
  {value: '16:9', label: '16:9'},
  {value: '9:16', label: '9:16'},
  {value: '1:1', label: '1:1'},
];

const DURATION_OPTIONS = [
  {value: 4, label: '4 сек'},
  {value: 6, label: '6 сек'},
  {value: 10, label: '10 сек'},
];

const MOTION_OPTIONS: Array<{value: VideoMotion; label: string}> = [
  {value: 'zoom-in', label: 'Приближение'},
  {value: 'zoom-out', label: 'Отдаление'},
  {value: 'pan-left', label: 'Влево'},
  {value: 'pan-right', label: 'Вправо'},
  {value: 'drift', label: 'Дрейф'},
];

const EFFECT_OPTIONS: Array<{value: VideoEffect; label: string}> = [
  {value: 'none', label: 'Нет'},
  {value: 'lightleak', label: 'Блики'},
  {value: 'snow', label: 'Снег'},
  {value: 'rain', label: 'Дождь'},
  {value: 'dust', label: 'Пылинки'},
];

const STYLE_OPTIONS: Array<{value: ImageStyleOption; label: string}> = [
  {value: 'photo', label: 'Фото'},
  {value: 'cinematic', label: 'Детально'},
  {value: 'illustration', label: 'Иллюстрация'},
  {value: '3d', label: '3D'},
  {value: 'exact', label: 'Без стиля'},
];

const SAMPLE_VIDEO_PROMPTS = [
  'Северный лес на рассвете в мягком тумане, лучи солнца сквозь сосны, реалистичное фото',
  'Ночной дождливый город с отражениями неоновых огней в мокром асфальте',
  'Заснеженные горные вершины в золотых лучах заката, спокойный пейзаж',
  'Маяк на скалистом берегу моря перед бурей, высокие волны, драматичный свет',
];

function makeId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function readInitialCooldownSeconds(): number {
  try {
    const raw = localStorage.getItem(IMAGE_COOLDOWN_STORAGE_KEY);
    const until = raw ? Number(raw) : 0;
    if (!Number.isFinite(until)) return 0;
    const diff = Math.ceil((until - Date.now()) / 1000);
    return diff > 0 ? diff : 0;
  } catch {
    return 0;
  }
}

function saveCooldownUntil(seconds: number) {
  try {
    if (seconds > 0) {
      localStorage.setItem(
        IMAGE_COOLDOWN_STORAGE_KEY,
        String(Date.now() + seconds * 1000),
      );
    } else {
      localStorage.removeItem(IMAGE_COOLDOWN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

function loadGallery(): GalleryItem[] {
  try {
    const raw = localStorage.getItem(IMAGE_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is GalleryItem =>
        typeof item === 'object' &&
        item !== null &&
        typeof item.id === 'string' &&
        typeof item.imageUrl === 'string' &&
        typeof item.prompt === 'string',
    );
  } catch {
    return [];
  }
}

function prependToGallery(item: GalleryItem) {
  const existing = loadGallery().filter((entry) => entry.id !== item.id);
  let trimmed = [item, ...existing].slice(0, 8);
  while (trimmed.length >= 0) {
    try {
      localStorage.setItem(IMAGE_STORAGE_KEY, JSON.stringify(trimmed));
      return;
    } catch {
      if (trimmed.length === 0) return;
      trimmed = trimmed.slice(0, -1);
    }
  }
}

function getAspectClass(ratio: VideoAspectRatio): string {
  switch (ratio) {
    case '9:16':
      return 'aspect-[9/16] max-w-[320px]';
    case '1:1':
      return 'aspect-square max-w-[440px]';
    default:
      return 'aspect-[16/9] max-w-[720px]';
  }
}

interface VideoGeneratorProps {
  onBackToChat: () => void;
}

export const VideoGenerator: React.FC<VideoGeneratorProps> = ({onBackToChat}) => {
  const [sourceMode, setSourceMode] = useState<SourceMode>('prompt');
  const [prompt, setPrompt] = useState('');
  const [caption, setCaption] = useState('');
  const [style, setStyle] = useState<ImageStyleOption>('photo');
  const [aspectRatio, setAspectRatio] = useState<VideoAspectRatio>('16:9');
  const [durationSeconds, setDurationSeconds] = useState<number>(6);
  const [motion, setMotion] = useState<VideoMotion>('zoom-in');
  const [effect, setEffect] = useState<VideoEffect>('lightleak');

  const [gallery, setGallery] = useState<GalleryItem[]>(() => loadGallery());
  const [selectedFrames, setSelectedFrames] = useState<SourceFrame[]>([]);
  const [lastPromptScene, setLastPromptScene] = useState<SourceFrame | null>(null);

  const [phase, setPhase] = useState<'idle' | 'generating-scene' | 'rendering'>('idle');
  const [renderProgress, setRenderProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [cooldownSeconds, setCooldownSeconds] = useState<number>(() =>
    readInitialCooldownSeconds(),
  );
  const [result, setResult] = useState<RenderedVideoResult | null>(null);
  const [resultLabel, setResultLabel] = useState('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const renderAbortRef = useRef<AbortController | null>(null);
  const resultUrlRef = useRef<string | null>(null);
  const uploadedUrlsRef = useRef<string[]>([]);

  const isBusy = phase !== 'idle';

  useEffect(() => {
    if (cooldownSeconds <= 0) {
      saveCooldownUntil(0);
      return;
    }
    const timer = window.setTimeout(() => {
      setCooldownSeconds((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [cooldownSeconds]);

  useEffect(() => {
    return () => {
      renderAbortRef.current?.abort();
      if (resultUrlRef.current) {
        URL.revokeObjectURL(resultUrlRef.current);
      }
      uploadedUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);

  const replaceVideoResult = (next: RenderedVideoResult, label: string) => {
    if (resultUrlRef.current) {
      URL.revokeObjectURL(resultUrlRef.current);
    }
    resultUrlRef.current = next.url;
    setResult(next);
    setResultLabel(label);
  };

  const runRender = async (
    frameUrls: string[],
    label: string,
    opts?: {
      ratio?: VideoAspectRatio;
      duration?: number;
      motionType?: VideoMotion;
      effectType?: VideoEffect;
      captionText?: string;
    },
  ) => {
    renderAbortRef.current?.abort();
    const abortController = new AbortController();
    renderAbortRef.current = abortController;

    setPhase('rendering');
    setRenderProgress(0);
    setError(null);

    try {
      const video = await renderAnimatedVideo({
        imageUrls: frameUrls,
        aspectRatio: opts?.ratio ?? aspectRatio,
        durationSeconds: opts?.duration ?? durationSeconds,
        motion: opts?.motionType ?? motion,
        effect: opts?.effectType ?? effect,
        caption: opts?.captionText ?? caption,
        onProgress: (p) => setRenderProgress(p),
        signal: abortController.signal,
      });

      replaceVideoResult(video, label);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      setError(
        err instanceof Error
          ? err.message
          : 'Не удалось собрать видеофайл. Попробуйте ещё раз.',
      );
    } finally {
      if (renderAbortRef.current === abortController) {
        renderAbortRef.current = null;
      }
      setPhase('idle');
      setRenderProgress(0);
    }
  };

  const handleGenerateFromPrompt = async (customPrompt?: string) => {
    const finalPrompt = (customPrompt ?? prompt).trim();
    if (!finalPrompt || isBusy || cooldownSeconds > 0) return;

    if (customPrompt) {
      setPrompt(customPrompt);
    }

    setPhase('generating-scene');
    setError(null);

    try {
      const response = await fetch('/api/generate-image', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          prompt: finalPrompt,
          aspectRatio,
          style,
        }),
      });

      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.imageUrl) {
        if (response.status === 429 && typeof data?.retryAfterSeconds === 'number') {
          const secs = Math.max(1, Math.ceil(data.retryAfterSeconds));
          setCooldownSeconds(secs);
          saveCooldownUntil(secs);
        }
        throw new Error(
          typeof data?.error === 'string'
            ? data.error
            : 'Не удалось создать сцену для видео. Попробуйте ещё раз.',
        );
      }

      const sceneItem: GalleryItem = {
        id: makeId(),
        prompt: finalPrompt,
        imageUrl: data.imageUrl,
        mimeType: data.mimeType || 'image/jpeg',
        aspectRatio,
        style,
        width: data.width,
        height: data.height,
        seed: data.seed,
        createdAt: Date.now(),
      };
      prependToGallery(sceneItem);
      setGallery(loadGallery());

      const sceneFrame: SourceFrame = {
        id: sceneItem.id,
        label: finalPrompt,
        url: data.imageUrl,
      };
      setLastPromptScene(sceneFrame);

      const nextCooldown =
        typeof data.cooldownSeconds === 'number' && data.cooldownSeconds > 0
          ? Math.ceil(data.cooldownSeconds)
          : DEFAULT_COOLDOWN_SECONDS;
      setCooldownSeconds(nextCooldown);
      saveCooldownUntil(nextCooldown);

      await runRender([data.imageUrl], finalPrompt);
    } catch (err) {
      setPhase('idle');
      setError(
        err instanceof Error
          ? err.message
          : 'Ошибка при создании видео. Попробуйте ещё раз.',
      );
    }
  };

  const handleRenderFromSelected = async () => {
    if (selectedFrames.length === 0 || isBusy) return;
    const label =
      selectedFrames.length === 1
        ? selectedFrames[0].label
        : `Слайд-шоу (${selectedFrames.length} кадр.)`;
    await runRender(
      selectedFrames.map((f) => f.url),
      label,
    );
  };

  const handleReRenderWithCurrentSettings = async () => {
    if (isBusy) return;
    if (sourceMode === 'images' && selectedFrames.length > 0) {
      await handleRenderFromSelected();
      return;
    }
    if (lastPromptScene) {
      await runRender([lastPromptScene.url], lastPromptScene.label);
    }
  };

  const handleCancelRender = () => {
    renderAbortRef.current?.abort();
    renderAbortRef.current = null;
    setPhase('idle');
    setRenderProgress(0);
  };

  const handleUploadFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;

    const added: SourceFrame[] = [];
    for (const file of files) {
      if (!file.type.startsWith('image/')) continue;
      if (selectedFrames.length + added.length >= 6) break;
      const objectUrl = URL.createObjectURL(file);
      uploadedUrlsRef.current.push(objectUrl);
      added.push({
        id: makeId(),
        label: file.name,
        url: objectUrl,
        isBlobUrl: true,
      });
    }

    if (added.length > 0) {
      setSelectedFrames((prev) => [...prev, ...added].slice(0, 6));
      setError(null);
    }
    e.target.value = '';
  };

  const toggleGalleryImage = (item: GalleryItem) => {
    setSelectedFrames((prev) => {
      const exists = prev.some((f) => f.id === item.id);
      if (exists) {
        return prev.filter((f) => f.id !== item.id);
      }
      if (prev.length >= 6) {
        return prev;
      }
      return [...prev, {id: item.id, label: item.prompt, url: item.imageUrl}];
    });
  };

  const removeFrame = (frame: SourceFrame) => {
    setSelectedFrames((prev) => prev.filter((f) => f.id !== frame.id));
    if (frame.isBlobUrl) {
      URL.revokeObjectURL(frame.url);
      uploadedUrlsRef.current = uploadedUrlsRef.current.filter((u) => u !== frame.url);
    }
  };

  const handleDownload = () => {
    if (!result) return;
    const link = document.createElement('a');
    link.href = result.url;
    link.download = `weshi-ai-video-${Date.now()}.${result.extension}`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (sourceMode === 'prompt') {
      handleGenerateFromPrompt();
    } else {
      handleRenderFromSelected();
    }
  };

  const canReRender =
    (sourceMode === 'prompt' && lastPromptScene !== null) ||
    (sourceMode === 'images' && selectedFrames.length > 0);

  return (
    <div className="weshi-scroll flex-1 overflow-y-auto bg-[#F6F7F9]">
      <div className="mx-auto w-full max-w-[980px] px-4 py-6 sm:px-6 sm:py-8">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <button
              type="button"
              onClick={onBackToChat}
              className="mb-2 inline-flex items-center gap-1.5 text-[13px] font-medium text-[#4B5563] hover:text-[#111827] transition-colors cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Назад к чату</span>
            </button>
            <h1 className="font-display text-[clamp(1.6rem,3vw,2.15rem)] font-semibold leading-tight tracking-[-0.025em] text-[#111827]">
              Генерация видео
            </h1>
            <p className="mt-1.5 text-[15px] text-[#4B5563]">
              Работает без API-ключа: создаётся кадр или берутся ваши фото, затем прямо в браузере собирается ролик с движением камеры, эффектами и титрами.
            </p>
          </div>

          <div className="inline-flex items-center gap-1 rounded-lg bg-[#E9ECF1] p-1">
            <button
              type="button"
              onClick={() => setSourceMode('prompt')}
              className={`rounded-md px-3 py-1.5 text-[13px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                sourceMode === 'prompt'
                  ? 'bg-white text-[#111827] shadow-[0_1px_2px_rgba(17,24,39,0.08)]'
                  : 'text-[#4B5563] hover:text-[#111827]'
              }`}
            >
              По описанию
            </button>
            <button
              type="button"
              onClick={() => {
                setGallery(loadGallery());
                setSourceMode('images');
              }}
              className={`rounded-md px-3 py-1.5 text-[13px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                sourceMode === 'images'
                  ? 'bg-white text-[#111827] shadow-[0_1px_2px_rgba(17,24,39,0.08)]'
                  : 'text-[#4B5563] hover:text-[#111827]'
              }`}
            >
              Из своих фото
            </button>
          </div>
        </div>

        {/* Form Card */}
        <form
          onSubmit={handleSubmit}
          className="rounded-xl border border-[#E5E7EB] bg-white p-4 sm:p-5 space-y-4"
        >
          {sourceMode === 'prompt' ? (
            <div>
              <label
                htmlFor="video-prompt-input"
                className="block text-[13px] font-medium text-[#374151]"
              >
                Сцена для видео
              </label>
              <textarea
                id="video-prompt-input"
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                rows={2}
                maxLength={600}
                placeholder="Например: северный лес на рассвете в тумане, мягкие лучи солнца сквозь сосны..."
                className="weshi-scroll mt-2 min-h-[70px] w-full resize-none rounded-lg border border-[#D1D5DB] bg-[#FCFDFE] px-3.5 py-2.5 text-[15px] leading-relaxed text-[#111827] placeholder:text-[#6B7280] focus:border-[#1D4ED8] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15 transition-colors"
              />
              <p className="mt-1.5 text-[12px] text-[#6B7280]">
                Новый кадр создаётся раз в 30 секунд. Менять движение камеры, эффекты, формат и подпись для уже созданного кадра можно сразу и без ограничений.
              </p>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span className="text-[12.5px] text-[#6B7280]">Стиль</span>
                <div className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-[#F1F3F6] p-1">
                  {STYLE_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setStyle(opt.value)}
                      className={`rounded-md px-2.5 py-1 text-[12.5px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        style === opt.value
                          ? 'bg-white text-[#111827] shadow-[0_1px_2px_rgba(17,24,39,0.08)]'
                          : 'text-[#4B5563] hover:text-[#111827]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-[13.5px] font-medium text-[#111827]">
                    Выберите от 1 до 6 изображений
                  </p>
                  <p className="text-[12px] text-[#6B7280]">
                    Загрузите с устройства или выберите из недавних фото — ролик соберётся мгновенно и без лимитов.
                  </p>
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handleUploadFiles}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={selectedFrames.length >= 6}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#D1D5DB] bg-white px-3.5 py-2 text-[13px] font-medium text-[#111827] hover:bg-[#F9FAFB] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <ImagePlus className="h-4 w-4 text-[#4B5563]" />
                  <span>Загрузить фото</span>
                </button>
              </div>

              {selectedFrames.length > 0 && (
                <div className="flex flex-wrap gap-2.5">
                  {selectedFrames.map((frame, index) => (
                    <div
                      key={frame.id}
                      className="group relative h-20 w-20 overflow-hidden rounded-lg border border-[#D1D5DB] bg-[#F1F3F6]"
                    >
                      <img
                        src={frame.url}
                        alt={frame.label}
                        className="h-full w-full object-cover"
                      />
                      <span className="absolute left-1 top-1 rounded bg-[#111827]/75 px-1.5 py-0.5 text-[10px] font-medium text-white tabular-nums">
                        {index + 1}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeFrame(frame)}
                        aria-label="Убрать кадр"
                        className="absolute right-1 top-1 inline-flex h-5 w-5 items-center justify-center rounded bg-white/90 text-[#111827] hover:bg-[#FEE2E2] hover:text-[#B91C1C] transition-colors cursor-pointer"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {gallery.length > 0 && (
                <div className="border-t border-[#F1F3F6] pt-3">
                  <p className="mb-2 text-[12px] font-medium text-[#6B7280]">
                    Из недавних сгенерированных фото
                  </p>
                  <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                    {gallery.map((item) => {
                      const isSelected = selectedFrames.some((f) => f.id === item.id);
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => toggleGalleryImage(item)}
                          className={`group relative aspect-square overflow-hidden rounded-lg border transition-all cursor-pointer ${
                            isSelected
                              ? 'border-[#1D4ED8] ring-2 ring-[#1D4ED8]/25'
                              : 'border-[#E5E7EB] hover:border-[#9CA3AF]'
                          }`}
                        >
                          <img
                            src={item.imageUrl}
                            alt={item.prompt}
                            className="h-full w-full object-cover"
                          />
                          {isSelected && (
                            <span className="absolute inset-0 flex items-center justify-center bg-[#1D4ED8]/25">
                              <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#1D4ED8] text-white">
                                <Check className="h-3.5 w-3.5" />
                              </span>
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Video Settings */}
          <div className="grid grid-cols-1 gap-3 border-t border-[#F1F3F6] pt-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <span className="mb-1.5 block text-[12px] font-medium text-[#6B7280]">
                Формат
              </span>
              <div className="flex items-center gap-1 rounded-lg bg-[#F1F3F6] p-1">
                {ASPECT_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setAspectRatio(opt.value)}
                    className={`flex-1 rounded-md py-1.5 text-[12.5px] font-medium tabular-nums transition-colors cursor-pointer ${
                      aspectRatio === opt.value
                        ? 'bg-white text-[#111827] shadow-[0_1px_2px_rgba(17,24,39,0.08)]'
                        : 'text-[#4B5563] hover:text-[#111827]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="mb-1.5 block text-[12px] font-medium text-[#6B7280]">
                Длительность
              </span>
              <div className="flex items-center gap-1 rounded-lg bg-[#F1F3F6] p-1">
                {DURATION_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setDurationSeconds(opt.value)}
                    className={`flex-1 rounded-md py-1.5 text-[12.5px] font-medium tabular-nums transition-colors cursor-pointer ${
                      durationSeconds === opt.value
                        ? 'bg-white text-[#111827] shadow-[0_1px_2px_rgba(17,24,39,0.08)]'
                        : 'text-[#4B5563] hover:text-[#111827]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label
                htmlFor="video-motion-select"
                className="mb-1.5 block text-[12px] font-medium text-[#6B7280]"
              >
                Движение камеры
              </label>
              <select
                id="video-motion-select"
                value={motion}
                onChange={(e) => setMotion(e.target.value as VideoMotion)}
                className="w-full rounded-lg border border-[#D1D5DB] bg-white px-3 py-2 text-[13px] font-medium text-[#111827] focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15 cursor-pointer"
              >
                {MOTION_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="video-effect-select"
                className="mb-1.5 block text-[12px] font-medium text-[#6B7280]"
              >
                Атмосфера
              </label>
              <select
                id="video-effect-select"
                value={effect}
                onChange={(e) => setEffect(e.target.value as VideoEffect)}
                className="w-full rounded-lg border border-[#D1D5DB] bg-white px-3 py-2 text-[13px] font-medium text-[#111827] focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15 cursor-pointer"
              >
                {EFFECT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1">
              <label
                htmlFor="video-caption-input"
                className="mb-1.5 block text-[12px] font-medium text-[#6B7280]"
              >
                Подпись на видео (необязательно)
              </label>
              <input
                id="video-caption-input"
                type="text"
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                maxLength={120}
                placeholder="Например: Утро в северном лесу"
                className="w-full rounded-lg border border-[#D1D5DB] bg-[#FCFDFE] px-3.5 py-2 text-[14px] text-[#111827] placeholder:text-[#6B7280] focus:border-[#1D4ED8] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15 transition-colors"
              />
            </div>

            {sourceMode === 'prompt' ? (
              <button
                type="submit"
                disabled={!prompt.trim() || isBusy || cooldownSeconds > 0}
                className="inline-flex h-[40px] items-center justify-center gap-2 rounded-lg bg-[#1D4ED8] px-5 text-[13.5px] font-medium text-white hover:bg-[#1E40AF] disabled:bg-[#E5E7EB] disabled:text-[#9CA3AF] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
              >
                {phase === 'generating-scene' ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Создаём кадр…</span>
                  </>
                ) : phase === 'rendering' ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span className="tabular-nums">
                      Рендер {Math.round(renderProgress * 100)}%
                    </span>
                  </>
                ) : cooldownSeconds > 0 ? (
                  <span className="tabular-nums">Подождите {cooldownSeconds} с</span>
                ) : (
                  <>
                    <Film className="h-4 w-4" />
                    <span>Создать видео</span>
                  </>
                )}
              </button>
            ) : (
              <button
                type="submit"
                disabled={selectedFrames.length === 0 || isBusy}
                className="inline-flex h-[40px] items-center justify-center gap-2 rounded-lg bg-[#1D4ED8] px-5 text-[13.5px] font-medium text-white hover:bg-[#1E40AF] disabled:bg-[#E5E7EB] disabled:text-[#9CA3AF] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
              >
                {phase === 'rendering' ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span className="tabular-nums">
                      Рендер {Math.round(renderProgress * 100)}%
                    </span>
                  </>
                ) : (
                  <>
                    <Film className="h-4 w-4" />
                    <span>Собрать видео</span>
                  </>
                )}
              </button>
            )}
          </div>

          {sourceMode === 'prompt' && !isBusy && (
            <div className="border-t border-[#F1F3F6] pt-3">
              <div className="flex flex-wrap gap-x-4 gap-y-2 text-[12.5px]">
                <span className="text-[#6B7280]">Примеры:</span>
                {SAMPLE_VIDEO_PROMPTS.map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    disabled={cooldownSeconds > 0}
                    onClick={() => handleGenerateFromPrompt(sample)}
                    className="text-left text-[#374151] underline decoration-[#D1D5DB] underline-offset-4 hover:text-[#1D4ED8] hover:decoration-[#1D4ED8] disabled:opacity-50 transition-colors cursor-pointer disabled:cursor-not-allowed"
                  >
                    {sample.length > 36 ? `${sample.slice(0, 36)}…` : sample}
                  </button>
                ))}
              </div>
            </div>
          )}
        </form>

        {/* Error Alert */}
        {error && (
          <div className="mt-4 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-[14px] text-[#991B1B]">
            {error}
          </div>
        )}

        {/* Output / Preview Area */}
        <div className="mt-6">
          {isBusy ? (
            <div className="rounded-xl border border-[#E5E7EB] bg-white p-6">
              <div
                className={`mx-auto flex w-full flex-col items-center justify-center rounded-lg bg-[#F1F3F6] px-6 text-center ${getAspectClass(aspectRatio)}`}
              >
                <Loader2 className="h-7 w-7 animate-spin text-[#1D4ED8]" />
                <p className="mt-3 text-[14.5px] font-medium text-[#111827]">
                  {phase === 'generating-scene'
                    ? 'Создаём сцену по вашему описанию…'
                    : `Рендерим видеоролик… ${Math.round(renderProgress * 100)}%`}
                </p>
                <p className="mt-1 text-[12.5px] text-[#6B7280]">
                  {phase === 'generating-scene'
                    ? 'Обычно занимает 3–10 секунд'
                    : `Длительность ролика: ${durationSeconds} сек. Пожалуйста, не закрывайте вкладку.`}
                </p>

                {phase === 'rendering' && (
                  <>
                    <div className="mt-4 h-1.5 w-full max-w-[260px] overflow-hidden rounded-full bg-[#E5E7EB]">
                      <div
                        className="h-full rounded-full bg-[#1D4ED8] transition-[width] duration-150"
                        style={{width: `${Math.round(renderProgress * 100)}%`}}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleCancelRender}
                      className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-[#D1D5DB] bg-white px-3 py-1.5 text-[12.5px] font-medium text-[#374151] hover:bg-[#F9FAFB] cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                      <span>Отменить</span>
                    </button>
                  </>
                )}
              </div>
            </div>
          ) : result ? (
            <div className="rounded-xl border border-[#E5E7EB] bg-white p-4 sm:p-6">
              <div className="flex justify-center overflow-hidden rounded-lg bg-[#0F172A]">
                <video
                  key={result.url}
                  src={result.url}
                  controls
                  autoPlay
                  loop
                  playsInline
                  className="max-h-[540px] w-auto max-w-full"
                />
              </div>

              <div className="mt-4 flex flex-col justify-between gap-4 border-t border-[#F1F3F6] pt-4 sm:flex-row sm:items-center">
                <div className="min-w-0">
                  <p className="truncate text-[14.5px] font-medium text-[#111827]">
                    {resultLabel}
                  </p>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[12px] text-[#6B7280] tabular-nums">
                    <span>
                      {result.width}×{result.height}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{result.durationSeconds} сек</span>
                    <span aria-hidden="true">·</span>
                    <span>.{result.extension}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {(result.blob.size / (1024 * 1024)).toFixed(1)} МБ
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {canReRender && (
                    <button
                      type="button"
                      onClick={handleReRenderWithCurrentSettings}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#D1D5DB] bg-white px-3.5 py-2 text-[13px] font-medium text-[#111827] hover:bg-[#F9FAFB] transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <RotateCcw className="h-3.5 w-3.5 text-[#4B5563]" />
                      <span>Обновить эффекты</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleDownload}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#111827] px-3.5 py-2 text-[13px] font-medium text-white hover:bg-[#374151] transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Скачать видео</span>
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#D1D5DB] bg-white/70 px-6 py-14 text-center">
              <Film className="h-8 w-8 text-[#9CA3AF]" />
              <p className="mt-3 font-display text-[15.5px] font-semibold text-[#111827]">
                Здесь появится ваше видео
              </p>
              <p className="mt-1 max-w-[420px] text-[13.5px] text-[#6B7280]">
                Опишите сцену или выберите свои фотографии — мы добавим плавное движение камеры, атмосферу и соберём готовый видеофайл для скачивания.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
