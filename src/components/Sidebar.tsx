import { useRef, useState } from 'react';
import { closestCenter, DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors } from '@dnd-kit/core';
import type { DragEndEvent } from '@dnd-kit/core';
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { BookOpen, GripVertical, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { getMalaySurahName } from '@/lib/surah-names';
import type { Surah, UserMode } from '@/types/quran';

interface SidebarProps {
  surahs: Surah[];
  selectedSurahId: string | null;
  isMobile: boolean;
  desktopOpen: boolean;
  mobileOpen: boolean;
  userMode: UserMode;
  onCloseMobile: () => void;
  onSelectSurah: (id: string) => void;
  onAddSurah: (name: string, arabic: string, meaning?: string) => Promise<boolean>;
  onUpdateSurah: (id: string, name: string, arabic: string, meaning?: string) => Promise<boolean>;
  onDeleteSurah: (id: string) => Promise<boolean>;
  onReorderSurahs: (ids: string[]) => void;
}

function SurahRow({ surah, selected, sort, admin, select, edit, remove }: {
  surah: Surah; selected: boolean; sort: boolean; admin: boolean;
  select: () => void; edit: () => void; remove: () => void;
}) {
  const item = useSortable({ id: surah.id, disabled: !sort });
  const meaning = getMalaySurahName(surah);
  return (
    <li ref={item.setNodeRef} className={selected ? 'surah-item selected' : 'surah-item'}
      style={{ transform: CSS.Transform.toString(item.transform), transition: item.transition, opacity: item.isDragging ? 0.55 : undefined }}>
      <button className="surah-link" type="button" aria-current={selected ? 'true' : undefined} onClick={select}>
        <span className="surah-number">{surah.number}</span>
        <span className="surah-link-text"><strong>{surah.nameMalay}</strong>{meaning && <span>{meaning}</span>}<span>{surah.verses.length} ayat</span></span>
        <span className="surah-local-name" lang={/\p{Script=Arabic}/u.test(surah.nameArabicRumi) ? 'ar' : 'ms'} dir="auto">{surah.nameArabicRumi}</span>
      </button>
      {admin && <div className="surah-actions">
        {sort && <button type="button" className="qpm-icon" ref={item.setActivatorNodeRef} {...item.attributes} {...item.listeners} aria-label={`Susun ${surah.nameMalay}`}><GripVertical size={15} /></button>}
        <button type="button" className="qpm-icon" aria-label={`Sunting ${surah.nameMalay}`} onClick={edit}><Pencil size={14} /></button>
        <button type="button" className="qpm-icon danger" aria-label={`Padam ${surah.nameMalay}`} onClick={remove}><Trash2 size={14} /></button>
      </div>}
    </li>
  );
}

export function Sidebar({
  surahs, selectedSurahId, isMobile, desktopOpen, mobileOpen, userMode, onCloseMobile, onSelectSurah,
  onAddSurah, onUpdateSurah, onDeleteSurah, onReorderSurahs,
}: SidebarProps) {
  const [search, setSearch] = useState('');
  const [edit, setEdit] = useState<{ id: string | null; name: string; arabic: string; meaning: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const sheetTitle = useRef<HTMLHeadingElement>(null);
  const term = search.trim().toLocaleLowerCase();
  const visible = surahs.filter(surah => [surah.nameMalay, surah.nameArabicRumi, getMalaySurahName(surah) ?? '', String(surah.number)]
    .some(text => text.toLocaleLowerCase().includes(term)));
  const admin = userMode === 'admin';
  const sort = admin && !term;
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));

  function reorder({ active, over }: DragEndEvent) {
    if (!sort || !over || active.id === over.id) return;
    const from = surahs.findIndex(surah => surah.id === active.id);
    const to = surahs.findIndex(surah => surah.id === over.id);
    if (from >= 0 && to >= 0) onReorderSurahs(arrayMove(surahs, from, to).map(surah => surah.id));
  }

  const index = <>
      <label className="surah-search">
        <Search size={17} aria-hidden="true" />
        <input type="search" placeholder="Cari surah…" aria-label="Cari surah" value={search} onChange={event => setSearch(event.target.value)} />
      </label>
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={reorder}>
        <SortableContext items={visible.map(surah => surah.id)} strategy={verticalListSortingStrategy}>
          <ol className="surah-list">
            {visible.map(surah => <SurahRow key={surah.id} surah={surah} selected={surah.id === selectedSurahId} admin={admin} sort={sort}
              select={() => { onSelectSurah(surah.id); onCloseMobile(); }}
              edit={() => setEdit({ id: surah.id, name: surah.nameMalay, arabic: surah.nameArabicRumi, meaning: getMalaySurahName(surah) ?? '' })}
              remove={async () => {
                if (window.confirm(`Padam surah ${surah.nameMalay} dan semua ayatnya?`) && await onDeleteSurah(surah.id)) toast.success('Surah dipadam');
              }} />)}
          </ol>
        </SortableContext>
      </DndContext>
      {!visible.length && <p className="sidebar-empty">{term ? 'Tiada surah sepadan.' : 'Belum ada surah.'}</p>}
      {admin && <button type="button" className="qpm-button primary" onClick={() => setEdit({ id: null, name: '', arabic: '', meaning: '' })}><Plus size={16} />Tambah surah</button>}
  </>;

  return <>
    {isMobile ? <Dialog open={mobileOpen} onOpenChange={open => { if (!open) onCloseMobile(); }}>
      <DialogContent className="qpm-dialog surah-sheet" aria-describedby={undefined}
        onOpenAutoFocus={event => {
          event.preventDefault();
          sheetTitle.current?.focus();
        }}
        onCloseAutoFocus={event => {
          event.preventDefault();
          document.getElementById('mobile-surah-button')?.focus({ preventScroll: true });
        }}>
        <DialogHeader><DialogTitle ref={sheetTitle} tabIndex={-1}>Senarai surah</DialogTitle></DialogHeader>
        {index}
      </DialogContent>
    </Dialog> : <aside id="senarai-surah" aria-label="Senarai surah"
      className={`qpm-sidebar ${desktopOpen ? '' : 'sidebar-collapsed'}`}>
      <div className="sidebar-heading">
        <span className="sidebar-icon"><BookOpen size={19} aria-hidden="true" /></span>
        <div><h2>Senarai surah</h2><p>{surahs.length} surah</p></div>
      </div>
      {index}
    </aside>}
    <Dialog open={Boolean(edit)} onOpenChange={open => { if (!open && !saving) setEdit(null); }}>
      <DialogContent className="qpm-dialog">
        <DialogHeader><DialogTitle>{edit?.id ? 'Sunting surah' : 'Tambah surah'}</DialogTitle></DialogHeader>
        {edit && <form className="qpm-form" onSubmit={async event => {
          event.preventDefault();
          if (!edit.name.trim() || !edit.arabic.trim() || saving) return;
          setSaving(true);
          try {
            const meaning = edit.meaning.trim() || undefined;
            const saved = edit.id
              ? await onUpdateSurah(edit.id, edit.name.trim(), edit.arabic.trim(), meaning)
              : await onAddSurah(edit.name.trim(), edit.arabic.trim(), meaning);
            if (saved) {
              setEdit(null);
              toast.success('Surah disimpan');
            }
          } finally {
            setSaving(false);
          }
        }}>
          <label htmlFor="surah-name">Nama Rumi</label>
          <input id="surah-name" value={edit.name} onChange={event => setEdit({ ...edit, name: event.target.value })} required />
          <label htmlFor="surah-arabic">Nama Arab</label>
          <input id="surah-arabic" dir="auto" value={edit.arabic} onChange={event => setEdit({ ...edit, arabic: event.target.value })} required />
          <label htmlFor="surah-malay">Nama Melayu</label>
          <input id="surah-malay" value={edit.meaning} onChange={event => setEdit({ ...edit, meaning: event.target.value })} />
          <button type="submit" className="qpm-button primary" disabled={saving || !edit.name.trim() || !edit.arabic.trim()}>{saving ? 'Menyimpan…' : 'Simpan surah'}</button>
        </form>}
      </DialogContent>
    </Dialog>
  </>;
}
