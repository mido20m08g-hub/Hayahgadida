import { useCallback, useEffect, useState } from 'react';
import {
  getAllPackMeta,
  getOfflinePrefs,
  getStorageSummary,
  listAudioBlobMeta,
  saveOfflinePrefs,
} from './db';
import { ensureOfflineSeeded } from './seed';
import { applyContentUpdate, checkForContentUpdates } from './contentSync';
import type {
  AudioBlobMeta,
  AvailableUpdate,
  ContentPackMeta,
  OfflinePrefs,
  StorageSummary,
} from './types';

export function useOfflineLibrary() {
  const [ready, setReady] = useState(false);
  const [bootError, setBootError] = useState<string | null>(null);
  const [packs, setPacks] = useState<ContentPackMeta[]>([]);
  const [audios, setAudios] = useState<AudioBlobMeta[]>([]);
  const [storage, setStorage] = useState<StorageSummary>({
    totalAudioBytes: 0,
    audioCount: 0,
    totalPackBytes: 0,
    browserUsageBytes: null,
    browserQuotaBytes: null,
  });
  const [prefs, setPrefs] = useState<OfflinePrefs>({
    autoUpdate: false,
    selectedReciterId: 'ar.alafasy',
    selectedAdhanId: 'makkah',
  });
  const [updates, setUpdates] = useState<AvailableUpdate[]>([]);
  const [checkingUpdates, setCheckingUpdates] = useState(false);
  const [updateError, setUpdateError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const [nextPacks, nextAudios, nextStorage, nextPrefs] = await Promise.all([
      getAllPackMeta(),
      listAudioBlobMeta(),
      getStorageSummary(),
      getOfflinePrefs(),
    ]);
    setPacks(nextPacks);
    setAudios(nextAudios);
    setStorage(nextStorage);
    setPrefs(nextPrefs);
  }, []);

  const checkUpdates = useCallback(async () => {
    setCheckingUpdates(true);
    setUpdateError(null);
    try {
      const res = await checkForContentUpdates();
      setUpdates(res.updates);
      const nextPrefs = await getOfflinePrefs();
      setPrefs(nextPrefs);

      if (nextPrefs.autoUpdate && res.updates.length > 0 && !res.offline) {
        for (const u of res.updates) {
          try {
            await applyContentUpdate(u);
          } catch {
            // Preserve valid local content if an automatic background update fails
          }
        }
        await refresh();
        const recheck = await checkForContentUpdates();
        setUpdates(recheck.updates);
      }
    } catch (err) {
      setUpdateError(err instanceof Error ? err.message : 'Update check failed');
    } finally {
      setCheckingUpdates(false);
    }
  }, [refresh]);

  useEffect(() => {
    let active = true;
    ensureOfflineSeeded()
      .then(async () => {
        if (!active) return;
        await refresh();
        setReady(true);
        if (typeof navigator !== 'undefined' && navigator.onLine) {
          void checkUpdates();
        }
      })
      .catch((err) => {
        if (!active) return;
        setBootError(err instanceof Error ? err.message : 'Offline database error');
        setReady(true);
      });

    const onOnline = () => {
      void checkUpdates();
    };
    window.addEventListener('online', onOnline);
    return () => {
      active = false;
      window.removeEventListener('online', onOnline);
    };
  }, [refresh, checkUpdates]);

  const updatePrefs = useCallback(async (patch: Partial<OfflinePrefs>) => {
    const next = await saveOfflinePrefs(patch);
    setPrefs(next);
  }, []);

  return {
    ready,
    bootError,
    packs,
    audios,
    storage,
    prefs,
    updates,
    checkingUpdates,
    updateError,
    refresh,
    checkUpdates,
    updatePrefs,
  };
}
