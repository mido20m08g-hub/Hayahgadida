import React, { useEffect, useMemo, useState } from 'react';
import { Bookmark, Check, Copy, Heart, Search } from 'lucide-react';
import { useI18n } from '../i18n';
import { DUA_CATEGORY_META } from '../data/duasComplete';
import { getAllDuas, getLibraryValue, setLibraryValue } from '../offline/db';
import { ensureOfflineSeeded } from '../offline/seed';
import { normalizeSearchText } from '../offline/search';
import type { DuaCategory, DuaRecord } from '../offline/types';

export const DuaLibraryView: React.FC = () => {
  const { lang, formatNumber } = useI18n();
  const isAr = lang === 'ar';

  const [duas, setDuas] = useState<DuaRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState<'all' | 'favorites' | DuaCategory>('all');
  const [search, setSearch] = useState('');
  const [favorites, setFavorites] = useState<string[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        await ensureOfflineSeeded();
        const [items, savedFavs] = await Promise.all([
          getAllDuas(),
          getLibraryValue<string[]>('dua_favorites'),
        ]);
        if (!active) return;
        setDuas(items);
        if (Array.isArray(savedFavs)) setFavorites(savedFavs);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const toggleFavorite = async (id: string) => {
    const next = favorites.includes(id)
      ? favorites.filter((x) => x !== id)
      : [...favorites, id];
    setFavorites(next);
    await setLibraryValue('dua_favorites', next).catch(() => {});
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // ignore
    }
  };

  const visible = useMemo(() => {
    const q = normalizeSearchText(search);
    return duas.filter((d) => {
      if (category === 'favorites' && !favorites.includes(d.id)) return false;
      if (category !== 'all' && category !== 'favorites' && d.category !== category) return false;
      if (!q) return true;
      return d.searchText.includes(q);
    });
  }, [duas, category, search, favorites]);

  if (loading) {
    return (
      <div className="rounded-2xl border border-[#DAE3DE] bg-white p-10 text-center text-sm text-[#506159] dark:border-[#1E352C] dark:bg-[#0D1B16] dark:text-[#93A79E]">
        {isAr ? 'جاري تحميل مكتبة الأدعية...' : 'Loading Dua library...'}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full max-w-md">
          <Search className="pointer-events-none absolute top-1/2 start-3.5 h-4 w-4 -translate-y-1/2 text-[#506159] dark:text-[#93A79E]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={isAr ? 'ابحث في الأدعية القرآنية والنبوية...' : 'Search Quranic and Prophetic duas...'}
            className="min-h-[44px] w-full rounded-xl border border-[#DAE3DE] bg-white ps-10 pe-4 text-sm text-[#111E19] focus:border-[#059669] focus:outline-none dark:border-[#1E352C] dark:bg-[#0D1B16] dark:text-[#ECF3F0]"
          />
        </div>
        <p className="text-xs font-medium text-[#506159] tabular-nums dark:text-[#93A79E]">
          {isAr ? 'متاح بدون إنترنت' : 'Available offline'} · {formatNumber(visible.length)}{' '}
          {isAr ? 'دعاء' : 'duas'}
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setCategory('all')}
          className={`min-h-[40px] rounded-xl px-4 text-xs font-semibold transition-colors whitespace-nowrap ${
            category === 'all'
              ? 'bg-[#064E3B] text-white dark:bg-[#059669]'
              : 'bg-[#EDF2EF] text-[#506159] dark:bg-[#142720] dark:text-[#93A79E]'
          }`}
        >
          {isAr ? 'الكل' : 'All'} ({formatNumber(duas.length)})
        </button>
        <button
          type="button"
          onClick={() => setCategory('favorites')}
          className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-4 text-xs font-semibold transition-colors whitespace-nowrap ${
            category === 'favorites'
              ? 'bg-[#064E3B] text-white dark:bg-[#059669]'
              : 'bg-[#EDF2EF] text-[#506159] dark:bg-[#142720] dark:text-[#93A79E]'
          }`}
        >
          <Heart className="h-3.5 w-3.5" fill={category === 'favorites' ? 'currentColor' : 'none'} />
          <span>
            {isAr ? 'المفضلة' : 'Favorites'} ({formatNumber(favorites.length)})
          </span>
        </button>
        {(Object.keys(DUA_CATEGORY_META) as DuaCategory[]).map((cat) => {
          const count = duas.filter((d) => d.category === cat).length;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`min-h-[40px] rounded-xl px-3.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                category === cat
                  ? 'bg-[#064E3B] text-white dark:bg-[#059669]'
                  : 'bg-[#EDF2EF] text-[#506159] dark:bg-[#142720] dark:text-[#93A79E]'
              }`}
            >
              {isAr ? DUA_CATEGORY_META[cat].labelAr : DUA_CATEGORY_META[cat].labelEn}{' '}
              <span className="opacity-70 tabular-nums">({formatNumber(count)})</span>
            </button>
          );
        })}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {visible.map((item) => {
          const fav = favorites.includes(item.id);
          return (
            <article
              key={item.id}
              className="flex flex-col justify-between rounded-2xl border border-[#DAE3DE] bg-white p-6 dark:border-[#1E352C] dark:bg-[#0D1B16]"
            >
              <div>
                <p className="text-xs text-[#506159] dark:text-[#93A79E]">
                  {isAr ? DUA_CATEGORY_META[item.category].labelAr : DUA_CATEGORY_META[item.category].labelEn}
                  <span className="mx-1.5 opacity-40" aria-hidden="true">·</span>
                  {item.reference}
                </p>
                <h3 className="mt-1.5 font-display text-base font-bold text-[#111E19] dark:text-[#ECF3F0]">
                  {isAr ? item.titleAr : item.titleEn}
                </h3>
                <p
                  className="font-quran mt-4 text-right text-xl leading-[2.1] text-[#064E3B] dark:text-[#ECF3F0]"
                  dir="rtl"
                >
                  {item.arabic}
                </p>
                <p className="mt-3 text-xs italic text-[#506159] dark:text-[#93A79E]">
                  {item.transliteration}
                </p>
                <p className="mt-2 text-sm leading-relaxed text-[#111E19] dark:text-[#D1E0D9]">
                  {isAr ? item.meaningAr : item.meaningEn}
                </p>
              </div>

              <div className="mt-5 flex items-center gap-2 border-t border-[#EDF2EF] pt-4 dark:border-[#1E352C]">
                <button
                  type="button"
                  onClick={() => toggleFavorite(item.id)}
                  className={`inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-semibold transition-colors ${
                    fav
                      ? 'bg-[#EDF2EF] text-[#064E3B] dark:bg-[#142720] dark:text-[#34D399]'
                      : 'border border-[#DAE3DE] text-[#506159] hover:bg-[#EDF2EF] dark:border-[#1E352C] dark:text-[#93A79E] dark:hover:bg-[#142720]'
                  }`}
                >
                  <Bookmark className="h-3.5 w-3.5" fill={fav ? 'currentColor' : 'none'} />
                  <span>{fav ? (isAr ? 'في المفضلة' : 'Favorited') : isAr ? 'إضافة للمفضلة' : 'Favorite'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleCopy(item.id, `${item.arabic}\n(${item.reference})`)}
                  aria-label={isAr ? 'نسخ الدعاء' : 'Copy Dua'}
                  className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-[#DAE3DE] text-[#506159] hover:bg-[#EDF2EF] dark:border-[#1E352C] dark:text-[#93A79E]"
                >
                  {copiedId === item.id ? (
                    <Check className="h-4 w-4 text-[#059669]" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                </button>
              </div>
            </article>
          );
        })}
      </div>

      {visible.length === 0 && (
        <p className="rounded-2xl border border-[#DAE3DE] bg-white p-10 text-center text-sm text-[#506159] dark:border-[#1E352C] dark:bg-[#0D1B16] dark:text-[#93A79E]">
          {isAr ? 'لا توجد أدعية مطابقة لبحثك.' : 'No duas match your selection.'}
        </p>
      )}
    </div>
  );
};
