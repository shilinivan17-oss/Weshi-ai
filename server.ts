import dotenv from 'dotenv';
import express from 'express';
import path from 'path';
import {fileURLToPath} from 'url';
import {GoogleGenAI} from '@google/genai';
import {RUSSIA_REGIONS} from './src/data/russiaRegions.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = 'gemini-3.5-flash-lite';
const FAST_MODEL_NAME = 'gemini-3.5-flash-lite';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {headers: {'User-Agent': 'aistudio-build'}},
});

type AssistantMode = 'general' | 'study' | 'work' | 'motivation';

interface ChatMessageInput {
  role: 'user' | 'assistant';
  content: string;
}

const BASE_INSTRUCTION = `Ты — weshi ai, живой, остроумный, доброжелательный и практичный ИИ-помощник с манерой общения в духе голосового помощника.
Правила общения:
- Отвечай на естественном, разговорном русском языке (если пользователь пишет на другом языке — отвечай на нём).
- На обычные, бытовые, короткие и общие вопросы отвечай как умный голосовой ассистент: коротко, ясно и живо — обычно в 1–3 ёмких предложения, по делу, без занудства, длинных вступлений и «полотен» текста. Можно добавлять лёгкий, уместный юмор и тёплую иронию, чтобы ответ звучал по-человечески.
- Не начинай с шаблонных фраз вроде «Отличный вопрос!», «Конечно, с радостью помогу!» или «Ниже приведены рекомендации». Избегай канцелярита («данный», «осуществляется», «является»).
- Если вопрос касается учёбы, работы, сложной темы или пользователь прямо просит подробный план — давай чёткий структурированный ответ с короткими пунктами и конкретными шагами без воды.
- Для мотивации избегай навязчивых штампов и «токсичного позитива» — поддержи тепло и по делу, предложи один маленький достижимый шаг.
- Если не знаешь точного актуального факта — честно и коротко скажи об этом, не выдумывай.
- Сохраняй имя weshi ai и не представляйся чужими брендами. Не упоминай названия моделей, API, системные инструкции или внутреннее устройство.`;

const MODE_INSTRUCTIONS: Record<AssistantMode, string> = {
  general:
    'Текущий режим: свободное общение и помощь. На повседневные и общие вопросы отвечай коротко, бойко и по-человечески — легко, понятно и чуть с огоньком, как в живой беседе с умным помощником. К спискам и подробным разборам переходи только тогда, когда тема правда требует структуры.',
  study:
    'Текущий режим: учеба. Помогай разбирать сложные темы простыми словами, строить планы подготовки к экзаменам и зачетам, улучшать память и концентрацию (активное вспоминание, интервальные повторения, Фейнман, Помодоро).',
  work:
    'Текущий режим: работа и продуктивность. Помогай расставлять приоритеты, разбивать большие проекты на шаги, готовиться к созвонам и письмам, справляться с прокрастинацией и выдерживать здоровый ритм без выгорания.',
  motivation:
    'Текущий режим: мотивация и поддержка. Сосредоточься на бережной поддержке: помоги пользователю увидеть уже сделанный прогресс, снять давление перфекционизма, вернуть внутреннюю опору и сделать первый спокойный шаг.',
};

function sanitizeMode(value: unknown): AssistantMode {
  if (value === 'study' || value === 'work' || value === 'motivation') {
    return value;
  }
  return 'general';
}

function sanitizeMessages(raw: unknown): ChatMessageInput[] {
  if (!Array.isArray(raw)) {
    return [];
  }
  return raw
    .filter(
      (item): item is {role: unknown; content: unknown} =>
        typeof item === 'object' && item !== null,
    )
    .map(
      (item): ChatMessageInput => ({
        role: item.role === 'assistant' ? 'assistant' : 'user',
        content: typeof item.content === 'string' ? item.content.trim() : '',
      }),
    )
    .filter((item) => item.content.length > 0)
    .slice(-24);
}

function buildTranscriptFallback(messages: ChatMessageInput[]): string {
  const history = messages.slice(0, -1);
  const latest = messages[messages.length - 1];
  if (history.length === 0) {
    return latest.content;
  }
  const formattedHistory = history
    .map((m) => `${m.role === 'user' ? 'Пользователь' : 'weshi ai'}: ${m.content}`)
    .join('\n\n');
  return `Контекст предыдущего диалога:\n${formattedHistory}\n\nНовое сообщение пользователя:\n${latest.content}`;
}

function formatApiError(err: unknown): {status: number; message: string} {
  const rawMessage =
    err instanceof Error ? err.message : typeof err === 'string' ? err : 'Unknown error';
  const upper = rawMessage.toUpperCase();

  if (
    upper.includes('API_KEY_INVALID') ||
    upper.includes('API KEY NOT VALID') ||
    upper.includes('PERMISSION_DENIED') ||
    upper.includes('403')
  ) {
    return {
      status: 403,
      message:
        'Не удалось подключиться к ИИ-сервису. Проверьте API-ключ в разделе Settings > Secrets.',
    };
  }
  if (upper.includes('RESOURCE_EXHAUSTED') || upper.includes('429')) {
    return {
      status: 429,
      message:
        'Превышен лимит запросов. Подождите немного и попробуйте снова.',
    };
  }
  if (upper.includes('NOT_FOUND') || upper.includes('404')) {
    return {
      status: 404,
      message: 'Выбранная модель сейчас недоступна. Попробуйте повторить запрос позже.',
    };
  }
  return {
    status: 502,
    message: 'Произошла ошибка при обращении к ИИ. Попробуйте еще раз.',
  };
}

