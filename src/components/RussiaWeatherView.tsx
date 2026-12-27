import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {
  ArrowLeft,
  Cloud,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSnow,
  CloudSun,
  Droplets,
  Gauge,
  Loader2,
  Moon,
  RefreshCw,
  Search,
  Sun,
  Sunrise,
  Sunset,
  Wind,
} from 'lucide-react';
import {FEDERAL_DISTRICTS, FederalDistrict} from '../data/russiaRegions';
import {formatShortTime} from '../types/chat';

interface RegionSummary {
  id: string;
  name: string;
  capital: string;
  district: FederalDistrict;
  lat: number;
  lon: number;
  temperature: number;
  windSpeed: number;
  weatherCode: number;
  condition: string;
  isDay: boolean;
}

interface RegionDetailData {
  region: {
    id: string;
    name: string;
    capital: string;
    district: FederalDistrict;
  };
  current: {
    temperature: number;
    feelsLike: number;
    humidity: number;
    pressure: number;
    windSpeed: number;
    weatherCode: number;
    condition: string;
    isDay: boolean;
    sunrise: string;
    sunset: string;
  };
  hourly: Array<{
    time: string;
    temperature: number;
    weatherCode: number;
    condition: string;
    precipitationProbability: number;
    isDay: boolean;
  }>;
  daily: Array<{
    date: string;
    weatherCode: number;
    condition: string;
    tempMax: number;
    tempMin: number;
    precipitationProbability: number;
  }>;
  updatedAt: number;
}

type SortMode = 'name' | 'warm' | 'cold';

function formatTemp(value: number): string {
  return value > 0 ? `+${value}°` : `${value}°`;
}

function formatDayLabel(isoDate: string, index: number): string {
  if (index === 0) return 'Сегодня';
  if (index === 1) return 'Завтра';
  const [y, m, d] = isoDate.split('-').map(Number);
  const date = new Date(y, (m || 1) - 1, d || 1);
  const label = new Intl.DateTimeFormat('ru-RU', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  }).format(date);
  return label.charAt(0).toUpperCase() + label.slice(1);
}

function renderWmoIcon(code: number, isDay: boolean, className: string) {
  if (code === 0) {
    return isDay ? (
      <Sun className={`${className} text-[#D97706]`} />
    ) : (
      <Moon className={`${className} text-[#4B5563]`} />
    );
  }
  if (code === 1 || code === 2) {
    return <CloudSun className={`${className} text-[#D97706]`} />;
  }
  if (code === 3) {
    return <Cloud className={`${className} text-[#6B7280]`} />;
  }
  if (code === 45 || code === 48) {
    return <CloudFog className={`${className} text-[#6B7280]`} />;
  }
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) {
    return <CloudRain className={`${className} text-[#1D4ED8]`} />;
  }
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) {
    return <CloudSnow className={`${className} text-[#0284C7]`} />;
  }
  if (code >= 95) {
    return <CloudLightning className={`${className} text-[#B45309]`} />;
  }
  return <Cloud className={`${className} text-[#6B7280]`} />;
}

interface RussiaWeatherViewProps {
  onBackToChat: () => void;
}

