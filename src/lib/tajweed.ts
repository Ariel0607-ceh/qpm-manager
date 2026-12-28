import { useEffect, useState } from 'react';

export type TajweedSpan = [start: number, end: number, rule: string];
type TajweedVerse = { text: string; spans: TajweedSpan[] };
type TajweedChapter = Record<string, TajweedVerse>;

export const tajweedColors: Record<string, string> = {
  hamzat_wasl: 'silent', lam_shamsiyyah: 'silent', silent: 'silent',
  ghunnah: 'nasal', idghaam_ghunnah: 'nasal', idghaam_no_ghunnah: 'nasal',
  idghaam_shafawi: 'nasal', idghaam_mutajanisayn: 'nasal', idghaam_mutaqaribayn: 'nasal',
  ikhfa: 'purple', ikhfa_shafawi: 'purple', iqlab: 'orange', qalqalah: 'blue',
  madd_2: 'madd', madd_246: 'madd', madd_6: 'madd', madd_munfasil: 'madd', madd_muttasil: 'madd',
};

export function useTajweed(surahId: string | undefined, enabled: boolean) {
  const chapter = enabled ? surahId?.match(/^quran-uthmani-(\d{1,3})$/)?.[1] : undefined;
  const [loaded, setLoaded] = useState<{ chapter: string; verses: TajweedChapter } | null>(null);

  useEffect(() => {
    if (!chapter) return;
    const controller = new AbortController();
    void fetch(`/tajweed/${chapter}.json`, { signal: controller.signal })
      .then(response => {
        if (!response.ok) throw new Error('Tajweed unavailable');
        return response.json() as Promise<{ verses: TajweedChapter }>;
      })
      .then(data => { if (!controller.signal.aborted) setLoaded({ chapter, verses: data.verses }); })
      .catch(() => {});
    return () => controller.abort();
  }, [chapter]);

  return (verseId: string, text: string) => {
    if (loaded?.chapter !== chapter) return undefined;
    const verse = loaded?.verses[verseId];
    return verse?.text === text ? verse.spans : undefined;
  };
}