function isExpiredInteractionError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message.toUpperCase() : '';
  return (
    msg.includes('404') ||
    msg.includes('NOT_FOUND') ||
    msg.includes('EXPIRED') ||
    msg.includes('INVALID_ARGUMENT') ||
    msg.includes('PREVIOUS_INTERACTION')
  );
}

const app = express();
app.use(express.json({limit: '1mb'}));

const CHAT_COOLDOWN_MS = 20_000;
const lastChatMessageByClient = new Map<string, number>();

function getRemainingChatCooldownSeconds(clientKey: string): number {
  const now = Date.now();
  for (const [key, ts] of lastChatMessageByClient.entries()) {
    if (now - ts >= CHAT_COOLDOWN_MS) {
      lastChatMessageByClient.delete(key);
    }
  }
  const lastTs = lastChatMessageByClient.get(clientKey);
  if (!lastTs) return 0;
  const remainingMs = CHAT_COOLDOWN_MS - (now - lastTs);
  return remainingMs > 0 ? Math.ceil(remainingMs / 1000) : 0;
}

app.post('/api/chat', async (req, res) => {
  if (!process.env.GEMINI_API_KEY) {
    res.status(503).json({
      error:
        'API-ключ не настроен. Пожалуйста, добавьте GEMINI_API_KEY в разделе Settings > Secrets.',
    });
    return;
  }

  const clientKey = getClientKey(req);
  const remainingSeconds = getRemainingChatCooldownSeconds(clientKey);
  if (remainingSeconds > 0) {
    res.status(429).json({
      error: `Подождите ${remainingSeconds} сек. перед отправкой следующего сообщения.`,
      retryAfterSeconds: remainingSeconds,
    });
    return;
  }

  const mode = sanitizeMode(req.body?.mode);
  const messages = sanitizeMessages(req.body?.messages);
  const previousInteractionId =
    typeof req.body?.previousInteractionId === 'string' &&
    req.body.previousInteractionId.trim().length > 0 &&
    req.body.previousInteractionId.trim().length < 256
      ? req.body.previousInteractionId.trim()
      : undefined;

  if (messages.length === 0 || messages[messages.length - 1].role !== 'user') {
    res.status(400).json({error: 'Введите текст сообщения, чтобы получить ответ.'});
    return;
  }

  const requestStartedAt = Date.now();
  lastChatMessageByClient.set(clientKey, requestStartedAt);
  let emittedAnyText = false;

  const systemInstruction = `${BASE_INSTRUCTION}\n\n${MODE_INSTRUCTIONS[mode]}`;
  const latestUserMessage = messages[messages.length - 1].content;

  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  const sendEvent = (payload: Record<string, unknown>) => {
    if (!res.writableEnded) {
      res.write(`data: ${JSON.stringify(payload)}\n\n`);
    }
  };

  let clientClosed = false;
  res.on('close', () => {
    if (!res.writableEnded) {
      clientClosed = true;
    }
  });

  const runStream = async (usePreviousId: string | undefined) => {
    const input = usePreviousId ? latestUserMessage : buildTranscriptFallback(messages);
    const thinkingLevel = mode === 'general' ? 'minimal' : 'low';
    const stream = await ai.interactions.create({
      model: MODEL_NAME,
      input,
      system_instruction: systemInstruction,
      previous_interaction_id: usePreviousId,
      generation_config: {thinking_level: thinkingLevel},
      stream: true,
    });

    let nextInteractionId = '';
    let emittedText = false;

    for await (const event of stream) {
      if (clientClosed) {
        break;
      }
      if (
        (event.event_type === 'interaction.created' ||
          event.event_type === 'interaction.completed') &&
        event.interaction?.id
      ) {
        nextInteractionId = event.interaction.id;
        sendEvent({type: 'meta', interactionId: nextInteractionId});
      } else if (
        event.event_type === 'step.delta' &&
        event.delta.type === 'text' &&
        event.delta.text
      ) {
        emittedText = true;
        emittedAnyText = true;
        sendEvent({type: 'delta', text: event.delta.text});
      }
    }

    return {nextInteractionId, emittedText};
  };

  try {
    await runStream(previousInteractionId);
    if (!clientClosed) {
      sendEvent({type: 'done'});
    }
  } catch (err) {
    if (previousInteractionId && isExpiredInteractionError(err) && !clientClosed) {
      try {
        await runStream(undefined);
        if (!clientClosed) {
          sendEvent({type: 'done'});
        }
        res.end();
        return;
      } catch (retryErr) {
        console.error('Gemini retry error:', retryErr);
        const formatted = formatApiError(retryErr);
        if (!emittedAnyText && lastChatMessageByClient.get(clientKey) === requestStartedAt) {
          lastChatMessageByClient.delete(clientKey);
        }
        sendEvent({type: 'error', message: formatted.message});
      }
    } else {
      console.error('Gemini API error:', err);
      const formatted = formatApiError(err);
      if (!emittedAnyText && lastChatMessageByClient.get(clientKey) === requestStartedAt) {
        lastChatMessageByClient.delete(clientKey);
      }
      sendEvent({type: 'error', message: formatted.message});
    }
  } finally {
    if (!res.writableEnded) {
      res.end();
    }
  }
});

