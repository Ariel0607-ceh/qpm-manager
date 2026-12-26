import { useState, useEffect, useCallback, useRef } from 'react';
import { toast } from 'sonner';
import type { AppState, Surah } from '@/types/quran';
import { STORAGE_KEY, getInitialState } from '@/types/quran';
import { sessionSnapshotSchema, snapshotSchema, surahRecords } from '@/lib/records';

const preferencesKey = 'qpm-preferences';

function initialState(): AppState {
  const defaults = getInitialState();
  try {
    const saved = JSON.parse(localStorage.getItem(preferencesKey) ?? localStorage.getItem(STORAGE_KEY) ?? '{}');
    return {
      ...defaults,
      selectedSurahId: typeof saved?.selectedSurahId === 'string' ? saved.selectedSurahId : defaults.selectedSurahId,
      translationMode: saved?.translationMode === 'classical' ? 'classical' : 'modern',
      viewMode: saved?.viewMode === 'continuous' ? 'continuous' : 'block',
      sidebarOpen: saved?.sidebarOpen !== false,
    };
  } catch {
    return defaults;
  }
}

export function readBrowserRecords() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
    const validated = surahRecords.safeParse(saved?.surahs);
    return validated.success ? validated.data : null;
  } catch {
    return null;
  }
}

export function useQpmRecords() {
  const [state, setState] = useState(initialState);
  const [isLoaded, setIsLoaded] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const snapshot = useRef<{ surahs: Surah[]; revision: number } | null>(null);
  const queue = useRef(Promise.resolve());

  const applySnapshot = useCallback((data: { surahs: Surah[]; revision: number; isAdmin?: boolean }, selection?: string | null) => {
    snapshot.current = data;
    setState(prev => ({
      ...prev,
      surahs: data.surahs,
      selectedSurahId: selection ?? (data.surahs.some(s => s.id === prev.selectedSurahId)
        ? prev.selectedSurahId : data.surahs[0]?.id ?? null),
      userMode: data.isAdmin === undefined ? prev.userMode : data.isAdmin ? 'admin' : 'user',
    }));
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch('/api/qpm', { signal: controller.signal });
        if (!response.ok) throw new Error('Records unavailable');
        const data = sessionSnapshotSchema.parse(await response.json());
        if (!controller.signal.aborted) applySnapshot(data);
      } catch {
        if (!controller.signal.aborted) setLoadError(true);
      } finally {
        if (!controller.signal.aborted) setIsLoaded(true);
      }
    }
    void load();
    return () => controller.abort();
  }, [applySnapshot]);

  const { selectedSurahId, translationMode, viewMode, sidebarOpen } = state;
  useEffect(() => {
    try {
      localStorage.setItem(preferencesKey, JSON.stringify({ selectedSurahId, translationMode, viewMode, sidebarOpen }));
    } catch {
      // The reader also works in browsers that disable local storage.
    }
  }, [selectedSurahId, translationMode, viewMode, sidebarOpen]);

  const login = useCallback(async (username: string, password: string) => {
    const response = await fetch('/api/qpm', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });
    if (response.status === 401) return false;
    if (!response.ok) throw new Error('Sign-in unavailable');
    applySnapshot(sessionSnapshotSchema.parse(await response.json()));
    setLoadError(false);
    return true;
  }, [applySnapshot]);

  const logout = useCallback(async () => {
    await queue.current;
    const response = await fetch('/api/qpm', { method: 'DELETE' });
    if (!response.ok) throw new Error('Sign-out unavailable');
    setState(prev => ({ ...prev, userMode: 'user' }));
  }, []);

  const saveRecords = useCallback((update: (prev: AppState) => AppState) => {
    const save = queue.current.then(async () => {
      const current = snapshot.current;
      if (!current) return false;
      try {
        const next = update({ ...getInitialState(), surahs: current.surahs, selectedSurahId: null });
        const response = await fetch('/api/qpm', {
          method: 'PUT', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ revision: current.revision, surahs: next.surahs }),
        });
        if (response.status === 409) {
          toast.error('Data berubah dalam sesi lain. Muat semula halaman sebelum mencuba lagi.');
          return false;
        }
        if (response.status === 401) {
          setState(prev => ({ ...prev, userMode: 'user' }));
          toast.error('Sesi tamat. Sila log masuk semula.');
          return false;
        }
        if (!response.ok) throw new Error('Save failed');
        applySnapshot(snapshotSchema.parse(await response.json()), next.selectedSurahId);
        return true;
      } catch {
        toast.error('Gagal menyimpan ke pangkalan data. Sila cuba lagi.');
        return false;
      }
    });
    queue.current = save.then(() => {});
    return save;
  }, [applySnapshot]);

  const setSelectedSurahId = useCallback((id: string | null) => {
    setState(prev => ({ ...prev, selectedSurahId: id }));
  }, []);

  const setTranslationMode = useCallback((mode: 'modern' | 'classical') => {
    setState(prev => ({ ...prev, translationMode: mode }));
  }, []);

  const setViewMode = useCallback((mode: 'block' | 'continuous') => {
    setState(prev => ({ ...prev, viewMode: mode }));
  }, []);

  const toggleSidebar = useCallback(() => {
    setState(prev => ({ ...prev, sidebarOpen: !prev.sidebarOpen }));
  }, []);

  // CRUD Operations for Surahs
  const addSurah = useCallback((nameMalay: string, nameArabicRumi: string) => {
    const id = `surah-${crypto.randomUUID()}`;
    const now = Date.now();
    return saveRecords(prev => ({
      ...prev,
      surahs: [...prev.surahs, {
        id, nameMalay, nameArabicRumi, number: prev.surahs.length + 1,
        verses: [], createdAt: now, updatedAt: now,
      }],
      selectedSurahId: id,
    }));
  }, [saveRecords]);

  const updateSurah = useCallback((id: string, nameMalay: string, nameArabicRumi: string) => {
    return saveRecords(prev => ({
      ...prev,
      surahs: prev.surahs.map(s =>
        s.id === id ? { ...s, nameMalay, nameArabicRumi, updatedAt: Date.now() } : s
      )
    }));
  }, [saveRecords]);

  const deleteSurah = useCallback((id: string) => {
    return saveRecords(prev => {
      const filtered = prev.surahs.filter(s => s.id !== id);
      // Renumber surahs
      const renumbered = filtered.map((s, idx) => ({ ...s, number: idx + 1 }));
      return {
        ...prev,
        surahs: renumbered,
        selectedSurahId: renumbered.length > 0 ? renumbered[0].id : null
      };
    });
  }, [saveRecords]);

  // Reorder Surahs
  const reorderSurahs = useCallback((surahIds: string[]) => {
    return saveRecords(prev => {
      const position = new Map(surahIds.map((id, index) => [id, index]));
      const reordered = [...prev.surahs]
        .sort((a, b) => (position.get(a.id) ?? Infinity) - (position.get(b.id) ?? Infinity))
        .map((s, idx) => ({ ...s, number: idx + 1 }));
      return {
        ...prev,
        surahs: reordered
      };
    });
  }, [saveRecords]);

  // CRUD Operations for Verses
  const addVerse = useCallback((surahId: string, text: string, mode: 'modern' | 'classical') => {
    return saveRecords(prev => ({
      ...prev,
      surahs: prev.surahs.map(s => {
        if (s.id !== surahId) return s;
        const newVerse = {
          id: `verse-${crypto.randomUUID()}`,
          number: s.verses.length + 1,
          modernMalay: mode === 'modern' ? text : 'Tiada terjemahan',
          classicalMalay: mode === 'classical' ? text : 'Tiada terjemahan'
        };
        return {
          ...s,
          verses: [...s.verses, newVerse],
          updatedAt: Date.now()
        };
      })
    }));
  }, [saveRecords]);

  const updateVerse = useCallback((surahId: string, verseId: string, text: string, mode: 'modern' | 'classical') => {
    return saveRecords(prev => ({
      ...prev,
      surahs: prev.surahs.map(s => {
        if (s.id !== surahId) return s;
        return {
          ...s,
          verses: s.verses.map(v =>
            v.id === verseId
              ? {
                  ...v,
                  modernMalay: mode === 'modern' ? text : v.modernMalay,
                  classicalMalay: mode === 'classical' ? text : v.classicalMalay
                }
              : v
          ),
          updatedAt: Date.now()
        };
      })
    }));
  }, [saveRecords]);

  const deleteVerse = useCallback((surahId: string, verseId: string) => {
    return saveRecords(prev => ({
      ...prev,
      surahs: prev.surahs.map(s => {
        if (s.id !== surahId) return s;
        const filtered = s.verses.filter(v => v.id !== verseId);
        // Renumber verses
        const renumbered = filtered.map((v, idx) => ({ ...v, number: idx + 1 }));
        return {
          ...s,
          verses: renumbered,
          updatedAt: Date.now()
        };
      })
    }));
  }, [saveRecords]);

  // Reorder Verses
  const reorderVerses = useCallback((surahId: string, verseIds: string[]) => {
    return saveRecords(prev => ({
      ...prev,
      surahs: prev.surahs.map(s => {
        if (s.id !== surahId) return s;
        const position = new Map(verseIds.map((id, index) => [id, index]));
        const reordered = [...s.verses]
          .sort((a, b) => (position.get(a.id) ?? Infinity) - (position.get(b.id) ?? Infinity))
          .map((v, idx) => ({ ...v, number: idx + 1 }));
        return {
          ...s,
          verses: reordered,
          updatedAt: Date.now()
        };
      })
    }));
  }, [saveRecords]);

  const getSelectedSurah = useCallback(() => {
    return state.surahs.find(s => s.id === state.selectedSurahId) || null;
  }, [state.surahs, state.selectedSurahId]);

  const copyAllVerses = useCallback((surahId: string, mode: 'modern' | 'classical'): { plainText: string; htmlText: string } => {
    const surah = state.surahs.find(s => s.id === surahId);
    if (!surah) return { plainText: '', htmlText: '' };

    // Plain text version (for fallback)
    const plainText = surah.verses
      .map(v => {
        const text = mode === 'modern' ? v.modernMalay : v.classicalMalay;
        return `${v.number} ${text}`;
      })
      .join(' ');

    // HTML version with proper superscript tags for Word
    const htmlVerses = surah.verses
      .map(v => {
        const text = mode === 'modern' ? v.modernMalay : v.classicalMalay;
        return `<sup style="font-size: 0.75em; vertical-align: super; color: #d4af37;">${v.number}</sup> ${text}`;
      })
      .join(' ');

    const htmlText = `<html><body style="font-family: 'Times New Roman', serif; font-size: 12pt; line-height: 1.8;">${htmlVerses}</body></html>`;

    return { plainText, htmlText };
  }, [state.surahs]);

  const exportData = useCallback(() => {
    return JSON.stringify(state.surahs, null, 2);
  }, [state.surahs]);

  const importData = useCallback(async (jsonString: string) => {
    let raw: unknown;
    try {
      raw = JSON.parse(jsonString);
    } catch {
      return 'invalid';
    }
    const parsed = surahRecords.safeParse(raw);
    if (!parsed.success) return 'invalid';
    return await saveRecords(prev => ({ ...prev, surahs: parsed.data, selectedSurahId: parsed.data[0]?.id ?? null }))
      ? 'saved' : 'failed';
  }, [saveRecords]);

  const clearData = useCallback(() => saveRecords(prev => ({ ...prev, surahs: [], selectedSurahId: null })), [saveRecords]);

  return {
    state,
    isLoaded,
    loadError,
    login,
    logout,
    setSelectedSurahId,
    setTranslationMode,
    setViewMode,
    toggleSidebar,
    addSurah,
    updateSurah,
    deleteSurah,
    reorderSurahs,
    addVerse,
    updateVerse,
    deleteVerse,
    reorderVerses,
    getSelectedSurah,
    copyAllVerses,
    exportData,
    importData,
    clearData,
  };
}
