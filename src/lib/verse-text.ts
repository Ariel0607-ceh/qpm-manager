import type { Surah, TranslationMode, Verse } from '@/types/quran';

export const readingModes = {
  modern: 'Melayu Moden',
  classical: 'Melayu Klasik',
  arabic: 'Teks Arab',
} satisfies Record<TranslationMode, string>;

export const comparisonOrder = ['arabic', 'modern', 'classical'] as const;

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

export function formatArabicForHafs(text: string, edition: Surah['arabicEdition']) {
  if (edition === 'kfgqpc-hafs-v3') {
    // Give the waqf jim its own space at the end of the word without letting it wrap alone.
    return text.replace(/(\S)\u06DA(?=\s|$)/gu, '$1\u00A0\u06DA');
  }
  // Adapt legacy Tanzil records to the older Hafs web font.
  return text
    .replace(/\u064B(?=\u06E2)/g, '\u064E')
    .replace(/\u064C(?=\u06E2)/g, '\u064F')
    // Keep Tanzil's space and its combining waqf mark with the preceding word.
    .replace(/ (?=[\u06D6-\u06DC])/g, '\u00A0');
}

export function formatVerseCopy(surah: Surah, modes: readonly TranslationMode[]) {
  const escapeHtml = (text: string) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  const sections = modes.map(mode => {
    const verses = surah.verses.map(verse => ({ number: verse.number, text: getVerseText(surah.id, verse, mode) }))
      .filter(verse => verse.text.trim());
    const arabic = mode === 'arabic';
    const heading = modes.length > 1 ? readingModes[mode] : '';
    const text = verses.map(verse => arabic ? `${verse.text} (${verse.number})` : `${verse.number} ${verse.text}`).join(' ');
    const html = verses.map(verse => {
      const number = `<sup>${verse.number}</sup>`;
      return arabic ? `${escapeHtml(verse.text)} ${number}` : `${number} ${escapeHtml(verse.text)}`;
    }).join(' ');
    return {
      plain: text && [heading, text].filter(Boolean).join('\n'),
      html: html && `${heading ? `<h2>${heading}</h2>` : ''}<p dir="${arabic ? 'rtl' : 'ltr'}" lang="${arabic ? 'ar' : 'ms'}">${html}</p>`,
    };
  });
  const plainText = sections.map(section => section.plain).filter(Boolean).join('\n\n');
  const htmlText = `<html><body style="font-family: 'Times New Roman', serif; font-size: 12pt; line-height: 1.8;">${sections.map(section => section.html).join('')}</body></html>`;
  return { plainText, htmlText };
}