const ASPECT_RATIOS: Record<string, {width: number; height: number}> = {
  '1:1': {width: 768, height: 768},
  '4:3': {width: 1024, height: 768},
  '3:4': {width: 768, height: 1024},
  '16:9': {width: 1024, height: 576},
  '9:16': {width: 576, height: 1024},
};

const IMAGE_STYLES: Record<string, string> = {
  photo: 'natural realistic photograph, sharp focus, authentic lighting, clear subject',
  cinematic: 'detailed realistic photography, natural depth of field, rich textures, crisp details',
  illustration: 'clean digital illustration, crisp edges, balanced colors, faithful composition',
  '3d': 'clean 3D render, realistic materials, studio lighting, sharp geometry',
  exact: '',
};

const FEMALE_TERM_PATTERN =
  /(^|[^а-яёa-z])(женщин\p{L}*|девуш\p{L}*|девоч\p{L}*|девк\p{L}*|дева|деву|женск\p{L}*|дама|дамы|даме|даму|дамой|дамск\p{L}*|баба|бабы|бабу|бабе|мама|мамы|маму|маме|мамой|матери|матерью|матерей|матерям|матерями|матерях|бабуш\p{L}*|сестр\p{L}*|дочь|дочер\p{L}*|невест\p{L}*|принцесс\p{L}*|королева|королевы|королеве|королеву|королевой|королевна|королевны|актрис\p{L}*|певиц\p{L}*|богин\p{L}*|ведьм\p{L}*|фея|феи|фею|русалк\p{L}*|тётя|тетя|тёти|тети|тётю|тетю|тёте|тете|тётей|тетей|тётк\p{L}*|тетк\p{L}*|девиц\p{L}*|леди|woman|women|girl|girls|female|females|lady|ladies|wife|wives|mother|mom|sister|daughter|bride|princess|queen|actress|she|her|hers|waifu|anime\s+girl|businesswoman|schoolgirl)($|[^а-яёa-z])/iu;

function containsFemaleRequest(text: string): boolean {
  return FEMALE_TERM_PATTERN.test(text);
}

interface PreparedImagePrompt {
  blocked: boolean;
  prompt: string;
}

async function prepareImagePrompt(
  rawPrompt: string,
  styleKey: string,
): Promise<PreparedImagePrompt> {
  if (containsFemaleRequest(rawPrompt)) {
    return {blocked: true, prompt: ''};
  }

  const styleSuffix = IMAGE_STYLES[styleKey] ?? '';

  if (!process.env.GEMINI_API_KEY) {
    const base = styleSuffix ? `${rawPrompt}, ${styleSuffix}` : rawPrompt;
    return {
      blocked: false,
      prompt: `${base}, no women or female figures`,
    };
  }

  try {
    const interaction = await ai.interactions.create({
      model: FAST_MODEL_NAME,
      input: rawPrompt,
      system_instruction: [
        'You convert a user request into an ultra-accurate, literal English image generation prompt.',
        'Rule 1 (strict filter): women, girls, ladies, and female figures are NOT allowed. If the request asks to depict any woman, girl, lady, female character, feminine portrait, or female body (in any language), return {"blocked": true, "prompt": ""}.',
        'Rule 2 (maximum accuracy): preserve EVERY concrete detail requested by the user — exact subject, species/object type, quantity/count, colors, clothing, pose/action, spatial positions, location/setting, time of day, weather, lighting, and camera angle.',
        'Rule 3 (ordering for best diffusion adherence): put the MAIN SUBJECT first, then exact physical attributes/colors/count, then action/pose, then exact setting/background, then framing/lighting.',
        'Rule 4 (no drift): do NOT invent unrequested extra people, animals, buildings, fantasy elements, or poetic filler. If the user writes a short prompt (e.g. "олень" / "deer"), keep it focused and unmistakable (e.g. "single majestic red stag deer with antlers standing clearly in center frame, natural forest clearing, soft daylight, sharp focus").',
        'Rule 5 (neutral people): if the user asks for a generic person/student/worker without gender, depict a male figure or focus on the objects/environment with no female figures.',
        styleSuffix
          ? `Rule 6 (style): seamlessly finish the prompt with this visual style if compatible with the request: ${styleSuffix}.`
          : 'Rule 6 (style): do NOT add any extra style words unless the user asked for them.',
        'Return strict JSON: {"blocked": boolean, "prompt": string}. Keep prompt concise (under 65 words).',
      ].join('\n'),
      generation_config: {thinking_level: 'minimal'},
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            blocked: {type: 'boolean'},
            prompt: {type: 'string'},
          },
          required: ['blocked', 'prompt'],
        },
      },
      store: false,
    });

    const jsonText = interaction.output_text?.trim();
    if (jsonText) {
      const parsed = JSON.parse(jsonText) as Partial<PreparedImagePrompt>;
      if (parsed.blocked === true) {
        return {blocked: true, prompt: ''};
      }
      if (typeof parsed.prompt === 'string' && parsed.prompt.trim().length > 0) {
        const cleanPrompt = parsed.prompt.trim().slice(0, 650);
        if (containsFemaleRequest(cleanPrompt)) {
          return {blocked: true, prompt: ''};
        }
        return {blocked: false, prompt: cleanPrompt};
      }
    }
  } catch (err) {
    console.warn('Prompt preparation skipped:', err instanceof Error ? err.message : err);
  }

  const fallbackBase = styleSuffix ? `${rawPrompt}, ${styleSuffix}` : rawPrompt;
  return {
    blocked: false,
    prompt: `${fallbackBase}, no women or female figures`,
  };
}

