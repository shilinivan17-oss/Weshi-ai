import React from 'react';
import {ArrowUpRight} from 'lucide-react';
import {AssistantMode, MODE_CONFIGS} from '../types/chat';

interface EmptyStateProps {
  mode: AssistantMode;
  onSelectPrompt: (prompt: string) => void;
}

export const EmptyState: React.FC<EmptyStateProps> = ({mode, onSelectPrompt}) => {
  const config = MODE_CONFIGS[mode];

  return (
    <div className="mx-auto flex w-full max-w-[740px] flex-col justify-center px-4 py-10 sm:px-6 md:py-16">
      <div className="max-w-[560px]">
        <p className="text-[13px] font-medium text-[#1D4ED8]">
          {config.label === 'Все темы' ? 'Личный помощник' : `Режим · ${config.label}`}
        </p>
        <h1 className="mt-2 font-display text-[clamp(1.75rem,3.4vw,2.5rem)] font-semibold leading-[1.16] tracking-[-0.025em] text-[#111827] text-balance">
          {config.headline}
        </h1>
        <p className="mt-3 text-[15.5px] leading-[1.6] text-[#4B5563]">
          {config.subtitle}
        </p>
      </div>

      <div className="mt-9 grid grid-cols-1 gap-3 sm:grid-cols-2">
        {config.prompts.map((item) => (
          <button
            key={item.title}
            type="button"
            onClick={() => onSelectPrompt(item.prompt)}
            className="group flex h-full flex-col justify-between rounded-xl border border-[#E5E7EB] bg-white p-4 text-left transition-all duration-150 hover:border-[#9CA3AF] hover:bg-[#FCFDFE] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8]/40 cursor-pointer"
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] text-[#6B7280]">{item.category}</span>
                <ArrowUpRight className="h-3.5 w-3.5 text-[#9CA3AF] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#1D4ED8]" />
              </div>
              <div className="mt-2 font-display text-[15px] font-semibold leading-snug text-[#111827]">
                {item.title}
              </div>
              <p className="mt-1.5 text-[13.5px] leading-[1.5] text-[#4B5563]">
                {item.prompt}
              </p>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
};
