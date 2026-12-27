import type { Surah, TranslationMode, Verse } from '@/types/quran';

export const readingModes = {
  modern: 'Melayu Moden',
  classical: 'Melayu Klasik',
  arabic: 'Teks Arab',
} satisfies Record<TranslationMode, string>;

export const verseField = {
  modern: 'modernMalay',
  classical: 'classicalMalay',
  arabic: 'arabicText',
} as const;

// Existing starter records predate the Arabic field. Use their stable IDs, not their editable order.
const sampleArabic = new Map([
  ['surah-1:verse-1-1', 'بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ'],
  ['surah-1:verse-1-2', 'ٱلْحَمْدُ لِلَّهِ رَبِّ ٱلْعَـٰلَمِينَ'],
  ['surah-1:verse-1-3', 'ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ'],
  ['surah-1:verse-1-4', 'مَـٰلِكِ يَوْمِ ٱلدِّينِ'],
  ['surah-1:verse-1-5', 'إِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُ'],
  ['surah-1:verse-1-6', 'ٱهْدِنَا ٱلصِّرَٰطَ ٱلْمُسْتَقِيمَ'],
  ['surah-1:verse-1-7', 'صِرَٰطَ ٱلَّذِينَ أَنْعَمْتَ عَلَيْهِمْ غَيْرِ ٱلْمَغْضُوبِ عَلَيْهِمْ وَلَا ٱلضَّآلِّينَ'],
  ['surah-2:verse-2-1', 'الٓمٓ'],
  ['surah-2:verse-2-2', 'ذَٰلِكَ ٱلْكِتَـٰبُ لَا رَيْبَ ۛ فِيهِ ۛ هُدًۭى لِّلْمُتَّقِينَ'],
  ['surah-2:verse-2-3', 'ٱلَّذِينَ يُؤْمِنُونَ بِٱلْغَيْبِ وَيُقِيمُونَ ٱلصَّلَوٰةَ وَمِمَّا رَزَقْنَـٰهُمْ يُنفِقُونَ'],
]);

export function getVerseText(surahId: string, verse: Verse, mode: TranslationMode): string {
  if (mode === 'arabic') return verse.arabicText ?? sampleArabic.get(`${surahId}:${verse.id}`) ?? '';
  return verse[verseField[mode]];
}

export function formatVerseCopy(surah: Surah, mode: TranslationMode) {
  const verses = surah.verses.map(verse => ({ number: verse.number, text: getVerseText(surah.id, verse, mode) }))
    .filter(verse => verse.text.trim());
  const arabic = mode === 'arabic';
  const plainText = verses.map(verse => arabic ? `${verse.text} (${verse.number})` : `${verse.number} ${verse.text}`).join(' ');
  const escapeHtml = (text: string) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  const htmlVerses = verses.map(verse => {
    const number = `<sup>${verse.number}</sup>`;
    return arabic ? `${escapeHtml(verse.text)} ${number}` : `${number} ${escapeHtml(verse.text)}`;
  }).join(' ');
  const htmlText = `<html><body dir="${arabic ? 'rtl' : 'ltr'}" lang="${arabic ? 'ar' : 'ms'}" style="font-family: 'Times New Roman', serif; font-size: 12pt; line-height: 1.8;">${htmlVerses}</body></html>`;
  return { plainText, htmlText };
}