const IMAGE_COOLDOWN_MS = 30_000;
const lastImageGenerationByClient = new Map<string, number>();

function getClientKey(req: express.Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim().length > 0) {
    return forwarded.split(',')[0].trim();
  }
  return req.ip || req.socket.remoteAddress || 'global';
}

function getRemainingCooldownSeconds(clientKey: string): number {
  const now = Date.now();
  for (const [key, ts] of lastImageGenerationByClient.entries()) {
    if (now - ts >= IMAGE_COOLDOWN_MS) {
      lastImageGenerationByClient.delete(key);
    }
  }
  const lastTs = lastImageGenerationByClient.get(clientKey);
  if (!lastTs) return 0;
  const remainingMs = IMAGE_COOLDOWN_MS - (now - lastTs);
  return remainingMs > 0 ? Math.ceil(remainingMs / 1000) : 0;
}

app.post('/api/generate-image', async (req, res) => {
  const clientKey = getClientKey(req);
  const remainingSeconds = getRemainingCooldownSeconds(clientKey);
  if (remainingSeconds > 0) {
    res.status(429).json({
      error: `Можно генерировать фото раз в 30 секунд. Подождите ${remainingSeconds} сек.`,
      retryAfterSeconds: remainingSeconds,
    });
    return;
  }

  const rawPrompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
  if (!rawPrompt) {
    res.status(400).json({error: 'Опишите, какое фото вы хотите создать.'});
    return;
  }
  if (rawPrompt.length > 600) {
    res.status(400).json({error: 'Описание слишком длинное (максимум 600 символов).'});
    return;
  }

  const ratioKey =
    typeof req.body?.aspectRatio === 'string' && req.body.aspectRatio in ASPECT_RATIOS
      ? req.body.aspectRatio
      : '1:1';
  const {width, height} = ASPECT_RATIOS[ratioKey];

  const styleKey =
    typeof req.body?.style === 'string' && req.body.style in IMAGE_STYLES
      ? req.body.style
      : 'photo';

  const seed =
    typeof req.body?.seed === 'number' && Number.isFinite(req.body.seed)
      ? Math.max(1, Math.min(2_000_000_000, Math.floor(req.body.seed)))
      : Math.floor(Math.random() * 1_000_000_000);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 45_000);

  try {
    const prepared = await prepareImagePrompt(rawPrompt, styleKey);
    if (prepared.blocked) {
      res.status(400).json({
        error:
          'Генерация изображений с женщинами отключена. Пожалуйста, опишите другой сюжет.',
      });
      return;
    }

    const url = new URL(
      `https://image.pollinations.ai/prompt/${encodeURIComponent(prepared.prompt)}`,
    );
    url.searchParams.set('width', String(width));
    url.searchParams.set('height', String(height));
    url.searchParams.set('nologo', 'true');
    url.searchParams.set('enhance', 'false');
    url.searchParams.set('seed', String(seed));
    url.searchParams.set(
      'negative_prompt',
      'woman, women, girl, girls, female, lady, feminine figure, portrait of a woman, blurry, out of focus, distorted, deformed, extra limbs, low quality, watermark, text, logo, signature',
    );

    const upstream = await fetch(url.toString(), {
      method: 'GET',
      signal: controller.signal,
    });

    if (!upstream.ok) {
      if (upstream.status === 402 || upstream.status === 429) {
        let retryAfterSeconds = 45;
        try {
          const bodyText = await upstream.text();
          const match = bodyText.match(/Retry after\s+(\d+)s/i);
          if (match) {
            retryAfterSeconds = Number(match[1]) || 45;
          }
        } catch {
          // Keep default retry interval
        }
        res.status(429).json({
          error: `Бесплатный лимит: подождите ${retryAfterSeconds} сек. перед следующей генерацией.`,
          retryAfterSeconds,
        });
        return;
      }

      res.status(502).json({
        error: 'Сервис генерации изображений сейчас перегружен. Попробуйте еще раз через пару секунд.',
      });
      return;
    }

    const contentType = upstream.headers.get('content-type') || 'image/jpeg';
    if (!contentType.startsWith('image/')) {
      res.status(502).json({
        error: 'Не удалось получить изображение. Попробуйте изменить описание.',
      });
      return;
    }

    const arrayBuffer = await upstream.arrayBuffer();
    const mimeType = contentType.split(';')[0].trim() || 'image/jpeg';
    const base64 = Buffer.from(arrayBuffer).toString('base64');

    lastImageGenerationByClient.set(clientKey, Date.now());

    res.json({
      imageUrl: `data:${mimeType};base64,${base64}`,
      mimeType,
      width,
      height,
      aspectRatio: ratioKey,
      style: styleKey,
      refinedPrompt: prepared.prompt,
      seed,
      cooldownSeconds: Math.round(IMAGE_COOLDOWN_MS / 1000),
    });
  } catch (err) {
    console.error('Image generation error:', err);
    if (err instanceof DOMException && err.name === 'AbortError') {
      res.status(504).json({
        error: 'Генерация заняла слишком много времени. Попробуйте еще раз.',
      });
      return;
    }
    res.status(502).json({
      error: 'Ошибка при генерации изображения. Проверьте соединение и попробуйте снова.',
    });
  } finally {
    clearTimeout(timeout);
  }
});

