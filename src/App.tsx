import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  ArrowUp,
  Check,
  ChevronDown,
  CloudSun,
  Copy,
  Film,
  History,
  Image as ImageIcon,
  Map as MapIcon,
  Menu,
  MessageSquarePlus,
  RotateCcw,
  Square,
  X,
} from 'lucide-react';
import {
  AssistantMode,
  ChatMessage,
  Conversation,
  MODE_CONFIGS,
  createConversationTitle,
  formatShortTime,
} from './types/chat';
import {Sidebar} from './components/Sidebar';
import {EmptyState} from './components/EmptyState';
import {MarkdownText} from './components/MarkdownText';
import {ImageGenerator} from './components/ImageGenerator';
import {VideoGenerator} from './components/VideoGenerator';
import {WeatherView} from './components/WeatherView';
import {RussiaWeatherView} from './components/RussiaWeatherView';
import {PWAInstallButton} from './components/PWAInstallButton';
import {OfflineIndicator} from './components/OfflineIndicator';

const STORAGE_KEY = 'weshi_ai_conversations_v1';
const CHAT_COOLDOWN_STORAGE_KEY = 'weshi_ai_chat_cooldown_until_v1';
const CHAT_COOLDOWN_SECONDS = 20;

function readInitialChatCooldownSeconds(): number {
  try {
    const raw = localStorage.getItem(CHAT_COOLDOWN_STORAGE_KEY);
    const until = raw ? Number(raw) : 0;
    if (!Number.isFinite(until)) return 0;
    const diff = Math.ceil((until - Date.now()) / 1000);
    return diff > 0 ? diff : 0;
  } catch {
    return 0;
  }
}

