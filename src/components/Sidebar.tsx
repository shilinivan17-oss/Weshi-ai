import React from 'react';
import {MessageSquarePlus, Search, Trash2, X} from 'lucide-react';
import {
  Conversation,
  MODE_CONFIGS,
  formatRelativeDate,
} from '../types/chat';

interface SidebarProps {
  conversations: Conversation[];
  activeId: string | null;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onSelect: (id: string) => void;
  onDelete: (id: string) => void;
  onNewChat: () => void;
  open: boolean;
  onClose: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  conversations,
  activeId,
  searchQuery,
  onSearchChange,
  onSelect,
  onDelete,
  onNewChat,
  open,
  onClose,
}) => {
  const query = searchQuery.trim().toLowerCase();
  const filtered = query
    ? conversations.filter(
        (c) =>
          c.title.toLowerCase().includes(query) ||
          c.messages.some((m) => m.content.toLowerCase().includes(query)),
      )
    : conversations;

  const sidebarBody = (
    <div className="flex h-full flex-col bg-[#F1F3F6] border-r border-[#E5E7EB]">
      <div className="flex items-center justify-between px-4 pt-4 pb-3 lg:hidden">
        <span className="font-display text-base font-semibold tracking-tight text-[#111827]">
          История диалогов
        </span>
        <button
          type="button"
          onClick={onClose}
          className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-[#4B5563] hover:bg-[#E5E7EB]/70 hover:text-[#111827] transition-colors cursor-pointer"
          aria-label="Закрыть панель истории"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="px-3 pt-4 pb-2 lg:pt-4">
        <button
          type="button"
          onClick={() => {
            onNewChat();
            onClose();
          }}
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#D1D5DB] bg-white px-3.5 py-2.5 text-[13.5px] font-medium text-[#111827] hover:bg-[#F9FAFB] hover:border-[#9CA3AF] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8]/40 cursor-pointer whitespace-nowrap"
        >
          <MessageSquarePlus className="h-4 w-4 text-[#4B5563]" />
          <span>Новый диалог</span>
        </button>
      </div>

      {conversations.length > 0 && (
        <div className="px-3 py-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#6B7280]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Поиск по диалогам"
              aria-label="Поиск по диалогам"
              className="w-full rounded-lg border border-transparent bg-[#E5E7EB]/60 py-2 pl-8 pr-3 text-[13px] text-[#111827] placeholder:text-[#6B7280] focus:border-[#D1D5DB] focus:bg-white focus:outline-none transition-colors"
            />
          </div>
        </div>
      )}

      <div className="weshi-scroll flex-1 overflow-y-auto px-2 py-2">
        {filtered.length === 0 ? (
          <div className="px-3 py-6 text-[13px] leading-relaxed text-[#6B7280]">
            {query
              ? 'Ничего не найдено по запросу.'
              : 'Здесь будут сохраняться ваши диалоги с weshi ai.'}
          </div>
        ) : (
          <ul className="space-y-0.5">
            {filtered.map((conv) => {
              const isActive = conv.id === activeId;
              const modeLabel = MODE_CONFIGS[conv.mode].label;
              return (
                <li key={conv.id} className="group relative">
                  <button
                    type="button"
                    onClick={() => {
                      onSelect(conv.id);
                      onClose();
                    }}
                    className={`w-full rounded-lg px-3 py-2.5 pr-9 text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8]/40 ${
                      isActive
                        ? 'bg-white text-[#111827] shadow-[0_1px_2px_rgba(17,24,39,0.06)]'
                        : 'text-[#374151] hover:bg-[#E5E7EB]/60 hover:text-[#111827]'
                    }`}
                  >
                    <div className="truncate text-[13.5px] font-medium leading-snug">
                      {conv.title}
                    </div>
                    <div className="mt-1 flex items-center gap-1.5 text-[11.5px] text-[#6B7280] tabular-nums">
                      <span>{modeLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatRelativeDate(conv.updatedAt)}</span>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDelete(conv.id);
                    }}
                    title="Удалить диалог"
                    aria-label={`Удалить диалог ${conv.title}`}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 inline-flex h-7 w-7 items-center justify-center rounded-md text-[#6B7280] opacity-100 lg:opacity-0 lg:group-hover:opacity-100 focus:opacity-100 hover:bg-[#FEE2E2] hover:text-[#B91C1C] transition-all cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="border-t border-[#E5E7EB] px-4 py-3 text-[12px] text-[#6B7280]">
        История хранится локально в браузере
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block w-[264px] shrink-0 h-full">
        {sidebarBody}
      </aside>

      {open && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#111827]/30 transition-opacity"
            onClick={onClose}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-[280px] max-w-[85vw] h-full shadow-xl">
            {sidebarBody}
          </aside>
        </div>
      )}
    </>
  );
};