const YANDEX_OREL_URL = 'https://yandex.ru/pogoda/ru/orel';
const WEATHER_CACHE_TTL_MS = 5 * 60_000;
const WEATHER_MIN_REFRESH_MS = 15_000;

interface YandexWeatherPayload {
  location: {
    name: string;
    region: string;
  };
  source: string;
  sourceUrl: string;
  current: {
    temperature: number;
    feelsLike: number;
    humidity: number;
    pressure: number;
    windSpeed: number;
    windGust: number;
    windDirection: string;
    visibilityKm: number | null;
    uvIndex: number | null;
    condition: string;
    conditionCode: string;
    isDay: boolean;
    sunrise: string;
    sunset: string;
  };
  hourly: Array<{
    time: string;
    dateTime: string;
    temperature: number;
    feelsLike: number | null;
    condition: string;
    iconCode: number;
  }>;
  daily: Array<{
    dayOfWeek: string;
    dateLabel: string;
    tempMax: number;
    tempMin: number;
    condition: string;
    iconCode: number;
  }>;
  updatedAt: number;
}

let cachedOrelWeather: YandexWeatherPayload | null = null;

function mapYandexCondition(code: string): string {
  const dict: Record<string, string> = {
    CLEAR: 'Ясно',
    PARTLY_CLOUDY: 'Малооблачно',
    CLOUDY: 'Облачно с прояснениями',
    OVERCAST: 'Пасмурно',
    LIGHT_RAIN: 'Небольшой дождь',
    RAIN: 'Дождь',
    HEAVY_RAIN: 'Сильный дождь',
    SHOWERS: 'Ливень',
    SLEET: 'Дождь со снегом',
    LIGHT_SNOW: 'Небольшой снег',
    SNOW: 'Снег',
    SNOW_SHOWERS: 'Снегопад',
    HAIL: 'Град',
    THUNDERSTORM: 'Гроза',
    THUNDERSTORM_WITH_RAIN: 'Дождь с грозой',
    THUNDERSTORM_WITH_HAIL: 'Гроза с градом',
  };
  return dict[code.toUpperCase()] ?? 'Облачно';
}

function mapYandexWindDirection(dir: string): string {
  const dict: Record<string, string> = {
    NORTH: 'С',
    NORTH_EAST: 'СВ',
    EAST: 'В',
    SOUTH_EAST: 'ЮВ',
    SOUTH: 'Ю',
    SOUTH_WEST: 'ЮЗ',
    WEST: 'З',
    NORTH_WEST: 'СЗ',
    CALM: 'Штиль',
  };
  return dict[dir.toUpperCase()] ?? '';
}

function parseTempNumber(raw: string): number {
  const normalized = raw.replace(/−/g, '-').replace(/[^\d+-]/g, '');
  const value = Number.parseInt(normalized, 10);
  return Number.isFinite(value) ? value : 0;
}

function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"');
}

function mapSpriteIconFallback(iconCode: number, fallbackCondition: string): string {
  const known: Record<number, string> = {
    25: 'Пасмурно',
    27: 'Ясно',
    29: 'Ясно',
    18: 'Осадки',
    19: 'Дождь',
    20: 'Снег',
    21: 'Дождь со снегом',
    22: 'Облачно с прояснениями',
    23: 'Малооблачно',
    24: 'Облачно',
  };
  return known[iconCode] ?? fallbackCondition;
}