function saveChatCooldownUntil(seconds: number) {
  try {
    if (seconds > 0) {
      localStorage.setItem(
        CHAT_COOLDOWN_STORAGE_KEY,
        String(Date.now() + seconds * 1000),
      );
    } else {
      localStorage.removeItem(CHAT_COOLDOWN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

function makeId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function loadConversations(): Conversation[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (c): c is Conversation =>
        typeof c === 'object' &&
        c !== null &&
        typeof c.id === 'string' &&
        Array.isArray(c.messages),
    );
  } catch {
    return [];
  }
}

export default function App() {
  const [conversations, setConversations] = useState<Conversation[]>(() =>
    loadConversations(),
  );
  const [activeId, setActiveId] = useState<string | null>(null);
  const [view, setView] = useState<
    'chat' | 'images' | 'videos' | 'weather' | 'russia-weather'
  >('chat');
  const [draftMode] = useState<AssistantMode>('general');
  const [input, setInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [headerMenuOpen, setHeaderMenuOpen] = useState(false);
  const [updatesOpen, setUpdatesOpen] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [chatCooldownSeconds, setChatCooldownSeconds] = useState<number>(() =>
    readInitialChatCooldownSeconds(),
  );

  const abortRef = useRef<AbortController | null>(null);
  const headerMenuRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const stickToBottomRef = useRef(true);

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeId) ?? null,
    [conversations, activeId],
  );

  const currentMode: AssistantMode = activeConversation?.mode ?? draftMode;
  const currentModeConfig = MODE_CONFIGS[currentMode];

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(conversations));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }, [conversations]);

  useEffect(() => {
    if (chatCooldownSeconds <= 0) {
      saveChatCooldownUntil(0);
      return;
    }
    const timer = window.setTimeout(() => {
      setChatCooldownSeconds((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [chatCooldownSeconds]);

  useEffect(() => {
    if (!updatesOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setUpdatesOpen(false);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [updatesOpen]);

  useEffect(() => {
    if (!headerMenuOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setHeaderMenuOpen(false);
      }
    };
    const handleOutside = (e: MouseEvent) => {
      if (
        headerMenuRef.current &&
        !headerMenuRef.current.contains(e.target as Node)
      ) {
        setHeaderMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKey);
    document.addEventListener('mousedown', handleOutside);
    return () => {
      window.removeEventListener('keydown', handleKey);
      document.removeEventListener('mousedown', handleOutside);
    };
  }, [headerMenuOpen]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  }, [input]);

  useEffect(() => {
    if (stickToBottomRef.current) {
      messagesEndRef.current?.scrollIntoView({behavior: isStreaming ? 'auto' : 'smooth'});
    }
  }, [activeConversation?.messages, isStreaming]);

  const handleScroll = useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    stickToBottomRef.current = distanceFromBottom < 96;
  }, []);

  const stopStreaming = useCallback(() => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    setIsStreaming(false);
  }, []);

  const handleNewChat = useCallback(() => {
    stopStreaming();
    setView('chat');
    setActiveId(null);
    setInput('');
    textareaRef.current?.focus();
  }, [stopStreaming]);

  const handleDeleteConversation = useCallback(
    (id: string) => {
      if (id === activeId) {
        stopStreaming();
        setActiveId(null);
      }
      setConversations((prev) => prev.filter((c) => c.id !== id));
    },
    [activeId, stopStreaming],
  );

  const streamAssistantReply = useCallback(
    async (
      convId: string,
      mode: AssistantMode,
      historyForApi: Array<{role: 'user' | 'assistant'; content: string}>,
      previousInteractionId: string | undefined,
      assistantMsgId: string,
    ) => {
      const controller = new AbortController();
      abortRef.current = controller;
      setIsStreaming(true);
      stickToBottomRef.current = true;

      let accumulated = '';
      let receivedError = '';
      let syncedRateLimit = false;

      try {
        const response = await fetch('/api/chat', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({
            mode,
            messages: historyForApi,
            previousInteractionId,
          }),
          signal: controller.signal,
        });

        if (!response.ok) {
          let errText = 'Не удалось получить ответ от weshi ai.';
          try {
            const data = await response.json();
            if (typeof data?.error === 'string') {
              errText = data.error;
            }
            if (
              response.status === 429 &&
              typeof data?.retryAfterSeconds === 'number' &&
              data.retryAfterSeconds > 0
            ) {
              const secs = Math.ceil(data.retryAfterSeconds);
              syncedRateLimit = true;
              setChatCooldownSeconds(secs);
              saveChatCooldownUntil(secs);
            }
          } catch {
            // Keep default message
          }
          throw new Error(errText);
        }

        setChatCooldownSeconds(CHAT_COOLDOWN_SECONDS);
        saveChatCooldownUntil(CHAT_COOLDOWN_SECONDS);

        if (!response.body) {
          throw new Error('Поток ответа недоступен. Попробуйте еще раз.');
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (true) {
          const {done, value} = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, {stream: true});

          const events = buffer.split('\n\n');
          buffer = events.pop() ?? '';

          for (const rawEvent of events) {
            const lines = rawEvent.split('\n');
            for (const line of lines) {
              if (!line.startsWith('data:')) continue;
              const jsonStr = line.slice(5).trim();
              if (!jsonStr) continue;

              let payload: {
                type?: string;
                text?: string;
                interactionId?: string;
                message?: string;
              };
              try {
                payload = JSON.parse(jsonStr);
              } catch {
                continue;
              }

              if (payload.type === 'meta' && payload.interactionId) {
                const nextId = payload.interactionId;
                setConversations((prev) =>
                  prev.map((c) =>
                    c.id === convId ? {...c, interactionId: nextId} : c,
                  ),
                );
              } else if (payload.type === 'delta' && payload.text) {
                accumulated += payload.text;
                const currentText = accumulated;
                setConversations((prev) =>
                  prev.map((c) =>
                    c.id === convId
                      ? {
                          ...c,
                          updatedAt: Date.now(),
                          messages: c.messages.map((m) =>
                            m.id === assistantMsgId
                              ? {...m, content: currentText, error: false}
                              : m,
                          ),
                        }
                      : c,
                  ),
                );
              } else if (payload.type === 'error') {
                receivedError =
                  payload.message || 'Произошла ошибка при получении ответа.';
              }
            }
          }
        }

        if (receivedError) {
          throw new Error(receivedError);
        }

        if (!accumulated.trim()) {
          throw new Error('Ответ получился пустым. Попробуйте переформулировать вопрос.');
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          if (!accumulated.trim()) {
            setConversations((prev) =>
              prev.map((c) =>
                c.id === convId
                  ? {
                      ...c,
                      messages: c.messages.filter((m) => m.id !== assistantMsgId),
                    }
                  : c,
              ),
            );
          }
        } else {
          if (!accumulated.trim() && !syncedRateLimit) {
            setChatCooldownSeconds(0);
            saveChatCooldownUntil(0);
          }
          const message =
            err instanceof Error
              ? err.message
              : 'Произошла ошибка соединения. Попробуйте еще раз.';
          setConversations((prev) =>
            prev.map((c) =>
              c.id === convId
                ? {
                    ...c,
                    messages: c.messages.map((m) =>
                      m.id === assistantMsgId
                        ? {
                            ...m,
                            content: accumulated.trim()
                              ? `${accumulated}\n\n${message}`
                              : message,
                            error: true,
                          }
                        : m,
                    ),
                  }
                : c,
            ),
          );
        }
      } finally {
        if (abortRef.current === controller) {
          abortRef.current = null;
        }
        setIsStreaming(false);
      }
    },
    [],
  );

  const sendMessage = useCallback(
    async (rawText: string) => {
      const text = rawText.trim();
      if (!text || isStreaming || chatCooldownSeconds > 0) return;

      const now = Date.now();
      const userMsg: ChatMessage = {
        id: makeId(),
        role: 'user',
        content: text,
        createdAt: now,
      };
      const assistantMsg: ChatMessage = {
        id: makeId(),
        role: 'assistant',
        content: '',
        createdAt: now,
      };

      let targetConvId: string;
      let targetMode: AssistantMode;
      let prevInteractionId: string | undefined;
      let historyForApi: Array<{role: 'user' | 'assistant'; content: string}>;

      if (activeConversation) {
        targetConvId = activeConversation.id;
        targetMode = activeConversation.mode;
        prevInteractionId = activeConversation.interactionId;
        historyForApi = [
          ...activeConversation.messages
            .filter((m) => !m.error && m.content.trim().length > 0)
            .map((m) => ({role: m.role, content: m.content})),
          {role: 'user', content: text},
        ];

        setConversations((prev) =>
          prev.map((c) =>
            c.id === targetConvId
              ? {
                  ...c,
                  updatedAt: now,
                  messages: [...c.messages, userMsg, assistantMsg],
                }
              : c,
          ),
        );
      } else {
        targetConvId = makeId();
        targetMode = draftMode;
        prevInteractionId = undefined;
        historyForApi = [{role: 'user', content: text}];

        const newConv: Conversation = {
          id: targetConvId,
          title: createConversationTitle(text),
          mode: targetMode,
          messages: [userMsg, assistantMsg],
          createdAt: now,
          updatedAt: now,
        };
        setConversations((prev) => [newConv, ...prev]);
        setActiveId(targetConvId);
      }

      setInput('');
      if (textareaRef.current) {
        textareaRef.current.style.height = 'auto';
      }

      await streamAssistantReply(
        targetConvId,
        targetMode,
        historyForApi,
        prevInteractionId,
        assistantMsg.id,
      );
    },
    [activeConversation, chatCooldownSeconds, draftMode, isStreaming, streamAssistantReply],
  );

  const handleRegenerateLast = useCallback(async () => {
    if (!activeConversation || isStreaming || chatCooldownSeconds > 0) return;
    const msgs = activeConversation.messages;
    let lastUserIdx = -1;
    for (let i = msgs.length - 1; i >= 0; i -= 1) {
      if (msgs[i].role === 'user') {
        lastUserIdx = i;
        break;
      }
    }
    if (lastUserIdx === -1) return;

    const keptMessages = msgs.slice(0, lastUserIdx + 1);
    const assistantMsg: ChatMessage = {
      id: makeId(),
      role: 'assistant',
      content: '',
      createdAt: Date.now(),
    };

    const historyForApi = keptMessages
      .filter((m) => !m.error && m.content.trim().length > 0)
      .map((m) => ({role: m.role, content: m.content}));

    setConversations((prev) =>
      prev.map((c) =>
        c.id === activeConversation.id
          ? {
              ...c,
              interactionId: undefined,
              updatedAt: Date.now(),
              messages: [...keptMessages, assistantMsg],
            }
          : c,
      ),
    );

    await streamAssistantReply(
      activeConversation.id,
      activeConversation.mode,
      historyForApi,
      undefined,
      assistantMsg.id,
    );
  }, [activeConversation, chatCooldownSeconds, isStreaming, streamAssistantReply]);

  const handleCopy = useCallback(async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === id ? null : prev));
      }, 1800);
    } catch {
      // Clipboard API unavailable
    }
  }, []);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage(input);
    }
  };

  const messages = activeConversation?.messages ?? [];
  const lastMessage = messages[messages.length - 1];

  return (
    <div className="flex h-dvh w-full flex-col overflow-hidden bg-[#F6F7F9] text-[#111827]">
      {/* Top Bar: 3 clean zones with weshi ai wordmark */}
      <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-[#E5E7EB] bg-white px-4 sm:px-6 lg:gap-8">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            aria-label="Открыть историю диалогов"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-[#4B5563] hover:bg-[#F3F4F6] hover:text-[#111827] lg:hidden cursor-pointer"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="flex flex-col items-start justify-center leading-tight min-w-0">
            <button
              type="button"
              onClick={handleNewChat}
              className="font-display text-[18px] sm:text-[19px] font-bold leading-tight tracking-[-0.03em] text-[#111827] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8]/40 rounded"
            >
              weshi ai 1.0.0
            </button>
            <span className="mt-0.5 text-[11px] sm:text-[11.5px] font-normal leading-none text-[#6B7280] whitespace-nowrap truncate">
              developers :shilin ivan
            </span>
          </div>
        </div>

        <div ref={headerMenuRef} className="relative shrink-0">
          <button
            type="button"
            onClick={() => setHeaderMenuOpen((prev) => !prev)}
            aria-haspopup="menu"
            aria-expanded={headerMenuOpen}
            aria-label="Разделы и действия"
            className="inline-flex items-center gap-2 rounded-lg bg-[#1D4ED8] px-3.5 py-2 text-[13px] font-medium text-white shadow-[0_1px_2px_rgba(29,78,216,0.25)] transition-colors hover:bg-[#1E40AF] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8]/40 focus-visible:ring-offset-2 sm:px-4"
          >
            <span>Меню</span>
            <ChevronDown
              className={`h-4 w-4 shrink-0 transition-transform duration-150 ${
                headerMenuOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          {headerMenuOpen && (
            <div
              role="menu"
              aria-label="Разделы и действия"
              className="absolute right-0 top-full z-40 mt-2 w-60 rounded-xl border border-[#E5E7EB] bg-white p-1.5 shadow-[0_14px_32px_rgba(17,24,39,0.14)]"
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setHeaderMenuOpen(false);
                  handleNewChat();
                }}
                className="flex w-full items-center gap-2.5 rounded-lg bg-[#1D4ED8] px-3 py-2.5 text-left text-[13.5px] font-medium text-white transition-colors hover:bg-[#1E40AF] cursor-pointer"
              >
                <MessageSquarePlus className="h-4 w-4 shrink-0" />
                <span>Новый диалог</span>
              </button>

              <div className="my-1.5 border-t border-[#E5E7EB]" />

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setHeaderMenuOpen(false);
                  setView((prev) => (prev === 'weather' ? 'chat' : 'weather'));
                }}
                className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[13.5px] font-medium transition-colors cursor-pointer ${
                  view === 'weather'
                    ? 'bg-[#EFF6FF] text-[#1D4ED8]'
                    : 'text-[#111827] hover:bg-[#F3F4F6]'
                }`}
              >
                <CloudSun className="h-4 w-4 shrink-0" />
                <span>Погода</span>
              </button>

              <div className="relative my-0.5">
                <button
                  type="button"
                  role="menuitem"
                  disabled
                  aria-disabled="true"
                  aria-label="Погода Россия — добавится скоро"
                  title="Добавится скоро"
                  className="relative flex w-full items-center justify-between gap-2 overflow-hidden rounded-lg border border-[#F3F4F6] bg-[#F9FAFB] px-3 py-2 text-left text-[13.5px] font-medium text-[#9CA3AF] cursor-not-allowed"
                >
                  <span className="flex items-center gap-2.5 opacity-75">
                    <MapIcon className="h-4 w-4 shrink-0" />
                    <span>Погода Россия</span>
                  </span>
                  <span className="shrink-0 text-[10px] font-semibold leading-none text-[#DC2626]">
                    Скоро
                  </span>
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 100 100"
                    preserveAspectRatio="none"
                    className="pointer-events-none absolute inset-0 h-full w-full text-[#DC2626]/70"
                  >
                    <line
                      x1="4"
                      y1="8"
                      x2="96"
                      y2="92"
                      stroke="currentColor"
                      strokeWidth="1.75"
                      strokeLinecap="round"
                      vectorEffect="non-scaling-stroke"
                    />
                    <line
                      x1="96"
                      y1="8"
                      x2="4"
                      y2="92"
                      stroke="currentColor"
                      strokeWidth="1.75"
                      strokeLinecap="round"
                      vectorEffect="non-scaling-stroke"
                    />
                  </svg>
                </button>
              </div>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setHeaderMenuOpen(false);
                  setView((prev) => (prev === 'images' ? 'chat' : 'images'));
                }}
                className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[13.5px] font-medium transition-colors cursor-pointer ${
                  view === 'images'
                    ? 'bg-[#EFF6FF] text-[#1D4ED8]'
                    : 'text-[#111827] hover:bg-[#F3F4F6]'
                }`}
              >
                <ImageIcon className="h-4 w-4 shrink-0" />
                <span>Генерировать фото</span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setHeaderMenuOpen(false);
                  setView((prev) => (prev === 'videos' ? 'chat' : 'videos'));
                }}
                className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[13.5px] font-medium transition-colors cursor-pointer ${
                  view === 'videos'
                    ? 'bg-[#EFF6FF] text-[#1D4ED8]'
                    : 'text-[#111827] hover:bg-[#F3F4F6]'
                }`}
              >
                <Film className="h-4 w-4 shrink-0" />
                <span>Генерировать видео</span>
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Main Workspace */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        <Sidebar
          conversations={conversations}
          activeId={activeId}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onSelect={(id) => {
            stopStreaming();
            setView('chat');
            setActiveId(id);
            stickToBottomRef.current = true;
          }}
          onDelete={handleDeleteConversation}
          onNewChat={handleNewChat}
          open={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
        />

        <main className="flex min-w-0 flex-1 flex-col bg-[#F6F7F9]">
          {view === 'images' ? (
            <ImageGenerator onBackToChat={() => setView('chat')} />
          ) : view === 'videos' ? (
            <VideoGenerator onBackToChat={() => setView('chat')} />
          ) : view === 'weather' ? (
            <WeatherView onBackToChat={() => setView('chat')} />
          ) : view === 'russia-weather' ? (
            <RussiaWeatherView onBackToChat={() => setView('chat')} />
          ) : (
            <>
          {/* Conversation Scroll Viewport */}
          <div
            ref={scrollContainerRef}
            onScroll={handleScroll}
            className="weshi-scroll flex-1 overflow-y-auto"
          >
            {messages.length === 0 ? (
              <div className="flex min-h-full items-center">
                <EmptyState mode={currentMode} onSelectPrompt={sendMessage} />
              </div>
            ) : (
              <div className="mx-auto w-full max-w-[760px] px-4 py-6 sm:px-6 sm:py-8 space-y-6">
                {messages.map((msg, index) => {
                  const isUser = msg.role === 'user';
                  const isLast = index === messages.length - 1;
                  const isCurrentlyStreaming =
                    isStreaming && isLast && !isUser;

                  if (isUser) {
                    return (
                      <div key={msg.id} className="flex flex-col items-end">
                        <div className="max-w-[85%] rounded-2xl rounded-br-md bg-[#111827] px-4 py-3 text-[15px] leading-[1.58] text-white sm:max-w-[72%] whitespace-pre-wrap break-words">
                          {msg.content}
                        </div>
                        <span className="mt-1.5 pr-1 text-[11.5px] text-[#6B7280] tabular-nums">
                          {formatShortTime(msg.createdAt)}
                        </span>
                      </div>
                    );
                  }

                  return (
                    <div key={msg.id} className="flex flex-col items-start">
                      <div className="mb-1.5 flex items-center gap-2 text-[12px] text-[#6B7280]">
                        <span className="font-display font-semibold text-[#111827]">
                          weshi ai
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">
                          {formatShortTime(msg.createdAt)}
                        </span>
                      </div>

                      <div
                        className={`w-full rounded-xl border px-4 py-3.5 sm:px-5 sm:py-4 ${
                          msg.error
                            ? 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]'
                            : 'border-[#E5E7EB] bg-white text-[#1F2937]'
                        }`}
                      >
                        {isCurrentlyStreaming && !msg.content ? (
                          <div className="flex items-center gap-2 py-1 text-[14px] text-[#6B7280]">
                            <span>Думаю над ответом…</span>
                          </div>
                        ) : msg.error ? (
                          <p className="text-[14.5px] leading-relaxed whitespace-pre-wrap">
                            {msg.content}
                          </p>
                        ) : (
                          <MarkdownText content={msg.content} />
                        )}
                      </div>

                      {!isCurrentlyStreaming && msg.content && (
                        <div className="mt-1.5 flex items-center gap-3 pl-1">
                          {!msg.error && (
                            <button
                              type="button"
                              onClick={() => handleCopy(msg.id, msg.content)}
                              className="inline-flex items-center gap-1.5 rounded px-1.5 py-1 text-[12px] text-[#6B7280] hover:bg-[#E5E7EB]/60 hover:text-[#111827] transition-colors cursor-pointer"
                            >
                              {copiedId === msg.id ? (
                                <>
                                  <Check className="h-3.5 w-3.5 text-[#15803D]" />
                                  <span className="text-[#15803D]">Скопировано</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3.5 w-3.5" />
                                  <span>Копировать</span>
                                </>
                              )}
                            </button>
                          )}

                          {isLast && (
                            <button
                              type="button"
                              disabled={chatCooldownSeconds > 0}
                              onClick={handleRegenerateLast}
                              className="inline-flex items-center gap-1.5 rounded px-1.5 py-1 text-[12px] text-[#6B7280] hover:bg-[#E5E7EB]/60 hover:text-[#111827] disabled:opacity-50 disabled:hover:bg-transparent disabled:hover:text-[#6B7280] transition-colors cursor-pointer disabled:cursor-not-allowed"
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                              <span className="tabular-nums">
                                {chatCooldownSeconds > 0
                                  ? `Подождите ${chatCooldownSeconds} с`
                                  : msg.error
                                    ? 'Повторить'
                                    : 'Другой вариант'}
                              </span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
                <div ref={messagesEndRef} />
              </div>
            )}
          </div>

          {/* Text Composer */}
          <div className="shrink-0 border-t border-[#E5E7EB] bg-[#F6F7F9] px-4 pt-3 pb-3 sm:px-6 sm:pb-4">
            <div className="mx-auto w-full max-w-[760px]">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  sendMessage(input);
                }}
                className="flex items-end gap-2 rounded-xl border border-[#D1D5DB] bg-white p-2 pl-3.5 shadow-[0_1px_2px_rgba(17,24,39,0.04)] transition-colors focus-within:border-[#1D4ED8] focus-within:ring-2 focus-within:ring-[#1D4ED8]/15"
              >
                <textarea
                  ref={textareaRef}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  rows={1}
                  placeholder={currentModeConfig.placeholder}
                  aria-label="Сообщение для weshi ai"
                  className="weshi-scroll max-h-[180px] min-h-[38px] flex-1 resize-none bg-transparent py-2 text-[15px] leading-[1.45] text-[#111827] placeholder:text-[#6B7280] focus:outline-none"
                />

                {isStreaming ? (
                  <button
                    type="button"
                    onClick={stopStreaming}
                    aria-label="Остановить ответ"
                    title="Остановить"
                    className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#111827] text-white hover:bg-[#374151] transition-colors cursor-pointer"
                  >
                    <Square className="h-3.5 w-3.5 fill-current" />
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={!input.trim() || chatCooldownSeconds > 0}
                    aria-label={
                      chatCooldownSeconds > 0
                        ? `Подождите ${chatCooldownSeconds} сек.`
                        : 'Отправить сообщение'
                    }
                    title={
                      chatCooldownSeconds > 0
                        ? `Следующее сообщение через ${chatCooldownSeconds} сек.`
                        : 'Отправить'
                    }
                    className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#1D4ED8] text-white hover:bg-[#1E40AF] disabled:bg-[#E5E7EB] disabled:text-[#6B7280] transition-colors cursor-pointer disabled:cursor-not-allowed"
                  >
                    {chatCooldownSeconds > 0 ? (
                      <span className="text-[12px] font-semibold tabular-nums">
                        {chatCooldownSeconds}
                      </span>
                    ) : (
                      <ArrowUp className="h-4.5 w-4.5" />
                    )}
                  </button>
                )}
              </form>

              <div className="mt-2 flex items-center justify-between px-1 text-[11.5px] text-[#6B7280]">
                {chatCooldownSeconds > 0 ? (
                  <span className="tabular-nums text-[#4B5563]">
                    Следующее сообщение можно отправить через {chatCooldownSeconds} сек.
                  </span>
                ) : (
                  <span>Enter — отправить · Shift+Enter — новая строка · пауза 20 сек.</span>
                )}
                {lastMessage?.error ? (
                  <span className="text-[#B91C1C]">Ошибка запроса</span>
                ) : (
                  <span className="hidden sm:inline">{currentModeConfig.label}</span>
                )}
              </div>
            </div>
          </div>
            </>
          )}
        </main>
      </div>

      {/* Bottom-right Install & Updates Controls */}
      <div
        className={`fixed right-3 z-30 flex items-center gap-2 sm:right-4 ${
          view === 'chat' ? 'bottom-[104px] sm:bottom-[92px] lg:bottom-4' : 'bottom-4'
        }`}
      >
        <PWAInstallButton variant="floating" />
        <button
          type="button"
          onClick={() => setUpdatesOpen(true)}
          aria-haspopup="dialog"
          aria-expanded={updatesOpen}
          aria-label="Обновления"
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#D1D5DB] bg-white px-3 py-1.5 text-[12.5px] font-medium text-[#374151] shadow-[0_2px_8px_rgba(17,24,39,0.08)] transition-colors hover:border-[#9CA3AF] hover:bg-[#F9FAFB] hover:text-[#111827] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8]/40 focus-visible:ring-offset-2"
        >
          <History className="h-3.5 w-3.5 text-[#4B5563]" />
          <span>Обновления</span>
        </button>
      </div>

      <OfflineIndicator />

      {/* Updates Modal */}
      {updatesOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="updates-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <div
            className="fixed inset-0 bg-[#111827]/35 transition-opacity"
            onClick={() => setUpdatesOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 w-full max-w-[420px] rounded-xl border border-[#E5E7EB] bg-white p-5 shadow-[0_18px_40px_rgba(17,24,39,0.16)] sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2
                  id="updates-modal-title"
                  className="font-display text-[19px] font-semibold tracking-[-0.02em] text-[#111827]"
                >
                  Обновления
                </h2>
                <p className="mt-0.5 text-[12.5px] text-[#6B7280]">
                  История версий
                </p>
              </div>
              <button
                type="button"
                onClick={() => setUpdatesOpen(false)}
                aria-label="Закрыть окно обновлений"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#6B7280] hover:bg-[#F3F4F6] hover:text-[#111827] transition-colors cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 rounded-lg border border-[#E5E7EB] bg-[#F6F7F9] px-4 py-3.5">
              <p className="font-display text-[15px] font-semibold text-[#111827] tabular-nums">
                1.0.0 начальная версия weshi ai
              </p>
            </div>

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setUpdatesOpen(false)}
                className="rounded-lg bg-[#1D4ED8] px-4 py-2 text-[13px] font-medium text-white hover:bg-[#1E40AF] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8]/40 focus-visible:ring-offset-2"
              >
                Закрыть
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
