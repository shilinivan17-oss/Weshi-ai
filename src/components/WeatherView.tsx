import React, {useCallback, useEffect, useState} from 'react';
import {
  ArrowLeft,
  Cloud,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSnow,
  CloudSun,
  Droplets,
  ExternalLink,
  Eye,
  Gauge,
  Loader2,
  Moon,
  RefreshCw,
  Sun,
  Sunrise,
  Sunset,
  Wind,
} from 'lucide-react';
import {formatShortTime} from '../types/chat';

interface YandexWeatherData {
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

function formatTemp(value: number): string {
  return value > 0 ? `+${value}°` : `${value}°`;
}

function renderConditionIcon(condition: string, isDay: boolean, className: string) {
  const text = condition.toLowerCase();
  if (text.includes('гроз')) {
    return <CloudLightning className={`${className} text-[#B45309]`} />;
  }
  if (text.includes('снег') || text.includes('метель')) {
    return <CloudSnow className={`${className} text-[#0284C7]`} />;
  }
  if (text.includes('дожд') || text.includes('ливен') || text.includes('морос') || text.includes('осадк')) {
    return <CloudRain className={`${className} text-[#1D4ED8]`} />;
  }
  if (text.includes('туман') || text.includes('дымк')) {
    return <CloudFog className={`${className} text-[#6B7280]`} />;
  }
  if (text.includes('ясно')) {
    return isDay ? (
      <Sun className={`${className} text-[#D97706]`} />
    ) : (
      <Moon className={`${className} text-[#4B5563]`} />
    );
  }
  if (text.includes('малооблач') || text.includes('проясн')) {
    return <CloudSun className={`${className} text-[#D97706]`} />;
  }
  return <Cloud className={`${className} text-[#6B7280]`} />;
}

interface WeatherViewProps {
  onBackToChat: () => void;
}

export const WeatherView: React.FC<WeatherViewProps> = ({onBackToChat}) => {
  const [weather, setWeather] = useState<YandexWeatherData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadWeather = useCallback(async (forceRefresh = false) => {
    setLoading(true);
    setError(null);

    try {
      const url = forceRefresh ? '/api/weather?refresh=1' : '/api/weather';
      const res = await fetch(url);
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.current) {
        throw new Error(
          typeof data?.error === 'string'
            ? data.error
            : 'Не удалось загрузить данные с Яндекс Погоды.',
        );
      }
      setWeather(data as YandexWeatherData);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Ошибка при загрузке прогноза погоды для Орла.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadWeather(false);
  }, [loadWeather]);

  const weekMin =
    weather && weather.daily.length > 0
      ? Math.min(...weather.daily.map((d) => d.tempMin))
      : 0;
  const weekMax =
    weather && weather.daily.length > 0
      ? Math.max(...weather.daily.map((d) => d.tempMax))
      : 1;
  const weekSpan = Math.max(1, weekMax - weekMin);

  return (
    <div className="weshi-scroll flex-1 overflow-y-auto bg-[#F6F7F9]">
      <div className="mx-auto w-full max-w-[960px] px-4 py-6 sm:px-6 sm:py-8">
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
              Погода в Орле
            </h1>
            <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[14.5px] text-[#4B5563]">
              <span>Орловская область, Россия</span>
              <span aria-hidden="true">·</span>
              <span>Источник: Яндекс Погода</span>
              <span aria-hidden="true">·</span>
              <a
                href={weather?.sourceUrl || 'https://yandex.ru/pogoda/ru/orel'}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[#1D4ED8] hover:underline"
              >
                <span>yandex.ru/pogoda</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            </p>
          </div>

          <button
            type="button"
            onClick={() => loadWeather(true)}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D1D5DB] bg-white px-3.5 py-2 text-[13px] font-medium text-[#111827] hover:bg-[#F9FAFB] disabled:opacity-60 transition-colors whitespace-nowrap cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 text-[#4B5563] ${loading ? 'animate-spin' : ''}`} />
            <span>Обновить</span>
          </button>
        </div>

        {/* Error */}
        {error && (
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-[14px] text-[#991B1B]">
            <span>{error}</span>
            <button
              type="button"
              onClick={() => loadWeather(true)}
              className="rounded-md border border-[#FCA5A5] bg-white px-3 py-1.5 text-[12.5px] font-medium text-[#991B1B] hover:bg-[#FEE2E2] transition-colors cursor-pointer"
            >
              Повторить
            </button>
          </div>
        )}

        {/* Loading */}
        {loading && !weather ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-[#E5E7EB] bg-white py-16 text-center">
            <Loader2 className="h-7 w-7 animate-spin text-[#1D4ED8]" />
            <p className="mt-3 text-[14px] text-[#4B5563]">
              Загружаем прогноз для Орла с Яндекс Погоды…
            </p>
          </div>
        ) : weather ? (
          <div className="space-y-5">
            {/* Current Weather */}
            <section className="rounded-xl border border-[#E5E7EB] bg-white p-5 sm:p-6">
              <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
                <div>
                  <div className="flex items-center gap-4">
                    {renderConditionIcon(
                      weather.current.condition,
                      weather.current.isDay,
                      'h-12 w-12 shrink-0',
                    )}
                    <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
                      <span className="font-display text-[clamp(2.5rem,5vw,3.5rem)] font-semibold leading-none tracking-[-0.03em] text-[#111827] tabular-nums">
                        {formatTemp(weather.current.temperature)}
                      </span>
                      <div>
                        <p className="text-[17px] font-medium text-[#111827]">
                          {weather.current.condition}
                        </p>
                        <p className="mt-0.5 text-[13px] text-[#6B7280] tabular-nums">
                          Ощущается как {formatTemp(weather.current.feelsLike)} · Обновлено в{' '}
                          {formatShortTime(weather.updatedAt)}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-x-7 gap-y-3.5 border-t border-[#F1F3F6] pt-4 text-[13.5px] sm:grid-cols-3 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-8">
                  <div className="flex items-center gap-2 text-[#4B5563]">
                    <Wind className="h-4 w-4 text-[#6B7280] shrink-0" />
                    <div>
                      <div className="text-[11.5px] text-[#6B7280]">Ветер</div>
                      <div className="font-medium text-[#111827] tabular-nums">
                        {weather.current.windSpeed} м/с
                        {weather.current.windDirection
                          ? `, ${weather.current.windDirection}`
                          : ''}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 text-[#4B5563]">
                    <Droplets className="h-4 w-4 text-[#6B7280] shrink-0" />
                    <div>
                      <div className="text-[11.5px] text-[#6B7280]">Влажность</div>
                      <div className="font-medium text-[#111827] tabular-nums">
                        {weather.current.humidity}%
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 text-[#4B5563]">
                    <Gauge className="h-4 w-4 text-[#6B7280] shrink-0" />
                    <div>
                      <div className="text-[11.5px] text-[#6B7280]">Давление</div>
                      <div className="font-medium text-[#111827] tabular-nums">
                        {weather.current.pressure} мм рт. ст.
                      </div>
                    </div>
                  </div>

                  {weather.current.visibilityKm !== null && (
                    <div className="flex items-center gap-2 text-[#4B5563]">
                      <Eye className="h-4 w-4 text-[#6B7280] shrink-0" />
                      <div>
                        <div className="text-[11.5px] text-[#6B7280]">Видимость</div>
                        <div className="font-medium text-[#111827] tabular-nums">
                          {weather.current.visibilityKm} км
                        </div>
                      </div>
                    </div>
                  )}

                  {weather.current.sunrise && (
                    <div className="flex items-center gap-2 text-[#4B5563]">
                      <Sunrise className="h-4 w-4 text-[#6B7280] shrink-0" />
                      <div>
                        <div className="text-[11.5px] text-[#6B7280]">Восход</div>
                        <div className="font-medium text-[#111827] tabular-nums">
                          {weather.current.sunrise}
                        </div>
                      </div>
                    </div>
                  )}

                  {weather.current.sunset && (
                    <div className="flex items-center gap-2 text-[#4B5563]">
                      <Sunset className="h-4 w-4 text-[#6B7280] shrink-0" />
                      <div>
                        <div className="text-[11.5px] text-[#6B7280]">Закат</div>
                        <div className="font-medium text-[#111827] tabular-nums">
                          {weather.current.sunset}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </section>

            {/* Hourly */}
            {weather.hourly.length > 0 && (
              <section className="rounded-xl border border-[#E5E7EB] bg-white p-5">
                <h2 className="font-display text-[15px] font-semibold text-[#111827]">
                  По часам
                </h2>
                <div className="weshi-scroll mt-4 flex gap-3 overflow-x-auto pb-2">
                  {weather.hourly.map((hour, idx) => (
                    <div
                      key={`${hour.dateTime}-${idx}`}
                      title={
                        hour.feelsLike !== null
                          ? `${hour.condition} · Ощущается как ${formatTemp(hour.feelsLike)}`
                          : hour.condition
                      }
                      className={`flex w-[80px] shrink-0 flex-col items-center rounded-lg px-2 py-2.5 text-center ${
                        idx === 0 ? 'bg-[#EFF6FF]' : 'bg-[#F8FAFC]'
                      }`}
                    >
                      <span
                        className={`text-[12px] tabular-nums ${
                          idx === 0 ? 'font-semibold text-[#1D4ED8]' : 'text-[#6B7280]'
                        }`}
                      >
                        {idx === 0 ? 'Сейчас' : hour.time}
                      </span>
                      <div className="my-2">
                        {renderConditionIcon(hour.condition, weather.current.isDay, 'h-5 w-5')}
                      </div>
                      <span className="text-[14.5px] font-semibold text-[#111827] tabular-nums">
                        {formatTemp(hour.temperature)}
                      </span>
                      {hour.feelsLike !== null && (
                        <span className="mt-0.5 text-[11px] text-[#6B7280] tabular-nums">
                          ощущ. {formatTemp(hour.feelsLike)}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* 10-day Forecast */}
            {weather.daily.length > 0 && (
              <section className="rounded-xl border border-[#E5E7EB] bg-white p-5">
                <h2 className="font-display text-[15px] font-semibold text-[#111827]">
                  Прогноз на {weather.daily.length} дней
                </h2>
                <div className="mt-3 divide-y divide-[#F1F3F6]">
                  {weather.daily.map((day, idx) => {
                    const leftPct = ((day.tempMin - weekMin) / weekSpan) * 100;
                    const widthPct = Math.max(
                      6,
                      ((day.tempMax - day.tempMin) / weekSpan) * 100,
                    );

                    return (
                      <div
                        key={`${day.dayOfWeek}-${day.dateLabel}-${idx}`}
                        className="grid grid-cols-[100px_1fr_auto] items-center gap-3 py-3 sm:grid-cols-[135px_1fr_180px]"
                      >
                        <div className="flex items-baseline gap-2">
                          <span
                            className={`text-[14px] capitalize ${
                              idx === 0 ? 'font-semibold text-[#111827]' : 'text-[#374151]'
                            }`}
                          >
                            {day.dateLabel === 'Сегодня' ? 'Сегодня' : day.dayOfWeek}
                          </span>
                          {day.dateLabel !== 'Сегодня' && (
                            <span className="text-[12.5px] text-[#6B7280] tabular-nums">
                              {day.dateLabel}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-2.5 min-w-0">
                          {renderConditionIcon(day.condition, true, 'h-5 w-5 shrink-0')}
                          <span className="truncate text-[13.5px] text-[#4B5563]">
                            {day.condition}
                          </span>
                        </div>

                        <div className="flex items-center justify-end gap-2.5 tabular-nums">
                          <span className="w-8 text-right text-[13.5px] text-[#6B7280]">
                            {formatTemp(day.tempMin)}
                          </span>
                          <div className="hidden sm:block relative h-1.5 flex-1 overflow-hidden rounded-full bg-[#E5E7EB]">
                            <div
                              className="absolute inset-y-0 rounded-full bg-[#1D4ED8]"
                              style={{
                                left: `${leftPct}%`,
                                width: `${widthPct}%`,
                              }}
                            />
                          </div>
                          <span className="w-8 text-right text-[13.5px] font-semibold text-[#111827]">
                            {formatTemp(day.tempMax)}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
};