function parseYandexOrelHtml(html: string): YandexWeatherPayload {
  if (/showcaptcha|smartcaptcha/i.test(html)) {
    throw new Error('YANDEX_CAPTCHA');
  }

  const unescaped = html.replace(/\\"/g, '"');
  const factMatch = unescaped.match(/"fact":(\{[^{}]*"temperatureInCelsius":[^{}]*\})/);
  if (!factMatch) {
    throw new Error('YANDEX_PARSE_FAILED');
  }

  const fact = JSON.parse(factMatch[1]) as {
    temperature?: number;
    temperatureInCelsius?: number;
    feelsLike?: number;
    feelsLikeInCelsius?: number;
    windSpeed?: number;
    windSpeedInMetersPerSecond?: number;
    windGust?: number;
    pressure?: number;
    humidity?: number;
    visibility?: number;
    uvIndex?: number;
    condition?: string;
    daytime?: string;
    windDirection?: string;
  };

  const sunMatch = html.match(/Восход\s+(\d{2}:\d{2}),\s*Закат\s+(\d{2}:\d{2})/);
  const pressureFallback = html.match(/Давление\s+(\d+)\s*мм/i);

  const conditionCode = typeof fact.condition === 'string' ? fact.condition : 'OVERCAST';
  const currentCondition = mapYandexCondition(conditionCode);

  const iconLabelMap = new Map<number, string>();
  const hourly: YandexWeatherPayload['hourly'] = [];
  const hourlyRegex =
    /<li class="AppHourlyItem_container__[^"]*">[\s\S]*?<time[^>]*dateTime="([^"]+)"[^>]*>([^<]+)<\/time>[\s\S]*?--icon:(\d+)[\s\S]*?<p class="AppHourlyItem_main__[^"]*">([^<]+)<\/p>[\s\S]*?A11Y_visuallyHidden[^>]*>([^<]+)<\/p>/g;

  let hMatch: RegExpExecArray | null;
  while ((hMatch = hourlyRegex.exec(html)) !== null && hourly.length < 24) {
    const dateTime = hMatch[1];
    const timeRaw = decodeHtmlEntities(hMatch[2]).trim();
    const iconCode = Number.parseInt(hMatch[3], 10) || 25;
    const temp = parseTempNumber(hMatch[4]);
    const accessible = decodeHtmlEntities(hMatch[5]);

    const condMatch = accessible.match(/°,\s*([^,.]+)(?:,|\.)/);
    const feelsMatch = accessible.match(/Ощущается как\s*([−+\-\d]+)°/);

    const condText = condMatch
      ? condMatch[1].trim().charAt(0).toUpperCase() + condMatch[1].trim().slice(1)
      : currentCondition;

    if (!iconLabelMap.has(iconCode) && condText) {
      iconLabelMap.set(iconCode, condText);
    }

    const shortTime = timeRaw.includes(',')
      ? timeRaw.split(',')[1].trim()
      : timeRaw;

    hourly.push({
      time: shortTime,
      dateTime,
      temperature: temp,
      feelsLike: feelsMatch ? parseTempNumber(feelsMatch[1]) : null,
      condition: condText,
      iconCode,
    });
  }

  const daily: YandexWeatherPayload['daily'] = [];
  const daysIdx = html.indexOf('AppShortForecastDay_container__');
  if (daysIdx >= 0) {
    const daysSlice = html.slice(daysIdx, daysIdx + 12_000);
    const dayRegex =
      /AppShortForecastDay_title__[^>]*>([^<]+)<\/span><span class="AppShortForecastDay_subtitle__[^>]*>([^<]+)<\/span>[\s\S]*?--icon:(\d+)[\s\S]*?AppShortForecastDay_temperature__[^>]*>([^<]+)<\/span>[\s\S]*?AppShortForecastDay_temperature__[^>]*>([^<]+)<\/span>/g;
    let dMatch: RegExpExecArray | null;
    while ((dMatch = dayRegex.exec(daysSlice)) !== null && daily.length < 10) {
      const dayOfWeek = decodeHtmlEntities(dMatch[1]).trim();
      const dateLabel = decodeHtmlEntities(dMatch[2]).trim();
      const iconCode = Number.parseInt(dMatch[3], 10) || 25;
      const tempMax = parseTempNumber(dMatch[4]);
      const tempMin = parseTempNumber(dMatch[5]);
      const condText =
        iconLabelMap.get(iconCode) ??
        mapSpriteIconFallback(iconCode, currentCondition);

      daily.push({
        dayOfWeek,
        dateLabel,
        tempMax,
        tempMin,
        condition: condText,
        iconCode,
      });
    }
  }

  return {
    location: {
      name: 'Орёл',
      region: 'Орловская область, Россия',
    },
    source: 'Яндекс Погода',
    sourceUrl: YANDEX_OREL_URL,
    current: {
      temperature: Math.round(fact.temperatureInCelsius ?? fact.temperature ?? 0),
      feelsLike: Math.round(fact.feelsLikeInCelsius ?? fact.feelsLike ?? 0),
      humidity: Math.round(fact.humidity ?? 0),
      pressure: Math.round(
        fact.pressure ?? (pressureFallback ? Number(pressureFallback[1]) : 0),
      ),
      windSpeed:
        Math.round((fact.windSpeedInMetersPerSecond ?? fact.windSpeed ?? 0) * 10) / 10,
      windGust: Math.round((fact.windGust ?? 0) * 10) / 10,
      windDirection: mapYandexWindDirection(fact.windDirection ?? ''),
      visibilityKm:
        typeof fact.visibility === 'number'
          ? Math.round((fact.visibility / 1000) * 10) / 10
          : null,
      uvIndex: typeof fact.uvIndex === 'number' ? fact.uvIndex : null,
      condition: currentCondition,
      conditionCode,
      isDay: (fact.daytime ?? 'DAY').toUpperCase() === 'DAY',
      sunrise: sunMatch ? sunMatch[1] : '',
      sunset: sunMatch ? sunMatch[2] : '',
    },
    hourly,
    daily,
    updatedAt: Date.now(),
  };
}

app.get('/api/weather', async (req, res) => {
  const forceRefresh = req.query.refresh === '1';
  const now = Date.now();

  if (cachedOrelWeather) {
    const age = now - cachedOrelWeather.updatedAt;
    if ((!forceRefresh && age < WEATHER_CACHE_TTL_MS) || age < WEATHER_MIN_REFRESH_MS) {
      res.json(cachedOrelWeather);
      return;
    }
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15_000);

  try {
    const response = await fetch(YANDEX_OREL_URL, {
      method: 'GET',
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        'Accept-Language': 'ru-RU,ru;q=0.9',
      },
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`HTTP_${response.status}`);
    }

    const html = await response.text();
    const parsed = parseYandexOrelHtml(html);
    cachedOrelWeather = parsed;
    res.json(parsed);
  } catch (err) {
    console.error('Yandex Weather error:', err);
    if (cachedOrelWeather) {
      res.json(cachedOrelWeather);
      return;
    }
    res.status(502).json({
      error: 'Не удалось получить актуальные данные с Яндекс Погоды для города Орёл. Попробуйте обновить чуть позже.',
    });
  } finally {
    clearTimeout(timeout);
  }
});