export const RussiaWeatherView: React.FC<RussiaWeatherViewProps> = ({
  onBackToChat,
}) => {
  const [regions, setRegions] = useState<RegionSummary[]>([]);
  const [updatedAt, setUpdatedAt] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [districtFilter, setDistrictFilter] = useState<'ALL' | FederalDistrict>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortMode, setSortMode] = useState<SortMode>('name');

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<RegionDetailData | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  const loadAllRegions = useCallback(async (forceRefresh = false) => {
    setLoading(true);
    setError(null);
    try {
      const url = forceRefresh ? '/api/weather/russia?refresh=1' : '/api/weather/russia';
      const res = await fetch(url);
      const data = await res.json().catch(() => null);
      if (!res.ok || !Array.isArray(data?.regions)) {
        throw new Error(
          typeof data?.error === 'string'
            ? data.error
            : 'Не удалось загрузить погоду по регионам России.',
        );
      }
      setRegions(data.regions as RegionSummary[]);
      setUpdatedAt(typeof data.updatedAt === 'number' ? data.updatedAt : Date.now());
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Ошибка при загрузке погоды по регионам.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  const loadRegionDetail = useCallback(async (id: string) => {
    setSelectedId(id);
    setDetail(null);
    setDetailLoading(true);
    setDetailError(null);
    try {
      const res = await fetch(`/api/weather/region?id=${encodeURIComponent(id)}`);
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.current) {
        throw new Error(
          typeof data?.error === 'string'
            ? data.error
            : 'Не удалось загрузить прогноз для выбранного региона.',
        );
      }
      setDetail(data as RegionDetailData);
    } catch (err) {
      setDetailError(
        err instanceof Error
          ? err.message
          : 'Ошибка при загрузке прогноза региона.',
      );
    } finally {
      setDetailLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAllRegions(false);
  }, [loadAllRegions]);

  const filteredRegions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = regions.filter((r) => {
      if (districtFilter !== 'ALL' && r.district !== districtFilter) return false;
      if (!q) return true;
      return (
        r.name.toLowerCase().includes(q) ||
        r.capital.toLowerCase().includes(q) ||
        r.district.toLowerCase().includes(q)
      );
    });

    if (sortMode === 'warm') {
      return [...list].sort((a, b) => b.temperature - a.temperature);
    }
    if (sortMode === 'cold') {
      return [...list].sort((a, b) => a.temperature - b.temperature);
    }
    return [...list].sort((a, b) => a.name.localeCompare(b.name, 'ru'));
  }, [regions, districtFilter, searchQuery, sortMode]);

  if (selectedId) {
    const weekMin =
      detail && detail.daily.length > 0
        ? Math.min(...detail.daily.map((d) => d.tempMin))
        : 0;
    const weekMax =
      detail && detail.daily.length > 0
        ? Math.max(...detail.daily.map((d) => d.tempMax))
        : 1;
    const weekSpan = Math.max(1, weekMax - weekMin);

    return (
      <div className="weshi-scroll flex-1 overflow-y-auto bg-[#F6F7F9]">
        <div className="mx-auto w-full max-w-[960px] px-4 py-6 sm:px-6 sm:py-8">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div>
              <button
                type="button"
                onClick={() => {
                  setSelectedId(null);
                  setDetail(null);
                  setDetailError(null);
                }}
                className="mb-2 inline-flex items-center gap-1.5 text-[13px] font-medium text-[#4B5563] hover:text-[#111827] transition-colors cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Ко всем регионам</span>
              </button>
              <h1 className="font-display text-[clamp(1.5rem,3vw,2.1rem)] font-semibold leading-tight tracking-[-0.025em] text-[#111827]">
                {detail?.region.name ?? 'Загрузка…'}
              </h1>
              {detail && (
                <p className="mt-1 text-[14.5px] text-[#4B5563]">
                  {detail.region.capital} · {detail.region.district} федеральный округ
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={() => loadRegionDetail(selectedId)}
              disabled={detailLoading}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#D1D5DB] bg-white px-3.5 py-2 text-[13px] font-medium text-[#111827] hover:bg-[#F9FAFB] disabled:opacity-60 transition-colors cursor-pointer"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 text-[#4B5563] ${detailLoading ? 'animate-spin' : ''}`}
              />
              <span>Обновить</span>
            </button>
          </div>

          {detailError && (
            <div className="mb-5 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-[14px] text-[#991B1B]">
              {detailError}
            </div>
          )}

          {detailLoading && !detail ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-[#E5E7EB] bg-white py-16">
              <Loader2 className="h-7 w-7 animate-spin text-[#1D4ED8]" />
              <p className="mt-3 text-[14px] text-[#4B5563]">Загружаем прогноз региона…</p>
            </div>
          ) : detail ? (
            <div className="space-y-5">
              <section className="rounded-xl border border-[#E5E7EB] bg-white p-5 sm:p-6">
                <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
                  <div className="flex items-center gap-4">
                    {renderWmoIcon(
                      detail.current.weatherCode,
                      detail.current.isDay,
                      'h-12 w-12 shrink-0',
                    )}
                    <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
                      <span className="font-display text-[clamp(2.5rem,5vw,3.5rem)] font-semibold leading-none tracking-[-0.03em] text-[#111827] tabular-nums">
                        {formatTemp(detail.current.temperature)}
                      </span>
                      <div>
                        <p className="text-[17px] font-medium text-[#111827]">
                          {detail.current.condition}
                        </p>
                        <p className="mt-0.5 text-[13px] text-[#6B7280] tabular-nums">
                          Ощущается как {formatTemp(detail.current.feelsLike)} · Обновлено в{' '}
                          {formatShortTime(detail.updatedAt)}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-x-7 gap-y-3 border-t border-[#F1F3F6] pt-4 text-[13.5px] sm:grid-cols-3 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-8">
                    <div className="flex items-center gap-2 text-[#4B5563]">
                      <Wind className="h-4 w-4 text-[#6B7280] shrink-0" />
                      <div>
                        <div className="text-[11.5px] text-[#6B7280]">Ветер</div>
                        <div className="font-medium text-[#111827] tabular-nums">
                          {detail.current.windSpeed} м/с
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 text-[#4B5563]">
                      <Droplets className="h-4 w-4 text-[#6B7280] shrink-0" />
                      <div>
                        <div className="text-[11.5px] text-[#6B7280]">Влажность</div>
                        <div className="font-medium text-[#111827] tabular-nums">
                          {detail.current.humidity}%
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 text-[#4B5563]">
                      <Gauge className="h-4 w-4 text-[#6B7280] shrink-0" />
                      <div>
                        <div className="text-[11.5px] text-[#6B7280]">Давление</div>
                        <div className="font-medium text-[#111827] tabular-nums">
                          {detail.current.pressure} мм рт. ст.
                        </div>
                      </div>
                    </div>
                    {detail.current.sunrise && (
                      <div className="flex items-center gap-2 text-[#4B5563]">
                        <Sunrise className="h-4 w-4 text-[#6B7280] shrink-0" />
                        <div>
                          <div className="text-[11.5px] text-[#6B7280]">Восход</div>
                          <div className="font-medium text-[#111827] tabular-nums">
                            {detail.current.sunrise}
                          </div>
                        </div>
                      </div>
                    )}
                    {detail.current.sunset && (
                      <div className="flex items-center gap-2 text-[#4B5563]">
                        <Sunset className="h-4 w-4 text-[#6B7280] shrink-0" />
                        <div>
                          <div className="text-[11.5px] text-[#6B7280]">Закат</div>
                          <div className="font-medium text-[#111827] tabular-nums">
                            {detail.current.sunset}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </section>

              <section className="rounded-xl border border-[#E5E7EB] bg-white p-5">
                <h2 className="font-display text-[15px] font-semibold text-[#111827]">
                  На ближайшие 24 часа
                </h2>
                <div className="weshi-scroll mt-4 flex gap-3 overflow-x-auto pb-2">
                  {detail.hourly.map((hour, idx) => (
                    <div
                      key={hour.time}
                      className={`flex w-[76px] shrink-0 flex-col items-center rounded-lg px-2 py-2.5 text-center ${
                        idx === 0 ? 'bg-[#EFF6FF]' : 'bg-[#F8FAFC]'
                      }`}
                    >
                      <span
                        className={`text-[12px] tabular-nums ${
                          idx === 0 ? 'font-semibold text-[#1D4ED8]' : 'text-[#6B7280]'
                        }`}
                      >
                        {idx === 0 ? 'Сейчас' : hour.time.slice(11, 16)}
                      </span>
                      <div className="my-2">
                        {renderWmoIcon(hour.weatherCode, hour.isDay, 'h-5 w-5')}
                      </div>
                      <span className="text-[14.5px] font-semibold text-[#111827] tabular-nums">
                        {formatTemp(hour.temperature)}
                      </span>
                      <span className="mt-0.5 text-[11px] text-[#6B7280] tabular-nums">
                        {hour.precipitationProbability > 0
                          ? `${hour.precipitationProbability}%`
                          : '—'}
                      </span>
                    </div>
                  ))}
                </div>
              </section>

              <section className="rounded-xl border border-[#E5E7EB] bg-white p-5">
                <h2 className="font-display text-[15px] font-semibold text-[#111827]">
                  На 7 дней
                </h2>
                <div className="mt-3 divide-y divide-[#F1F3F6]">
                  {detail.daily.map((day, idx) => {
                    const leftPct = ((day.tempMin - weekMin) / weekSpan) * 100;
                    const widthPct = Math.max(
                      6,
                      ((day.tempMax - day.tempMin) / weekSpan) * 100,
                    );
                    return (
                      <div
                        key={day.date}
                        className="grid grid-cols-[110px_1fr_auto] items-center gap-3 py-3 sm:grid-cols-[140px_1fr_60px_180px]"
                      >
                        <span
                          className={`text-[14px] ${
                            idx === 0 ? 'font-semibold text-[#111827]' : 'text-[#374151]'
                          }`}
                        >
                          {formatDayLabel(day.date, idx)}
                        </span>
                        <div className="flex items-center gap-2.5 min-w-0">
                          {renderWmoIcon(day.weatherCode, true, 'h-5 w-5 shrink-0')}
                          <span className="truncate text-[13.5px] text-[#4B5563]">
                            {day.condition}
                          </span>
                        </div>
                        <span className="hidden sm:block text-right text-[12.5px] text-[#1D4ED8] tabular-nums">
                          {day.precipitationProbability > 0
                            ? `${day.precipitationProbability}%`
                            : '—'}
                        </span>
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
            </div>
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <div className="weshi-scroll flex-1 overflow-y-auto bg-[#F6F7F9]">
      <div className="mx-auto w-full max-w-[1160px] px-4 py-6 sm:px-6 sm:py-8">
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
              Погода Россия
            </h1>
            <p className="mt-1.5 text-[14.5px] text-[#4B5563] tabular-nums">
              {regions.length > 0 ? `${regions.length} регионов` : 'Все регионы'} · 8 федеральных округов
              {updatedAt ? ` · Обновлено в ${formatShortTime(updatedAt)}` : ''}
            </p>
          </div>

          <button
            type="button"
            onClick={() => loadAllRegions(true)}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D1D5DB] bg-white px-3.5 py-2 text-[13px] font-medium text-[#111827] hover:bg-[#F9FAFB] disabled:opacity-60 transition-colors whitespace-nowrap cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 text-[#4B5563] ${loading ? 'animate-spin' : ''}`} />
            <span>Обновить</span>
          </button>
        </div>

        {/* Filter & Search Toolbar */}
        <div className="rounded-xl border border-[#E5E7EB] bg-white p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1 max-w-[460px]">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7280]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Поиск региона или города…"
                aria-label="Поиск региона или города"
                className="w-full rounded-lg border border-[#D1D5DB] bg-[#FCFDFE] py-2 pl-9 pr-3 text-[14px] text-[#111827] placeholder:text-[#6B7280] focus:border-[#1D4ED8] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15 transition-colors"
              />
            </div>

            <div className="inline-flex items-center gap-1 rounded-lg bg-[#F1F3F6] p-1 self-start sm:self-auto">
              {(
                [
                  {value: 'name', label: 'По алфавиту'},
                  {value: 'warm', label: 'Теплее'},
                  {value: 'cold', label: 'Холоднее'},
                ] as const
              ).map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setSortMode(opt.value)}
                  className={`rounded-md px-2.5 py-1 text-[12.5px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    sortMode === opt.value
                      ? 'bg-white text-[#111827] shadow-[0_1px_2px_rgba(17,24,39,0.08)]'
                      : 'text-[#4B5563] hover:text-[#111827]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="weshi-scroll mt-3 flex gap-1.5 overflow-x-auto border-t border-[#F1F3F6] pt-3 pb-1">
            <button
              type="button"
              onClick={() => setDistrictFilter('ALL')}
              className={`rounded-md px-3 py-1.5 text-[12.5px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                districtFilter === 'ALL'
                  ? 'bg-[#EFF6FF] text-[#1D4ED8]'
                  : 'text-[#4B5563] hover:bg-[#F3F4F6] hover:text-[#111827]'
              }`}
            >
              Все округа
            </button>
            {FEDERAL_DISTRICTS.map((dist) => (
              <button
                key={dist}
                type="button"
                onClick={() => setDistrictFilter(dist)}
                className={`rounded-md px-3 py-1.5 text-[12.5px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  districtFilter === dist
                    ? 'bg-[#EFF6FF] text-[#1D4ED8]'
                    : 'text-[#4B5563] hover:bg-[#F3F4F6] hover:text-[#111827]'
                }`}
              >
                {dist}
              </button>
            ))}
          </div>
        </div>

        {/* Error */}
        {error && (
          <div className="mt-4 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-[14px] text-[#991B1B]">
            {error}
          </div>
        )}

        {/* Loading */}
        {loading && regions.length === 0 ? (
          <div className="mt-6 flex flex-col items-center justify-center rounded-xl border border-[#E5E7EB] bg-white py-16 text-center">
            <Loader2 className="h-7 w-7 animate-spin text-[#1D4ED8]" />
            <p className="mt-3 text-[14px] text-[#4B5563]">
              Загружаем погоду по всем регионам России…
            </p>
          </div>
        ) : filteredRegions.length === 0 ? (
          <div className="mt-6 rounded-xl border border-[#E5E7EB] bg-white px-6 py-12 text-center text-[14px] text-[#6B7280]">
            По вашему запросу регионы не найдены.
          </div>
        ) : (
          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filteredRegions.map((region) => (
              <button
                key={region.id}
                type="button"
                onClick={() => loadRegionDetail(region.id)}
                className="group flex items-center justify-between gap-3 rounded-xl border border-[#E5E7EB] bg-white p-4 text-left transition-all duration-150 hover:border-[#9CA3AF] hover:bg-[#FCFDFE] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8]/40 cursor-pointer"
              >
                <div className="min-w-0 flex-1">
                  <div className="truncate font-display text-[15px] font-semibold text-[#111827] group-hover:text-[#1D4ED8] transition-colors">
                    {region.name}
                  </div>
                  <div className="mt-0.5 truncate text-[12.5px] text-[#6B7280]">
                    {region.capital} · {region.condition}
                  </div>
                  <div className="mt-1 text-[11.5px] text-[#6B7280] tabular-nums">
                    Ветер {region.windSpeed} м/с
                  </div>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  {renderWmoIcon(region.weatherCode, region.isDay, 'h-6 w-6 shrink-0')}
                  <span className="min-w-[44px] text-right font-display text-[22px] font-semibold tracking-tight text-[#111827] tabular-nums">
                    {formatTemp(region.temperature)}
                  </span>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
