import { useLayoutEffect, useRef } from 'react';
import { tajweedColors } from '@/lib/tajweed';
import type { TajweedSpan } from '@/lib/tajweed';

function formatForHafs(text: string) {
  // Hafs uses a single vowel with the small meem for iqlab. The substitutions
  // preserve code-point offsets for tajwid and apply only to the displayed text.
  return text
    .replace(/\u064B(?=\u06E2)/g, '\u064E')
    .replace(/\u064C(?=\u06E2)/g, '\u064F')
    // Keep Tanzil's space and its combining waqf mark with the preceding word.
    .replace(/ (?=[\u06D6-\u06DC])/g, '\u00A0');
}

export function ArabicText({ text, spans }: { text: string; spans?: TajweedSpan[] }) {
  const verse = useRef<HTMLSpanElement>(null);
  const displayText = formatForHafs(text);

  useLayoutEffect(() => {
    const node = verse.current?.firstChild;
    const registry = globalThis.CSS?.highlights;
    if (!node || !spans?.length || !registry || typeof Highlight !== 'function') return;

    // Paint the ranges without splitting the text node, so the browser can
    // shape the Arabic letters and their combining marks in one run.
    const offsets = [0];
    let offset = 0;
    for (const character of displayText) {
      offset += character.length;
      offsets.push(offset);
    }

    const ranges: { name: string; highlight: Highlight; range: Range }[] = [];
    for (const [start, end, rule] of spans) {
      const color = tajweedColors[rule];
      if (!color || offsets[start] === undefined || offsets[end] === undefined || start >= end) continue;
      const name = `qpm-tajweed-${color}`;
      const highlight = registry.get(name) ?? new Highlight();
      const range = node.ownerDocument!.createRange();
      range.setStart(node, offsets[start]);
      range.setEnd(node, offsets[end]);
      highlight.add(range);
      if (!registry.has(name)) registry.set(name, highlight);
      ranges.push({ name, highlight, range });
    }

    return () => {
      for (const { name, highlight, range } of ranges) {
        highlight.delete(range);
        if (highlight.size === 0) registry.delete(name);
      }
    };
  }, [displayText, spans]);

  return <span ref={verse}>{displayText}</span>;
}