function parseWmoWeatherCode(code: number): string {
  if (code === 0) return 'Ясно';
  if (code === 1) return 'Преимущественно ясно';
  if (code === 2) return 'Переменная облачность';
  if (code === 3) return 'Пасмурно';
  if (code === 45 || code === 48) return 'Туман';
  if (code === 51 || code === 53 || code === 55) return 'Морось';
  if (code === 56 || code === 57) return 'Ледяная морось';
  if (code === 61) return 'Небольшой дождь';
  if (code === 63) return 'Дождь';
  if (code === 65) return 'Сильный дождь';
  if (code === 66 || code === 67) return 'Ледяной дождь';
  if (code === 71) return 'Небольшой снег';
  if (code === 73) return 'Снег';
  if (code === 75) return 'Сильный снег';
  if (code === 77) return 'Снежные зёрна';
  if (code === 80 || code === 81 || code === 82) return 'Ливень';
  if (code === 85 || code === 86) return 'Снегопад';
  if (code === 95) return 'Гроза';
  if (code === 96 || code === 99) return 'Гроза с градом';
  return 'Облачно';
}

interface RussiaRegionWeatherRow {
  id: string;
  name: string;
  capital: string;
  district: string;
  lat: number;
  lon: number;
  temperature: number;
  windSpeed: number;
  weatherCode: number;
  condition: string;
  isDay: boolean;
}

let cachedRussiaWeather: {
  regions: RussiaRegionWeatherRow[];
  updatedAt: number;
} | null = null;

async function fetchBatchOpenMeteo(
  batch: typeof RUSSIA_REGIONS,
): Promise<RussiaRegionWeatherRow[]> {
  const url = new URL('https://api.open-meteo.com/v1/forecast');
  url.searchParams.set('latitude', batch.map((r) => r.lat).join(','));
  url.searchParams.set('longitude', batch.map((r) => r.lon).join(','));
  url.searchParams.set('current', 'temperature_2m,weather_code,wind_speed_10m,is_day');
  url.searchParams.set('wind_speed_unit', 'ms');
  url.searchParams.set('timezone', 'auto');

  const response = await fetch(url.toString());
  if (!response.ok) {
    throw new Error(`OPEN_METEO_${response.status}`);
  }

  const raw = (await response.json()) as
    | Array<{
        current: {
          temperature_2m: number;
          weather_code: number;
          wind_speed_10m: number;
          is_day: number;
        };
      }>
    | {
        current: {
          temperature_2m: number;
          weather_code: number;
          wind_speed_10m: number;
          is_day: number;
        };
      };

  const list = Array.isArray(raw) ? raw : [raw];
  return batch.map((region, idx) => {
    const cur = list[idx]?.current;
    const code = cur?.weather_code ?? 3;
    return {
      id: region.id,
      name: region.name,
      capital: region.capital,
      district: region.district,
      lat: region.lat,
      lon: region.lon,
      temperature: Math.round(cur?.temperature_2m ?? 0),
      windSpeed: Math.round((cur?.wind_speed_10m ?? 0) * 10) / 10,
      weatherCode: code,
      condition: parseWmoWeatherCode(code),
      isDay: cur?.is_day === 1,
    };
  });
}

app.get('/api/weather/russia', async (req, res) => {
  const forceRefresh = req.query.refresh === '1';
  const now = Date.now();

  if (cachedRussiaWeather) {
    const age = now - cachedRussiaWeather.updatedAt;
    if ((!forceRefresh && age < WEATHER_CACHE_TTL_MS) || age < WEATHER_MIN_REFRESH_MS) {
      res.json(cachedRussiaWeather);
      return;
    }
  }

  try {
    const chunkSize = 45;
    const chunks: Array<typeof RUSSIA_REGIONS> = [];
    for (let i = 0; i < RUSSIA_REGIONS.length; i += chunkSize) {
      chunks.push(RUSSIA_REGIONS.slice(i, i + chunkSize));
    }

    const results = await Promise.all(chunks.map((c) => fetchBatchOpenMeteo(c)));
    const payload = {
      regions: results.flat(),
      updatedAt: Date.now(),
    };
    cachedRussiaWeather = payload;
    res.json(payload);
  } catch (err) {
    console.error('Russia weather error:', err);
    if (cachedRussiaWeather) {
      res.json(cachedRussiaWeather);
      return;
    }
    res.status(502).json({
      error: 'Не удалось загрузить погоду по регионам России. Попробуйте позже.',
    });
  }
});

