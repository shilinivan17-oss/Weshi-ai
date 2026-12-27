import React, {useEffect, useRef, useState} from 'react';
import {
  ArrowLeft,
  Download,
  ImageIcon,
  Loader2,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import {formatShortTime} from '../types/chat';

export type AspectRatioOption = '1:1' | '4:3' | '3:4' | '16:9' | '9:16';
export type ImageStyleOption = 'photo' | 'cinematic' | 'illustration' | '3d' | 'exact';

interface GeneratedImage {
  id: string;
  prompt: string;
  refinedPrompt?: string;
  imageUrl: string;
  mimeType: string;
  aspectRatio: AspectRatioOption;
  style?: ImageStyleOption;
  width: number;
  height: number;
  seed: number;
  createdAt: number;
}

const IMAGE_STORAGE_KEY = 'weshi_ai_images_v1';
const IMAGE_COOLDOWN_STORAGE_KEY = 'weshi_ai_image_cooldown_until_v1';
const DEFAULT_COOLDOWN_SECONDS = 30;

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

const ASPECT_OPTIONS: Array<{value: AspectRatioOption; label: string}> = [
  {value: '1:1', label: '1:1'},
  {value: '4:3', label: '4:3'},
  {value: '3:4', label: '3:4'},
  {value: '16:9', label: '16:9'},
  {value: '9:16', label: '9:16'},
];

const STYLE_OPTIONS: Array<{value: ImageStyleOption; label: string}> = [
  {value: 'photo', label: 'Фото'},
  {value: 'cinematic', label: 'Детально'},
  {value: 'illustration', label: 'Иллюстрация'},
  {value: '3d', label: '3D'},
  {value: 'exact', label: 'Без стиля'},
];

const SAMPLE_PROMPTS = [
  'Уютное рабочее место для учебы у окна, мягкий утренний свет, книги и чашка кофе',
  'Горное озеро на рассвете в тумане, реалистичная фотография, спокойные цвета',
  'Минималистичная футуристичная библиотека с высокими окнами и теплым светом',
  'Рыжий кот в очках сидит рядом с раскрытым ноутбуком и тетрадями',
];

function makeId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function loadImages(): GeneratedImage[] {
  try {
    const raw = localStorage.getItem(IMAGE_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is GeneratedImage =>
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

function saveImagesSafely(items: GeneratedImage[]) {
  let trimmed = items.slice(0, 8);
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

function getAspectClass(ratio: AspectRatioOption): string {
  switch (ratio) {
    case '4:3':
      return 'aspect-[4/3]';
    case '3:4':
      return 'aspect-[3/4]';
    case '16:9':
      return 'aspect-[16/9]';
    case '9:16':
      return 'aspect-[9/16]';
    default:
      return 'aspect-square';
  }
}

interface ImageGeneratorProps {
  onBackToChat: () => void;
}

export const ImageGenerator: React.FC<ImageGeneratorProps> = ({onBackToChat}) => {
  const [prompt, setPrompt] = useState('');
  const [aspectRatio, setAspectRatio] = useState<AspectRatioOption>('1:1');
  const [style, setStyle] = useState<ImageStyleOption>('photo');
  const [gallery, setGallery] = useState<GeneratedImage[]>(() => loadImages());
  const [selectedId, setSelectedId] = useState<string | null>(() => {
    const initial = loadImages();
    return initial[0]?.id ?? null;
  });
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cooldownSeconds, setCooldownSeconds] = useState<number>(() =>
    readInitialCooldownSeconds(),
  );

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const activeImage = gallery.find((item) => item.id === selectedId) ?? gallery[0] ?? null;

  useEffect(() => {
    saveImagesSafely(gallery);
  }, [gallery]);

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
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
  }, [prompt]);

  const handleGenerate = async (
    customPrompt?: string,
    customRatio?: AspectRatioOption,
    customStyle?: ImageStyleOption,
  ) => {
    const finalPrompt = (customPrompt ?? prompt).trim();
    const finalRatio = customRatio ?? aspectRatio;
    const finalStyle = customStyle ?? style;
    if (!finalPrompt || isGenerating || cooldownSeconds > 0) return;

    if (customPrompt) {
      setPrompt(customPrompt);
    }

    setIsGenerating(true);
    setError(null);

    try {
      const response = await fetch('/api/generate-image', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          prompt: finalPrompt,
          aspectRatio: finalRatio,
          style: finalStyle,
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
            : 'Не удалось создать фото. Попробуйте еще раз.',
        );
      }

      const newItem: GeneratedImage = {
        id: makeId(),
        prompt: finalPrompt,
        refinedPrompt:
          typeof data.refinedPrompt === 'string' ? data.refinedPrompt : undefined,
        imageUrl: data.imageUrl,
        mimeType: data.mimeType || 'image/jpeg',
        aspectRatio: finalRatio,
        style: finalStyle,
        width: data.width || 768,
        height: data.height || 768,
        seed: data.seed || 0,
        createdAt: Date.now(),
      };

      setGallery((prev) => [newItem, ...prev].slice(0, 8));
      setSelectedId(newItem.id);

      const nextCooldown =
        typeof data.cooldownSeconds === 'number' && data.cooldownSeconds > 0
          ? Math.ceil(data.cooldownSeconds)
          : DEFAULT_COOLDOWN_SECONDS;
      setCooldownSeconds(nextCooldown);
      saveCooldownUntil(nextCooldown);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Ошибка при генерации изображения. Попробуйте еще раз.',
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDownload = (item: GeneratedImage) => {
    const ext = item.mimeType.includes('png') ? 'png' : 'jpg';
    const link = document.createElement('a');
    link.href = item.imageUrl;
    link.download = `weshi-ai-${item.seed || item.createdAt}.${ext}`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleDelete = (id: string) => {
    setGallery((prev) => {
      const next = prev.filter((item) => item.id !== id);
      if (selectedId === id) {
        setSelectedId(next[0]?.id ?? null);
      }
      return next;
    });
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleGenerate();
    }
  };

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
              Генерация фото
            </h1>
            <p className="mt-1.5 text-[15px] text-[#4B5563]">
              Опишите сюжет своими словами — изображение создаётся по запросу без API-ключа.
            </p>
          </div>
        </div>

        {/* Prompt Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleGenerate();
          }}
          className="rounded-xl border border-[#E5E7EB] bg-white p-4 sm:p-5"
        >
          <label
            htmlFor="image-prompt-input"
            className="block text-[13px] font-medium text-[#374151]"
          >
            Описание изображения
          </label>
          <textarea
            ref={textareaRef}
            id="image-prompt-input"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={handleKeyDown}
            rows={2}
            maxLength={600}
            placeholder="Например: спокойный рабочий стол у окна на закате, книги, лампа, реалистичное фото..."
            className="weshi-scroll mt-2 min-h-[72px] w-full resize-none rounded-lg border border-[#D1D5DB] bg-[#FCFDFE] px-3.5 py-2.5 text-[15px] leading-relaxed text-[#111827] placeholder:text-[#6B7280] focus:border-[#1D4ED8] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15 transition-colors"
          />

          <p className="mt-1.5 text-[12px] text-[#6B7280]">
            Для максимальной точности укажите главный объект, цвет, позу, место и освещение. Ограничение: 1 фото раз в 30 секунд.
          </p>

          <div className="mt-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[12.5px] text-[#6B7280]">Стиль</span>
                <div className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-[#F1F3F6] p-1">
                  {STYLE_OPTIONS.map((opt) => {
                    const active = style === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setStyle(opt.value)}
                        className={`rounded-md px-2.5 py-1 text-[12.5px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                          active
                            ? 'bg-white text-[#111827] shadow-[0_1px_2px_rgba(17,24,39,0.08)]'
                            : 'text-[#4B5563] hover:text-[#111827]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[12.5px] text-[#6B7280]">Формат</span>
                <div className="inline-flex items-center gap-1 rounded-lg bg-[#F1F3F6] p-1">
                  {ASPECT_OPTIONS.map((opt) => {
                    const active = aspectRatio === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setAspectRatio(opt.value)}
                        className={`rounded-md px-2.5 py-1 text-[12.5px] font-medium tabular-nums transition-colors cursor-pointer whitespace-nowrap ${
                          active
                            ? 'bg-white text-[#111827] shadow-[0_1px_2px_rgba(17,24,39,0.08)]'
                            : 'text-[#4B5563] hover:text-[#111827]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={!prompt.trim() || isGenerating || cooldownSeconds > 0}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#1D4ED8] px-5 py-2.5 text-[13.5px] font-medium text-white hover:bg-[#1E40AF] disabled:bg-[#E5E7EB] disabled:text-[#9CA3AF] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8]/40 focus-visible:ring-offset-2"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Генерация…</span>
                </>
              ) : cooldownSeconds > 0 ? (
                <span className="tabular-nums">Подождите {cooldownSeconds} с</span>
              ) : (
                <span>Сгенерировать</span>
              )}
            </button>
          </div>

          {!isGenerating && (
            <div className="mt-4 border-t border-[#F1F3F6] pt-3">
              <div className="flex flex-wrap gap-x-4 gap-y-2 text-[12.5px]">
                <span className="text-[#6B7280]">Примеры:</span>
                {SAMPLE_PROMPTS.map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    onClick={() => handleGenerate(sample)}
                    className="text-left text-[#374151] underline decoration-[#D1D5DB] underline-offset-4 hover:text-[#1D4ED8] hover:decoration-[#1D4ED8] transition-colors cursor-pointer"
                  >
                    {sample.length > 38 ? `${sample.slice(0, 38)}…` : sample}
                  </button>
                ))}
              </div>
            </div>
          )}
        </form>

        {/* Error Alert */}
        {error && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-[14px] text-[#991B1B]">
            <span>{error}</span>
            <button
              type="button"
              onClick={() => handleGenerate()}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#FCA5A5] bg-white px-3 py-1.5 text-[12.5px] font-medium text-[#991B1B] hover:bg-[#FEE2E2] transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Повторить</span>
            </button>
          </div>
        )}

        {/* Active Preview */}
        <div className="mt-6">
          {isGenerating ? (
            <div className="rounded-xl border border-[#E5E7EB] bg-white p-6">
              <div
                className={`mx-auto flex w-full max-w-[520px] flex-col items-center justify-center rounded-lg bg-[#F1F3F6] text-center ${getAspectClass(aspectRatio)}`}
              >
                <Loader2 className="h-7 w-7 animate-spin text-[#1D4ED8]" />
                <p className="mt-3 text-[14px] font-medium text-[#111827]">
                  Создаем изображение…
                </p>
                <p className="mt-1 text-[12.5px] text-[#6B7280]">
                  Обычно это занимает 3–10 секунд
                </p>
              </div>
            </div>
          ) : activeImage ? (
            <div className="rounded-xl border border-[#E5E7EB] bg-white p-4 sm:p-6">
              <div className="flex justify-center overflow-hidden rounded-lg bg-[#F1F3F6]">
                <img
                  src={activeImage.imageUrl}
                  alt={activeImage.prompt}
                  referrerPolicy="no-referrer"
                  className="max-h-[540px] w-auto object-contain"
                />
              </div>

              <div className="mt-4 flex flex-col justify-between gap-4 border-t border-[#F1F3F6] pt-4 sm:flex-row sm:items-start">
                <div className="min-w-0">
                  <p className="text-[14.5px] font-medium leading-snug text-[#111827]">
                    {activeImage.prompt}
                  </p>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[12px] text-[#6B7280] tabular-nums">
                    <span>
                      {activeImage.width}×{activeImage.height}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{activeImage.aspectRatio}</span>
                    {activeImage.style && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>
                          {STYLE_OPTIONS.find((s) => s.value === activeImage.style)?.label ??
                            activeImage.style}
                        </span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span>{formatShortTime(activeImage.createdAt)}</span>
                  </div>
                  {activeImage.refinedPrompt && (
                    <details className="mt-2 text-[12px] text-[#6B7280]">
                      <summary className="cursor-pointer select-none hover:text-[#111827] transition-colors">
                        Уточнённый запрос для генерации
                      </summary>
                      <p className="mt-1.5 max-w-[64ch] rounded-lg bg-[#F6F7F9] px-3 py-2 font-mono text-[11.5px] leading-relaxed text-[#374151]">
                        {activeImage.refinedPrompt}
                      </p>
                    </details>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={cooldownSeconds > 0}
                    onClick={() =>
                      handleGenerate(
                        activeImage.prompt,
                        activeImage.aspectRatio,
                        activeImage.style,
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#D1D5DB] bg-white px-3.5 py-2 text-[13px] font-medium text-[#111827] hover:bg-[#F9FAFB] disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer disabled:cursor-not-allowed"
                  >
                    <RotateCcw className="h-3.5 w-3.5 text-[#4B5563]" />
                    <span>Ещё вариант</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownload(activeImage)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#111827] px-3.5 py-2 text-[13px] font-medium text-white hover:bg-[#374151] transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Скачать</span>
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#D1D5DB] bg-white/70 px-6 py-14 text-center">
              <ImageIcon className="h-8 w-8 text-[#9CA3AF]" />
              <p className="mt-3 font-display text-[15.5px] font-semibold text-[#111827]">
                Здесь появится ваше фото
              </p>
              <p className="mt-1 max-w-[380px] text-[13.5px] text-[#6B7280]">
                Введите описание выше или выберите один из примеров, чтобы сгенерировать первое изображение.
              </p>
            </div>
          )}
        </div>

        {/* History Gallery */}
        {gallery.length > 0 && (
          <section className="mt-8">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-[15px] font-semibold text-[#111827]">
                Недавние изображения
              </h2>
              <span className="text-[12.5px] text-[#6B7280] tabular-nums">
                {gallery.length} из 8
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
              {gallery.map((item) => {
                const isSelected = activeImage?.id === item.id;
                return (
                  <div
                    key={item.id}
                    className={`group relative overflow-hidden rounded-xl border bg-white transition-all ${
                      isSelected
                        ? 'border-[#1D4ED8] ring-2 ring-[#1D4ED8]/20'
                        : 'border-[#E5E7EB] hover:border-[#9CA3AF]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedId(item.id)}
                      className="block w-full text-left cursor-pointer focus-visible:outline-none"
                    >
                      <div className="aspect-square w-full overflow-hidden bg-[#F1F3F6]">
                        <img
                          src={item.imageUrl}
                          alt={item.prompt}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
                        />
                      </div>
                      <div className="px-2.5 py-2">
                        <p className="truncate text-[12px] text-[#374151]">
                          {item.prompt}
                        </p>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(item.id)}
                      aria-label="Удалить изображение"
                      title="Удалить"
                      className="absolute right-1.5 top-1.5 inline-flex h-7 w-7 items-center justify-center rounded-md bg-white/90 text-[#4B5563] opacity-100 sm:opacity-0 sm:group-hover:opacity-100 hover:bg-[#FEE2E2] hover:text-[#B91C1C] transition-all cursor-pointer shadow-sm"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </div>
  );
};
