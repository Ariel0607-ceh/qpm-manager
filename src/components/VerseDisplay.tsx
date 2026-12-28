import { useState } from 'react';
import { closestCenter, DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors } from '@dnd-kit/core';
import type { DragEndEvent } from '@dnd-kit/core';
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { AlignJustify, BookOpen, Check, Columns2, Copy, GripVertical, List, Minus, Pencil, Plus, SlidersHorizontal, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { comparisonOrder, formatLegacyArabicForHafs, formatVerseCopy, getVerseText, readingModes } from '@/lib/verse-text';
import { getMalaySurahName } from '@/lib/surah-names';
import type { Surah, TranslationMode, UserMode, Verse, ViewMode } from '@/types/quran';

interface VerseDisplayProps {
  surah: Surah | null;
  onShowExample?: () => void;
  translationMode: TranslationMode;
  viewMode: ViewMode;
  userMode: UserMode;
  onTranslationModeChange: (mode: TranslationMode) => void;
  onViewModeChange: (mode: ViewMode) => void;
  onAddVerse: (surahId: string, text: string, mode: TranslationMode) => Promise<boolean>;
  onUpdateVerse: (surahId: string, verseId: string, text: string, mode: TranslationMode) => Promise<boolean>;
  onDeleteVerse: (surahId: string, verseId: string) => Promise<boolean>;
  onReorderVerses: (surahId: string, verseIds: string[]) => void;
}

interface VerseRowProps {
  verse: Verse;
  text: string;
  arabic: boolean;
  edition?: Surah['arabicEdition'];
  admin: boolean;
  onEdit: () => void;
  onDelete: () => void;
}

function ArabicText({ text, edition }: { text: string; edition?: Surah['arabicEdition'] }) {
  if (edition !== 'kfgqpc-hafs-v3') return formatLegacyArabicForHafs(text);

  return text.split(/(\S+[\u06D6-\u06D8\u06DA\u06DB])(?=\s|$)/gu).map((part, index) => {
    if (index % 2 === 0) return part;

    const word = part.slice(0, -1);
    const sign = part.slice(-1);
    const wideSign = sign === '\u06D6' || sign === '\u06D7';
    const needsClearance = /[اأإآٱل\u064B\u064C\u08F0\u08F1]\p{Mark}*$/u.test(word);
    return <span key={index} className="waqf-word">
      {word}<span className="waqf-sign" data-wide={wideSign || undefined} data-clearance={needsClearance || undefined}>{`\u00A0${sign}`}</span>
    </span>;
  });
}

function VerseText({ text, arabic, edition }: { text: string; arabic: boolean; edition?: Surah['arabicEdition'] }) {
  return text.trim()
    ? <p className={arabic ? 'verse-text arabic-text' : 'verse-text'} dir={arabic ? 'rtl' : 'ltr'} lang={arabic ? 'ar' : 'ms'}>{arabic ? <ArabicText text={text} edition={edition} /> : text}</p>
    : <p className="verse-missing">{arabic ? 'Teks Arab belum ditambah.' : 'Terjemahan belum ditambah.'}</p>;
}

function VerseRow({ verse, text, arabic, edition, admin, onEdit, onDelete }: VerseRowProps) {
  const drag = useSortable({ id: verse.id, disabled: !admin });
  return (
    <li ref={drag.setNodeRef} className="verse-row" style={{ transform: CSS.Transform.toString(drag.transform), transition: drag.transition, opacity: drag.isDragging ? 0.55 : undefined }}>
      <span className="verse-number" aria-label={`Ayat ${verse.number}`}>{verse.number}</span>
      <VerseText text={text} arabic={arabic} edition={edition} />
      {admin && (
        <div className="verse-actions">
          <button type="button" className="qpm-icon" aria-label={`Susun ayat ${verse.number}`} ref={drag.setActivatorNodeRef} {...drag.attributes} {...drag.listeners}><GripVertical size={16} /></button>
          <button type="button" className="qpm-icon" aria-label={`Sunting ayat ${verse.number}`} onClick={onEdit}><Pencil size={15} /></button>
          <button type="button" className="qpm-icon danger" aria-label={`Padam ayat ${verse.number}`} onClick={onDelete}><Trash2 size={15} /></button>
        </div>
      )}
    </li>
  );
}

type ReadableVerse = { verse: Verse; text: string };

function AyahEnd({ number }: { number: number }) {
  return <span className="ayah-end" data-compact={number >= 100 || undefined} dir="ltr" aria-label={`Ayat ${number}`}>
    <svg viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <circle cx="24" cy="24" r="18.7" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="24" cy="24" r="15.4" stroke="currentColor" strokeWidth="0.8" opacity=".65" />
      <path d="M24 1.5 27.5 5 24 8.5 20.5 5ZM43 20.5 46.5 24 43 27.5 39.5 24ZM24 39.5 27.5 43 24 46.5 20.5 43ZM5 20.5 8.5 24 5 27.5 1.5 24Z" fill="currentColor" />
    </svg>
    <span aria-hidden="true">{number}</span>
  </span>;
}

function ContinuousReading({ verses, arabic, edition, alignment }: {
  verses: ReadableVerse[]; arabic: boolean; alignment: 'start' | 'center' | 'end' | 'justify';
  edition?: Surah['arabicEdition'];
}) {
  return <div className="continuous-reading">
    {verses.length
      ? <p className={arabic ? 'verse-text arabic-text' : 'verse-text'} dir={arabic ? 'rtl' : 'ltr'} lang={arabic ? 'ar' : 'ms'} style={{ textAlign: alignment, maxWidth: 'none' }}>
          {verses.map(({ verse, text }) => <span key={verse.id}>
            {arabic ? <><ArabicText text={text} edition={edition} /><AyahEnd number={verse.number} /></> : <><sup>{verse.number}</sup>{text}</>}{' '}
          </span>)}
        </p>
      : <p className="verse-missing">Belum ada teks dalam pilihan bacaan ini.</p>}
  </div>;
}

function ReadingTabs() {
  return <TabsList className="reading-tabs" aria-label="Bahasa bacaan">
    {(Object.keys(readingModes) as TranslationMode[]).map(mode => (
      <TabsTrigger key={mode} value={mode}>{readingModes[mode]}</TabsTrigger>
    ))}
  </TabsList>;
}

export function VerseDisplay({
  surah, translationMode, viewMode, userMode, onTranslationModeChange, onViewModeChange,
  onAddVerse, onUpdateVerse, onDeleteVerse, onReorderVerses, onShowExample,
}: VerseDisplayProps) {
  const [edit, setEdit] = useState<{ id: string | null; text: string; mode: TranslationMode } | null>(null);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [size, setSize] = useState(0);
  const [alignment, setAlignment] = useState<'start' | 'center' | 'end' | 'justify'>('start');
  const [compare, setCompare] = useState(false);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  const arabic = translationMode === 'arabic';
  const admin = userMode === 'admin';

  if (!surah) {
    return <section id="bacaan" className="reader" aria-labelledby="empty-reader-title">
      <div className="reader-heading"><h2 id="empty-reader-title">Bacaan</h2></div>
      <Tabs value={translationMode} onValueChange={value => onTranslationModeChange(value as TranslationMode)}>
        <div className="reader-toolbar"><ReadingTabs /></div>
        <TabsContent value={translationMode} className="reading-panel">
          <div className="reader-empty"><BookOpen aria-hidden="true" /><h2>{onShowExample ? 'Tiada surah' : 'Pilih surah'}</h2>
            <p>{onShowExample ? 'Koleksi ini belum mempunyai surah.' : 'Buka senarai surah untuk mula membaca.'}</p>
            {onShowExample && <button type="button" className="qpm-button" onClick={onShowExample}>Lihat contoh bacaan</button>}
          </div>
        </TabsContent>
      </Tabs>
    </section>;
  }

  const verses = surah.verses;
  const malayName = getMalaySurahName(surah);
  const readable = verses.map(verse => ({ verse, text: getVerseText(surah.id, verse, translationMode) }));
  const nonempty = readable.filter(({ text }) => text.trim());
  const comparison = compare ? comparisonOrder.map(mode => ({
    mode,
    verses: verses.map(verse => ({ verse, text: getVerseText(surah.id, verse, mode) })),
  })) : null;
  const canCopy = comparison ? comparison.some(section => section.verses.some(({ text }) => text.trim())) : nonempty.length > 0;

  async function copy() {
    if (!surah) return;
    const { plainText, htmlText } = formatVerseCopy(surah, compare ? comparisonOrder : [translationMode]);
    if (!plainText) return;
    try {
      try {
        await navigator.clipboard.write([new ClipboardItem({
          'text/plain': new Blob([plainText], { type: 'text/plain' }),
          'text/html': new Blob([htmlText], { type: 'text/html' }),
        })]);
      } catch {
        await navigator.clipboard.writeText(plainText);
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error('Teks tidak dapat disalin.');
    }
  }

  async function submit() {
    if (!surah || !edit?.text.trim() || saving) return;
    setSaving(true);
    try {
      const saved = edit.id
        ? await onUpdateVerse(surah.id, edit.id, edit.text.trim(), edit.mode)
        : await onAddVerse(surah.id, edit.text.trim(), edit.mode);
      if (saved) {
        setEdit(null);
        toast.success('Ayat disimpan');
      }
    } finally {
      setSaving(false);
    }
  }

  function reorder({ active, over }: DragEndEvent) {
    if (!surah || !over || !admin || active.id === over.id) return;
    const from = verses.findIndex(verse => verse.id === active.id);
    const to = verses.findIndex(verse => verse.id === over.id);
    if (from >= 0 && to >= 0) onReorderVerses(surah.id, arrayMove(verses, from, to).map(verse => verse.id));
  }

  return (
    <section id="bacaan" className="reader" aria-labelledby="active-surah" data-arabic-edition={surah.arabicEdition}>
      <div className="reader-heading">
        <div>
          <p className="reader-meta">Surah {surah.number} <span aria-hidden="true">/</span> {verses.length} ayat</p>
          <h2 id="active-surah">{surah.nameMalay}</h2>
          {malayName && <p className="reader-malay-name">{malayName}</p>}
        </div>
        <p className="reader-arabic-name" lang={/\p{Script=Arabic}/u.test(surah.nameArabicRumi) ? 'ar' : 'ms'} dir="auto">{surah.nameArabicRumi}</p>
      </div>

      <Tabs value={translationMode} onValueChange={value => {
        setCompare(false);
        onTranslationModeChange(value as TranslationMode);
      }}>
      <div className="reader-toolbar"><ReadingTabs />
        <div className="reader-tools" aria-label="Alat bacaan">
          <button type="button" className="qpm-button small" aria-pressed={compare} onClick={() => setCompare(value => !value)}><Columns2 size={16} />Banding</button>
          <button type="button" className="qpm-button small" disabled={!canCopy} onClick={copy}>{copied ? <Check size={15} /> : <Copy size={15} />}{copied ? 'Disalin' : 'Salin'}</button>
          <Dialog>
            <DialogTrigger asChild><button type="button" className="qpm-button small"><SlidersHorizontal size={16} />Paparan</button></DialogTrigger>
            <DialogContent className="qpm-dialog" aria-describedby={undefined}>
              <DialogHeader><DialogTitle>Paparan bacaan</DialogTitle></DialogHeader>
              <div className="view-settings">
                <div className="view-options" role="group" aria-label="Paparan ayat">
                  <button type="button" className="qpm-button" aria-pressed={viewMode === 'block'} onClick={() => onViewModeChange('block')}><List size={17} />Ayat demi ayat</button>
                  <button type="button" className="qpm-button" aria-pressed={viewMode === 'continuous'} onClick={() => onViewModeChange('continuous')}><AlignJustify size={17} />Berterusan</button>
                </div>
                <div className="view-options" role="group" aria-label="Saiz teks">
                  <button type="button" className="qpm-icon" aria-label="Kecilkan teks" disabled={size <= -2} onClick={() => setSize(value => value - 1)}><Minus size={17} /></button>
                  <span>Saiz teks</span>
                  <button type="button" className="qpm-icon" aria-label="Besarkan teks" disabled={size >= 5} onClick={() => setSize(value => value + 1)}><Plus size={17} /></button>
                </div>
                {viewMode === 'continuous' && <select className="qpm-button" aria-label="Jajaran teks" value={alignment}
                  onChange={event => setAlignment(event.target.value as typeof alignment)}>
                  <option value="start">Jajar mula</option><option value="center">Tengah</option>
                  <option value="end">Jajar akhir</option><option value="justify">Rata penuh</option>
                </select>}
              </div>
            </DialogContent>
          </Dialog>
          {admin && !compare && <button type="button" className="qpm-button primary small" onClick={() => setEdit({ id: null, text: '', mode: translationMode })}><Plus size={15} />Tambah ayat</button>}
        </div>
      </div>

      <TabsContent value={translationMode} className="reading-panel">
      {!verses.length
        ? <p className="reader-empty compact">Belum ada ayat untuk surah ini.</p>
        : <div style={{ '--reading-step': size } as React.CSSProperties}>
          {comparison ? <div className="comparison" aria-label="Perbandingan teks surah">
            {comparison.map(({ mode, verses: sectionVerses }) => <section className="comparison-section" key={mode}>
              <h3>{readingModes[mode]}</h3>
              {mode === 'arabic' && surah.bismillah && <p className="reader-bismillah arabic-text" dir="rtl" lang="ar">{surah.bismillah}</p>}
              {viewMode === 'continuous'
                ? <ContinuousReading verses={sectionVerses.filter(({ text }) => text.trim())} arabic={mode === 'arabic'} edition={surah.arabicEdition} alignment={alignment} />
                : <ol className="verse-list">
                    {sectionVerses.map(({ verse, text }) => <li className="verse-row" key={verse.id}>
                      <span className="verse-number" aria-label={`Ayat ${verse.number}`}>{verse.number}</span>
                      <VerseText text={text} arabic={mode === 'arabic'} edition={surah.arabicEdition} />
                    </li>)}
                  </ol>}
            </section>)}
          </div> : <>
          {arabic && surah.bismillah && <p className="reader-bismillah arabic-text" dir="rtl" lang="ar">{surah.bismillah}</p>}
          {viewMode === 'continuous'
            ? <ContinuousReading verses={nonempty} arabic={arabic} edition={surah.arabicEdition} alignment={alignment} />
            : <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={reorder}>
                <SortableContext items={verses.map(verse => verse.id)} strategy={verticalListSortingStrategy}>
                  <ol className="verse-list">
                    {readable.map(({ verse, text }) => (
                      <VerseRow key={verse.id} verse={verse} text={text} arabic={arabic} edition={surah.arabicEdition} admin={admin}
                        onEdit={() => setEdit({ id: verse.id, text, mode: translationMode })}
                        onDelete={async () => {
                          if (window.confirm(`Padam ayat ${verse.number} bagi surah ini?`) && await onDeleteVerse(surah.id, verse.id)) toast.success('Ayat dipadam');
                        }} />
                    ))}
                  </ol>
                </SortableContext>
              </DndContext>}
          </>}
        </div>}
      </TabsContent>
      </Tabs>

      <Dialog open={Boolean(edit)} onOpenChange={open => { if (!open && !saving) setEdit(null); }}>
        <DialogContent className="qpm-dialog" data-arabic-edition={surah.arabicEdition}>
          <DialogHeader><DialogTitle>{edit?.id ? 'Sunting ayat' : 'Tambah ayat'}</DialogTitle></DialogHeader>
          {edit && <form className="qpm-form" onSubmit={event => { event.preventDefault(); void submit(); }}>
            <label htmlFor="verse-input">{readingModes[edit.mode]}</label>
            <textarea id="verse-input" className={edit.mode === 'arabic' ? 'arabic-text' : undefined} rows={5}
              dir={edit.mode === 'arabic' ? 'rtl' : 'ltr'} lang={edit.mode === 'arabic' ? 'ar' : 'ms'}
              value={edit.text} onChange={event => setEdit({ ...edit, text: event.target.value })} />
            <button type="submit" className="qpm-button primary" disabled={saving || !edit.text.trim()}>{saving ? 'Menyimpan…' : 'Simpan ayat'}</button>
          </form>}
        </DialogContent>
      </Dialog>
    </section>
  );
}