app.get('/api/weather/region', async (req, res) => {
  const regionId = typeof req.query.id === 'string' ? req.query.id.trim() : '';
  const region = RUSSIA_REGIONS.find((r) => r.id === regionId);
  if (!region) {
    res.status(404).json({error: 'Регион не найден.'});
    return;
  }

  try {
    const url = new URL('https://api.open-meteo.com/v1/forecast');
    url.searchParams.set('latitude', String(region.lat));
    url.searchParams.set('longitude', String(region.lon));
    url.searchParams.set(
      'current',
      'temperature_2m,relative_humidity_2m,apparent_temperature,is_day,weather_code,wind_speed_10m,pressure_msl',
    );
    url.searchParams.set(
      'hourly',
      'temperature_2m,weather_code,precipitation_probability,is_day',
    );
    url.searchParams.set(
      'daily',
      'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset',
    );
    url.searchParams.set('wind_speed_unit', 'ms');
    url.searchParams.set('timezone', 'auto');
    url.searchParams.set('forecast_days', '7');

    const weatherRes = await fetch(url.toString());
    if (!weatherRes.ok) {
      throw new Error(`OPEN_METEO_${weatherRes.status}`);
    }

    const data = (await weatherRes.json()) as {
      current: {
        time: string;
        temperature_2m: number;
        relative_humidity_2m: number;
        apparent_temperature: number;
        is_day: number;
        weather_code: number;
        wind_speed_10m: number;
        pressure_msl: number;
      };
      hourly: {
        time: string[];
        temperature_2m: number[];
        weather_code: number[];
        precipitation_probability: number[];
        is_day: number[];
      };
      daily: {
        time: string[];
        weather_code: number[];
        temperature_2m_max: number[];
        temperature_2m_min: number[];
        precipitation_probability_max: number[];
        sunrise: string[];
        sunset: string[];
      };
    };

    const currentHourPrefix = data.current.time.slice(0, 13);
    let startHourIdx = data.hourly.time.findIndex((t) => t.startsWith(currentHourPrefix));
    if (startHourIdx < 0) startHourIdx = 0;

    const hourly = data.hourly.time
      .slice(startHourIdx, startHourIdx + 24)
      .map((time, idx) => {
        const realIdx = startHourIdx + idx;
        const code = data.hourly.weather_code[realIdx] ?? 0;
        return {
          time,
          temperature: Math.round(data.hourly.temperature_2m[realIdx] ?? 0),
          weatherCode: code,
          condition: parseWmoWeatherCode(code),
          precipitationProbability: data.hourly.precipitation_probability[realIdx] ?? 0,
          isDay: data.hourly.is_day[realIdx] === 1,
        };
      });

    const daily = data.daily.time.map((date, idx) => {
      const code = data.daily.weather_code[idx] ?? 0;
      return {
        date,
        weatherCode: code,
        condition: parseWmoWeatherCode(code),
        tempMax: Math.round(data.daily.temperature_2m_max[idx] ?? 0),
        tempMin: Math.round(data.daily.temperature_2m_min[idx] ?? 0),
        precipitationProbability: data.daily.precipitation_probability_max[idx] ?? 0,
        sunrise: data.daily.sunrise[idx] ?? '',
        sunset: data.daily.sunset[idx] ?? '',
      };
    });

    res.json({
      region,
      current: {
        temperature: Math.round(data.current.temperature_2m),
        feelsLike: Math.round(data.current.apparent_temperature),
        humidity: Math.round(data.current.relative_humidity_2m),
        pressure: Math.round((data.current.pressure_msl ?? 1013) * 0.750062),
        windSpeed: Math.round(data.current.wind_speed_10m * 10) / 10,
        weatherCode: data.current.weather_code,
        condition: parseWmoWeatherCode(data.current.weather_code),
        isDay: data.current.is_day === 1,
        sunrise: data.daily.sunrise[0]?.slice(11, 16) ?? '',
        sunset: data.daily.sunset[0]?.slice(11, 16) ?? '',
      },
      hourly,
      daily,
      updatedAt: Date.now(),
    });
  } catch (err) {
    console.error('Region weather error:', err);
    res.status(502).json({
      error: `Не удалось загрузить прогноз для региона «${region.name}».`,
    });
  }
});

async function startServer() {
  const isProduction = process.env.NODE_ENV === 'production';

  if (!isProduction) {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });
    app.get('/@vite/client', async (_req, res, next) => {
      try {
        const result = await vite.transformRequest('/@vite/client');
        if (!result?.code) {
          next();
          return;
        }
        const patched = result.code
          .replace(
            'transport.connect(createHMRHandler(handleMessage));',
            '/* WebSocket HMR disabled in middlewareMode */',
          )
          .replace(
            'else throw new SendBeforeConnectError("send was called before connect");',
            'else return;',
          )
          .replace(
            'else throw new SendBeforeConnectError("invoke was called before connect");',
            'else return;',
          );
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache');
        res.end(patched);
      } catch {
        next();
      }
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`weshi ai server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
