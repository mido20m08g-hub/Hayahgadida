import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Loader2,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useI18n } from '../i18n';
import { formatBytes, HADITH_CATALOG, type HadithCatalogItem } from '../offline/catalog';
import {
  deleteHadithPack,
  getAllPackMeta,
  getHadithByCollection,
  getLibraryValue,
  setLibraryValue,
} from '../offline/db';
import { downloadHadithBookPack } from '../offline/contentSync';
import { ensureOfflineSeeded } from '../offline/seed';
import { normalizeSearchText } from '../offline/search';
import type { ContentPackMeta, HadithRecord } from '../offline/types';

const PAGE_SIZE = 15;

interface SavedHadithBookmark {
  key: string;
  bookName: string;
  number: number;
  text: string;
}

export const HadithLibraryView: React.FC = () => {
  const { lang, formatNumber, isRTL } = useI18n();
  const isAr = lang === 'ar';

  const [selectedBook, setSelectedBook] = useState<HadithCatalogItem>(HADITH_CATALOG[0]);
  const [editionLang, setEditionLang] = useState<'ara' | 'eng'>(isAr ? 'ara' : 'eng');
  const [hadiths, setHadiths] = useState<HadithRecord[]>([]);
  const [packMetaMap, setPackMetaMap] = useState<Map<string, ContentPackMeta>>(new Map());
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const [downloadPct, setDownloadPct] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [jumpNumber, setJumpNumber] = useState('');
  const [page, setPage] = useState(1);
  const [viewMode, setViewMode] = useState<'browse' | 'saved'>('browse');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [bookmarks, setBookmarks] = useState<SavedHadithBookmark[]>([]);
  const abortRef = useRef<AbortController | null>(null);

  const refreshMeta = async () => {
    const packs = await getAllPackMeta();
    setPackMetaMap(new Map(packs.map((p) => [p.id, p])));
  };

  useEffect(() => {
    let active = true;
    (async () => {
      await ensureOfflineSeeded();
      const [bm] = await Promise.all([
        getLibraryValue<SavedHadithBookmark[]>('hadith_bookmarks'),
        refreshMeta(),
      ]);
      if (active && Array.isArray(bm)) setBookmarks(bm);
    })();
    return () => {
      active = false;
      abortRef.current?.abort();
    };
  }, []);

  const loadLocalCollection = async (col: string, edLang: 'ara' | 'eng') => {
    setLoading(true);
    setError(null);
    try {
      await ensureOfflineSeeded();
      await refreshMeta();
      const rows = await getHadithByCollection(col, edLang);
      setHadiths(rows);
    } catch {
      setError(
        isAr
          ? 'تعذر قراءة بيانات الكتاب من قاعدة البيانات المحلية.'
          : 'Could not read this Hadith book from the local database.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setPage(1);
    setSearch('');
    setJumpNumber('');
    void loadLocalCollection(selectedBook.id, editionLang);
  }, [selectedBook.id, editionLang]);

  const handleDownloadBook = async () => {
    const controller = new AbortController();
    abortRef.current = controller;
    setDownloading(true);
    setDownloadPct(0);
    setError(null);
    try {
      await downloadHadithBookPack(
        selectedBook.id,
        editionLang,
        (p) => setDownloadPct(p.percent),
        controller.signal
      );
      await loadLocalCollection(selectedBook.id, editionLang);
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        setError(
          isAr
            ? 'تعذر تحميل هذا الكتاب حالياً. تحقق من الاتصال بالإنترنت ثم أعد المحاولة.'
            : 'Could not download this Hadith book right now. Check your connection and retry.'
        );
      }
    } finally {
      setDownloading(false);
      setDownloadPct(null);
      abortRef.current = null;
    }
  };

  const handleDeleteDownloaded = async () => {
    if (selectedBook.bundledCore) return;
    await deleteHadithPack(selectedBook.id, editionLang);
    await loadLocalCollection(selectedBook.id, editionLang);
  };

  const persistBookmarks = (next: SavedHadithBookmark[]) => {
    setBookmarks(next);
    void setLibraryValue('hadith_bookmarks', next).catch(() => {});
  };

  const filtered = useMemo(() => {
    const q = normalizeSearchText(search);
    const num = jumpNumber.trim();
    return hadiths.filter((h) => {
      if (!h.text || !h.text.trim()) return false;
      if (num && String(h.hadithnumber) !== num && String(h.arabicnumber ?? '') !== num) return false;
      if (!q) return true;
      return h.searchText.includes(q) || String(h.hadithnumber).includes(q);
    });
  }, [hadiths, search, jumpNumber]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const toggleBookmark = (h: HadithRecord) => {
    const key = `${selectedBook.id}:${editionLang}:${h.hadithnumber}`;
    const exists = bookmarks.some((b) => b.key === key);
    const next = exists
      ? bookmarks.filter((b) => b.key !== key)
      : [
          {
            key,
            bookName: isAr ? selectedBook.nameAr : selectedBook.nameEn,
            number: h.hadithnumber,
            text: h.text,
          },
          ...bookmarks,
        ];
    persistBookmarks(next);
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

  const PrevIcon = isRTL ? ChevronRight : ChevronLeft;
  const NextIcon = isRTL ? ChevronLeft : ChevronRight;
  const activeMeta = packMetaMap.get(`hadith-${selectedBook.id}-${editionLang}`);

  return (
    <div className="space-y-5">
      {/* Mode Switch & Edition Language */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setViewMode('browse')}
            className={`min-h-[38px] rounded-xl px-4 text-xs font-semibold transition-colors ${
              viewMode === 'browse'
                ? 'bg-[#064E3B] text-white dark:bg-[#059669]'
                : 'bg-[#EDF2EF] text-[#506159] dark:bg-[#142720] dark:text-[#93A79E]'
            }`}
          >
            {isAr ? 'مكتبة الأحاديث الصحيحة' : 'Authentic Collections'}
          </button>
          <button
            type="button"
            onClick={() => setViewMode('saved')}
            className={`min-h-[38px] rounded-xl px-4 text-xs font-semibold transition-colors ${
              viewMode === 'saved'
                ? 'bg-[#064E3B] text-white dark:bg-[#059669]'
                : 'bg-[#EDF2EF] text-[#506159] dark:bg-[#142720] dark:text-[#93A79E]'
            }`}
          >
            {isAr ? 'الأحاديث المحفوظة' : 'Saved'} ({formatNumber(bookmarks.length)})
          </button>
        </div>

        <div className="inline-flex rounded-xl bg-[#EDF2EF] p-1 dark:bg-[#142720]">
          <button
            type="button"
            onClick={() => setEditionLang('ara')}
            className={`min-h-[34px] rounded-lg px-3 text-xs font-semibold ${
              editionLang === 'ara'
                ? 'bg-white text-[#064E3B] shadow-xs dark:bg-[#0D1B16] dark:text-[#34D399]'
                : 'text-[#506159] dark:text-[#93A79E]'
            }`}
          >
            العربية
          </button>
          <button
            type="button"
            onClick={() => setEditionLang('eng')}
            className={`min-h-[34px] rounded-lg px-3 text-xs font-semibold ${
              editionLang === 'eng'
                ? 'bg-white text-[#064E3B] shadow-xs dark:bg-[#0D1B16] dark:text-[#34D399]'
                : 'text-[#506159] dark:text-[#93A79E]'
            }`}
          >
            English
          </button>
        </div>
      </div>

      {viewMode === 'saved' ? (
        <div className="space-y-3">
          {bookmarks.length === 0 ? (
            <p className="rounded-2xl border border-[#DAE3DE] bg-white p-10 text-center text-sm text-[#506159] dark:border-[#1E352C] dark:bg-[#0D1B16] dark:text-[#93A79E]">
              {isAr ? 'لم تقم بحفظ أي حديث بعد.' : 'No saved Hadiths yet.'}
            </p>
          ) : (
            bookmarks.map((bm) => (
              <article
                key={bm.key}
                className="rounded-2xl border border-[#DAE3DE] bg-white p-6 dark:border-[#1E352C] dark:bg-[#0D1B16]"
              >
                <p className="text-xs text-[#506159] tabular-nums dark:text-[#93A79E]">
                  {bm.bookName} · #{formatNumber(bm.number)}
                </p>
                <p className="mt-3 text-sm leading-loose text-[#111E19] dark:text-[#ECF3F0]" dir="auto">
                  {bm.text}
                </p>
                <div className="mt-4 flex gap-2">
                  <button
                    type="button"
                    onClick={() => persistBookmarks(bookmarks.filter((x) => x.key !== bm.key))}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#EDF2EF] px-3 text-xs font-semibold text-[#064E3B] dark:bg-[#142720] dark:text-[#34D399]"
                  >
                    <Bookmark className="h-3.5 w-3.5" fill="currentColor" />
                    <span>{isAr ? 'إزالة' : 'Remove'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCopy(bm.key, `${bm.text} (${bm.bookName} #${bm.number})`)}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#DAE3DE] px-3 text-xs font-semibold text-[#506159] dark:border-[#1E352C] dark:text-[#93A79E]"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    <span>{copiedId === bm.key ? (isAr ? 'تم النسخ' : 'Copied') : isAr ? 'نسخ' : 'Copy'}</span>
                  </button>
                </div>
              </article>
            ))
          )}
        </div>
      ) : (
        <>
          {/* Books Grid with Offline Status */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
            {HADITH_CATALOG.map((col) => {
              const active = col.id === selectedBook.id;
              const isLocal = packMetaMap.has(`hadith-${col.id}-${editionLang}`);
              return (
                <button
                  key={col.id}
                  type="button"
                  onClick={() => setSelectedBook(col)}
                  className={`flex min-h-[76px] flex-col items-start justify-center rounded-xl border p-3.5 text-start transition-colors ${
                    active
                      ? 'border-[#059669] bg-[#EDF2EF] dark:border-[#10B981] dark:bg-[#142720]'
                      : 'border-[#DAE3DE] bg-white hover:border-[#059669]/50 dark:border-[#1E352C] dark:bg-[#0D1B16]'
                  }`}
                >
                  <span className="text-sm font-bold leading-tight text-[#111E19] dark:text-[#ECF3F0]">
                    {isAr ? col.nameAr : col.nameEn}
                  </span>
                  <span className="mt-1 line-clamp-1 text-[11px] text-[#506159] dark:text-[#93A79E]">
                    {col.bundledCore
                      ? isAr ? 'مدمج بدون إنترنت' : 'Bundled offline'
                      : isLocal
                        ? isAr ? 'محمّل محلياً' : 'Downloaded'
                        : isAr ? 'متاح للتحميل' : 'Downloadable'}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Search & Number Jump */}
          {hadiths.length > 0 && (
            <div className="grid gap-3 sm:grid-cols-12">
              <div className="relative sm:col-span-9">
                <Search className="pointer-events-none absolute top-1/2 start-3.5 h-4 w-4 -translate-y-1/2 text-[#506159] dark:text-[#93A79E]" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder={
                    isAr
                      ? `ابحث محلياً في ${selectedBook.nameAr} (بدون تشكيل)...`
                      : `Search locally inside ${selectedBook.nameEn}...`
                  }
                  className="min-h-[44px] w-full rounded-xl border border-[#DAE3DE] bg-white ps-10 pe-4 text-sm text-[#111E19] focus:border-[#059669] focus:outline-none dark:border-[#1E352C] dark:bg-[#0D1B16] dark:text-[#ECF3F0]"
                />
              </div>
              <div className="sm:col-span-3">
                <input
                  type="number"
                  min={1}
                  value={jumpNumber}
                  onChange={(e) => {
                    setJumpNumber(e.target.value);
                    setPage(1);
                  }}
                  placeholder={isAr ? 'رقم الحديث' : 'Hadith #'}
                  className="min-h-[44px] w-full rounded-xl border border-[#DAE3DE] bg-white px-3.5 text-sm tabular-nums text-[#111E19] focus:border-[#059669] focus:outline-none dark:border-[#1E352C] dark:bg-[#0D1B16] dark:text-[#ECF3F0]"
                />
              </div>
            </div>
          )}

          {/* Status & Count + Remove Downloaded */}
          {!loading && hadiths.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#506159] tabular-nums dark:text-[#93A79E]">
              <span>
                {isAr ? selectedBook.nameAr : selectedBook.nameEn} · {formatNumber(filtered.length)}{' '}
                {isAr ? 'حديث' : 'hadiths'}
                {activeMeta ? ` · ${formatBytes(activeMeta.byteSize)}` : ''}
              </span>
              <div className="flex items-center gap-3">
                <span>
                  {isAr ? 'صفحة' : 'Page'} {formatNumber(safePage)} / {formatNumber(totalPages)}
                </span>
                {!selectedBook.bundledCore && (
                  <button
                    type="button"
                    onClick={() => void handleDeleteDownloaded()}
                    className="inline-flex items-center gap-1 text-rose-600 hover:underline dark:text-rose-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>{isAr ? 'حذف النسخة' : 'Remove'}</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Hadith Content / Download Prompt */}
          {loading ? (
            <div className="rounded-2xl border border-[#DAE3DE] bg-white p-10 text-center text-sm text-[#506159] dark:border-[#1E352C] dark:bg-[#0D1B16] dark:text-[#93A79E]">
              {isAr ? 'جاري فتح الكتاب من قاعدة البيانات المحلية...' : 'Opening local Hadith collection...'}
            </div>
          ) : hadiths.length === 0 ? (
            <div className="rounded-2xl border border-[#DAE3DE] bg-white p-8 text-center dark:border-[#1E352C] dark:bg-[#0D1B16]">
              <h3 className="font-display text-lg font-bold text-[#111E19] dark:text-[#ECF3F0]">
                {isAr ? selectedBook.nameAr : selectedBook.nameEn}
              </h3>
              <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-[#506159] dark:text-[#93A79E]">
                {isAr
                  ? 'هذا الكتاب الكامل غير مدمج لتقليل حجم التطبيق الأولي. يمكنك تحميله مرة واحدة وحفظه للعمل بدون إنترنت بالكامل.'
                  : 'This full collection is excluded from the initial bundle to keep download size small. Download it once to read and search completely offline.'}
              </p>
              {error && <p className="mt-3 text-xs text-amber-700 dark:text-amber-400">{error}</p>}
              <div className="mt-5 flex justify-center gap-2">
                {downloading ? (
                  <button
                    type="button"
                    onClick={() => abortRef.current?.abort()}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#EDF2EF] px-5 text-sm font-semibold tabular-nums dark:bg-[#142720]"
                  >
                    <Loader2 className="h-4 w-4 animate-spin text-[#059669]" />
                    <span>{downloadPct !== null ? `${downloadPct}%` : '...'}</span>
                    <X className="h-4 w-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => void handleDownloadBook()}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#064E3B] px-5 text-sm font-semibold text-white hover:bg-[#059669] dark:bg-[#059669]"
                  >
                    <Download className="h-4 w-4" />
                    <span>{isAr ? 'تحميل وحفظ بدون إنترنت' : 'Download for Offline Reading'}</span>
                  </button>
                )}
              </div>
            </div>
          ) : pageItems.length === 0 ? (
            <p className="rounded-2xl border border-[#DAE3DE] bg-white p-10 text-center text-sm text-[#506159] dark:border-[#1E352C] dark:bg-[#0D1B16] dark:text-[#93A79E]">
              {isAr ? 'لا توجد أحاديث مطابقة لبحثك.' : 'No Hadiths match your filter.'}
            </p>
          ) : (
            <div className="space-y-3">
              {pageItems.map((h) => {
                const key = `${selectedBook.id}:${editionLang}:${h.hadithnumber}`;
                const saved = bookmarks.some((b) => b.key === key);
                const gradeText = h.grades?.[0]?.grade;
                return (
                  <article
                    key={h.key}
                    className="rounded-2xl border border-[#DAE3DE] bg-white p-5 sm:p-6 dark:border-[#1E352C] dark:bg-[#0D1B16]"
                  >
                    <p className="text-xs text-[#506159] tabular-nums dark:text-[#93A79E]">
                      {isAr ? selectedBook.nameAr : selectedBook.nameEn} · #{formatNumber(h.hadithnumber)}
                      {h.reference ? ` · ${isAr ? 'كتاب' : 'Book'} ${formatNumber(h.reference.book)}` : ''}
                      {gradeText && (
                        <>
                          <span className="mx-1.5 opacity-40" aria-hidden="true">·</span>
                          <span className="text-[#059669] dark:text-[#34D399]">{gradeText}</span>
                        </>
                      )}
                    </p>
                    <p
                      className={`mt-4 text-[#111E19] dark:text-[#ECF3F0] ${
                        editionLang === 'ara'
                          ? 'font-quran text-right text-lg leading-[2.1] sm:text-xl'
                          : 'text-sm leading-relaxed'
                      }`}
                      dir={editionLang === 'ara' ? 'rtl' : 'ltr'}
                    >
                      {h.text}
                    </p>
                    <div className="mt-4 flex items-center gap-2 border-t border-[#EDF2EF] pt-3.5 dark:border-[#1E352C]">
                      <button
                        type="button"
                        onClick={() => toggleBookmark(h)}
                        className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold transition-colors ${
                          saved
                            ? 'bg-[#EDF2EF] text-[#064E3B] dark:bg-[#142720] dark:text-[#34D399]'
                            : 'border border-[#DAE3DE] text-[#506159] dark:border-[#1E352C] dark:text-[#93A79E]'
                        }`}
                      >
                        <Bookmark className="h-3.5 w-3.5" fill={saved ? 'currentColor' : 'none'} />
                        <span>{saved ? (isAr ? 'محفوظ' : 'Saved') : isAr ? 'حفظ' : 'Save'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void handleCopy(
                            key,
                            `${h.text}\n(${isAr ? selectedBook.nameAr : selectedBook.nameEn} #${h.hadithnumber})`
                          )
                        }
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#DAE3DE] px-3.5 text-xs font-semibold text-[#506159] hover:bg-[#EDF2EF] dark:border-[#1E352C] dark:text-[#93A79E]"
                      >
                        <Copy className="h-3.5 w-3.5" />
                        <span>{copiedId === key ? (isAr ? 'تم النسخ' : 'Copied') : isAr ? 'نسخ' : 'Copy'}</span>
                      </button>
                    </div>
                  </article>
                );
              })}

              {/* Pagination */}
              <div className="flex items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => {
                    setPage((p) => Math.max(1, p - 1));
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="inline-flex min-h-[42px] items-center gap-1 rounded-xl border border-[#DAE3DE] bg-white px-4 text-xs font-semibold disabled:opacity-40 dark:border-[#1E352C] dark:bg-[#0D1B16]"
                >
                  <PrevIcon className="h-4 w-4" />
                  <span>{isAr ? 'السابق' : 'Previous'}</span>
                </button>
                <span className="text-xs font-semibold tabular-nums text-[#506159] dark:text-[#93A79E]">
                  {formatNumber(safePage)} / {formatNumber(totalPages)}
                </span>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => {
                    setPage((p) => Math.min(totalPages, p + 1));
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="inline-flex min-h-[42px] items-center gap-1 rounded-xl border border-[#DAE3DE] bg-white px-4 text-xs font-semibold disabled:opacity-40 dark:border-[#1E352C] dark:bg-[#0D1B16]"
                >
                  <span>{isAr ? 'التالي' : 'Next'}</span>
                  <NextIcon className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
