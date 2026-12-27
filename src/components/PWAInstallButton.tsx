import React, { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  MoreVertical,
  PlusSquare,
  Share,
  Smartphone,
  X,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'floating' | 'sidebar';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'floating',
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);

  if (isInstalled) {
    return null;
  }

  const isInIframe =
    typeof window !== 'undefined' && window.self !== window.top;
  const currentUrl = typeof window !== 'undefined' ? window.location.href : '';

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (accepted) return;
    }
    setShowGuide(true);
  };

  const handleCopyUrl = async () => {
    if (!currentUrl) return;
    try {
      await navigator.clipboard.writeText(currentUrl);
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      // Clipboard API unavailable
    }
  };

  return (
    <>
      {variant === 'sidebar' ? (
        <button
          type="button"
          onClick={handleClick}
          className="mb-2.5 flex w-full items-center justify-center gap-2 rounded-lg border border-[#1D4ED8]/25 bg-[#EFF6FF] px-3 py-2 text-[12px] font-medium text-[#1D4ED8] transition-colors hover:bg-[#DBEAFE] cursor-pointer"
        >
          <Download className="h-3.5 w-3.5 shrink-0" />
          <span>Установить приложение</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={handleClick}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#1D4ED8]/25 bg-[#1D4ED8] px-3 py-1.5 text-[12.5px] font-medium text-white shadow-[0_2px_8px_rgba(29,78,216,0.22)] transition-colors hover:bg-[#1E40AF] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8]/40 focus-visible:ring-offset-2"
          title="Установить weshi ai на устройство"
        >
          <Download className="h-3.5 w-3.5 shrink-0" />
          <span>Установить</span>
        </button>
      )}

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#111827]/35 p-4 backdrop-blur-[2px]"
          onClick={() => setShowGuide(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-title"
        >
          <div
            className="w-full max-w-[420px] rounded-xl border border-[#E5E7EB] bg-white p-5 shadow-[0_18px_40px_rgba(17,24,39,0.16)] sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-start justify-between gap-4">
              <div>
                <h3
                  id="pwa-install-title"
                  className="font-display text-[18px] font-semibold tracking-[-0.02em] text-[#111827]"
                >
                  {isIOS
                    ? 'Установка на iPhone / iPad'
                    : 'Установка weshi ai'}
                </h3>
                <p className="mt-0.5 text-[12.5px] text-[#6B7280]">
                  Как добавить приложение на главный экран
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#6B7280] transition-colors hover:bg-[#F3F4F6] hover:text-[#111827] cursor-pointer"
                aria-label="Закрыть"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-2.5 text-[13px] leading-relaxed text-[#374151]">
              {isInIframe && (
                <div className="rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] p-3 text-[#1E3A8A]">
                  <p className="font-medium">
                    Вы сейчас внутри окна предпросмотра.
                  </p>
                  <p className="mt-1 text-[12.5px] text-[#1E40AF]">
                    Встроенный просмотр блокирует прямую установку — откройте
                    опубликованную ссылку приложения в обычной вкладке браузера
                    (Chrome, Edge, Safari или Яндекс Браузер).
                  </p>
                </div>
              )}

              {isIOS ? (
                <>
                  <div className="flex items-start gap-2.5 rounded-lg bg-[#F6F7F9] p-3">
                    <Share className="mt-0.5 h-4 w-4 shrink-0 text-[#1D4ED8]" />
                    <p>
                      Нажмите кнопку{' '}
                      <span className="font-semibold">«Поделиться»</span> в
                      нижней панели Safari.
                    </p>
                  </div>
                  <div className="flex items-start gap-2.5 rounded-lg bg-[#F6F7F9] p-3">
                    <PlusSquare className="mt-0.5 h-4 w-4 shrink-0 text-[#1D4ED8]" />
                    <p>
                      Выберите{' '}
                      <span className="font-semibold">
                        «На экран «Домой»»
                      </span>{' '}
                      и подтвердите добавление.
                    </p>
                  </div>
                </>
              ) : (
                <>
                  <div className="flex items-start gap-2.5 rounded-lg bg-[#F6F7F9] p-3">
                    <Smartphone className="mt-0.5 h-4 w-4 shrink-0 text-[#1D4ED8]" />
                    <p>
                      <span className="font-semibold">Android (Chrome / Яндекс):</span>{' '}
                      откройте меню браузера <MoreVertical className="inline h-3.5 w-3.5 align-text-bottom text-[#4B5563]" /> и выберите{' '}
                      <span className="font-semibold">
                        «Установить приложение»
                      </span>{' '}
                      или <span className="font-semibold">«Добавить на главный экран»</span>.
                    </p>
                  </div>
                  <div className="flex items-start gap-2.5 rounded-lg bg-[#F6F7F9] p-3">
                    <Download className="mt-0.5 h-4 w-4 shrink-0 text-[#1D4ED8]" />
                    <p>
                      <span className="font-semibold">Компьютер (Chrome / Edge):</span>{' '}
                      нажмите значок установки в правой части адресной строки.
                    </p>
                  </div>
                </>
              )}
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
              {currentUrl && (
                <button
                  type="button"
                  onClick={handleCopyUrl}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#D1D5DB] bg-white px-3.5 py-2 text-[13px] font-medium text-[#374151] transition-colors hover:bg-[#F9FAFB] cursor-pointer"
                >
                  {copiedUrl ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-[#15803D]" />
                      <span className="text-[#15803D]">Ссылка скопирована</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>Скопировать ссылку</span>
                    </>
                  )}
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="rounded-lg bg-[#1D4ED8] px-4 py-2 text-[13px] font-medium text-white transition-colors hover:bg-[#1E40AF] cursor-pointer"
              >
                Понятно
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
