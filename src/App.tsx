import { useEffect, useState } from 'react';
import { ArrowDown, BookOpen, Download, List, LogIn, LogOut, Moon, PanelLeft, Settings, Sun, Trash2, Upload } from 'lucide-react';
import { Toaster, toast } from 'sonner';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Sidebar } from '@/components/Sidebar';
import { VerseDisplay } from '@/components/VerseDisplay';
import { LoginDialog } from '@/components/LoginDialog';
import { InstallApp } from '@/components/InstallApp';
import { useIsMobile } from '@/hooks/use-mobile';
import { readBrowserRecords, useQpmRecords } from '@/hooks/useQpmRecords';
import { defaultSurahs } from '@/types/quran';

function App() {
  const records = useQpmRecords();
  const { state, toggleSidebar } = records;
  const [importText, setImportText] = useState('');
  const [importOpen, setImportOpen] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);
  const [importing, setImporting] = useState(false);
  const [mobileSidebar, setMobileSidebar] = useState(false);
  const [exampleOpen, setExampleOpen] = useState(false);
  const [dark, setDark] = useState(() => document.documentElement.dataset.theme === 'dark');
  const isMobile = useIsMobile();
  const admin = state.userMode === 'admin';
  const selectedSurah = records.getSelectedSurah();

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#11100e' : '#f7f4ef');
  }, [dark]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'b') {
        event.preventDefault();
        if (isMobile) setMobileSidebar(open => !open);
        else toggleSidebar();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isMobile, toggleSidebar]);

  function exportData() {
    const url = URL.createObjectURL(new Blob([records.exportData()], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `qpm-data-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success('Data dieksport');
  }

  async function importData() {
    if (!importText.trim() || importing) return;
    setImporting(true);
    try {
      const result = await records.importData(importText);
      if (result === 'saved') {
        setImportText('');
        setImportOpen(false);
        toast.success('Data diimport');
      } else if (result === 'invalid') toast.error('Format data tidak sah');
    } finally {
      setImporting(false);
    }
  }

  return (
    <>
      <a className="qpm-skip" href="#bacaan">Terus ke bacaan</a>
      <Toaster position="top-right" />
      <header className="qpm-topbar">
        <div className="qpm-container qpm-topbar-inner">
          <a href="#" aria-label="QPM — Quran Pustaka Melayu" className="qpm-brand">
            <img className="brand-mark" src="/qpm-gold-192.png" alt="" width="48" height="48" />
            <span><strong>QPM</strong><span>Quran Pustaka Melayu</span></span>
          </a>
          <div className="topbar-actions">
            <InstallApp />
            <button type="button" className="qpm-button small theme-toggle" aria-label="Mod gelap" aria-pressed={dark}
              title={dark ? 'Tukar ke mod cerah' : 'Tukar ke mod gelap'} onClick={() => {
                const next = !dark;
                setDark(next);
                try { localStorage.setItem('qpm-theme', next ? 'dark' : 'light'); } catch { /* Preference is optional. */ }
              }}>
              {dark ? <Sun size={17} aria-hidden="true" /> : <Moon size={17} aria-hidden="true" />}
            </button>
            <button type="button" className="qpm-button small desktop-surah" aria-controls="senarai-surah"
              aria-expanded={state.sidebarOpen} onClick={toggleSidebar}>
              <PanelLeft size={17} /><span>Surah</span>
            </button>
            {admin ? <DropdownMenu>
              <DropdownMenuTrigger asChild><button type="button" className="qpm-button small topbar-account" aria-label="Pentadbir"><Settings size={16} /><span>Pentadbir</span></button></DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="qpm-menu">
                <DropdownMenuItem onSelect={exportData}><Download />Eksport Data</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => setImportOpen(true)}><Upload />Import Data</DropdownMenuItem>
                <DropdownMenuItem onSelect={async () => {
                  if (window.confirm('Padam semua rekod daripada pangkalan data untuk semua pembaca?') && await records.clearData()) toast.success('Semua rekod dipadam');
                }}><Trash2 />Padam Semua Data</DropdownMenuItem>
                <DropdownMenuItem onSelect={async () => {
                  try { await records.logout(); toast.success('Anda telah log keluar'); }
                  catch { toast.error('Log keluar gagal. Sila cuba lagi.'); }
                }}><LogOut />Log keluar</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu> : <button type="button" className="qpm-button small topbar-account" aria-label="Log masuk" onClick={() => setLoginOpen(true)}><LogIn size={16} /><span>Log masuk</span></button>}
          </div>
        </div>
      </header>

      <div className={`qpm-container qpm-layout ${state.sidebarOpen ? '' : 'qpm-wide'}`}>
        <section className="qpm-masthead" aria-labelledby="site-title">
          <img className="masthead-mark" src="/qpm-gold-192.png"
            srcSet="/qpm-gold-192.png 192w, /qpm-gold-512.png 512w" sizes="(max-width: 767px) 128px, 184px"
            alt="" width="184" height="184" />
          <div className="masthead-copy">
            <h1 id="site-title">Quran Pustaka Melayu</h1>
            <p>Melayu Moden, Melayu Klasik dan Teks Arab.</p>
          </div>
          <a className="masthead-jump" href="#bacaan" aria-label="Terus ke bacaan"><ArrowDown size={19} aria-hidden="true" /></a>
        </section>
        <Sidebar surahs={state.surahs} selectedSurahId={state.selectedSurahId} isMobile={isMobile}
          desktopOpen={state.sidebarOpen} mobileOpen={mobileSidebar} userMode={state.userMode}
          onCloseMobile={() => setMobileSidebar(false)} onSelectSurah={id => {
            records.setSelectedSurahId(id);
            if (isMobile) requestAnimationFrame(() => document.getElementById('bacaan')?.scrollIntoView({ behavior: 'instant' }));
          }}
          onAddSurah={records.addSurah} onUpdateSurah={records.updateSurah} onDeleteSurah={records.deleteSurah}
          onReorderSurahs={records.reorderSurahs} />
        <main className="qpm-main">
          {records.loadError && <div className="qpm-notice" role="alert">
            Pangkalan data tidak dapat dimuatkan. Rekod contoh dipaparkan sementara.
            <button type="button" className="qpm-button small" onClick={() => window.location.reload()}>Cuba lagi</button>
          </div>}

          {exampleOpen && !state.surahs.length && <div className="qpm-notice">Contoh bacaan Al-Fatihah
            <button type="button" className="qpm-button small" onClick={() => setExampleOpen(false)}>Tutup contoh</button>
          </div>}
          {records.isLoaded ? <VerseDisplay surah={selectedSurah ?? (exampleOpen && !state.surahs.length ? defaultSurahs[0] : null)}
            onShowExample={!state.surahs.length ? () => setExampleOpen(true) : undefined}
            translationMode={state.translationMode} viewMode={state.viewMode} userMode={state.surahs.length ? state.userMode : 'user'}
            onTranslationModeChange={records.setTranslationMode} onViewModeChange={records.setViewMode}
            onAddVerse={records.addVerse} onUpdateVerse={records.updateVerse} onDeleteVerse={records.deleteVerse}
            onReorderVerses={records.reorderVerses} />
            : <p id="bacaan" role="status" className="reader-empty compact">Memuatkan bacaan…</p>}

          <footer className="qpm-footer">
            <strong>Diselenggarakan Oleh Si Pusak Puteh</strong>
            {selectedSurah?.arabicEdition === 'kfgqpc-hafs-v3' ? (
              <p>Teks dan fon Mushaf Madinah Hafs 3.0 · <a href="https://qurancomplex.gov.sa/fonts/hafs">King Fahd Glorious Quran Printing Complex</a></p>
            ) : (
              <>
                <p>Teks Quran Uthmani © 2007–2021 <a href="https://tanzil.net/">Tanzil Project</a> · <a href="https://tanzil.net/docs/Text_License">CC BY 3.0</a></p>
                <p>Fon KFGQPC Uthmanic Script HAFS disediakan oleh <a href="https://quran.foundation/">Quran Foundation</a>.</p>
              </>
            )}
          </footer>
        </main>
      </div>

      <nav className="mobile-dock" aria-label="Navigasi bacaan">
        <button type="button" id="mobile-surah-button" aria-haspopup="dialog" aria-expanded={mobileSidebar} onClick={() => setMobileSidebar(true)}>
          <List size={19} aria-hidden="true" />Surah
        </button>
        <a href="#bacaan"><BookOpen size={18} aria-hidden="true" />Bacaan</a>
      </nav>

      <LoginDialog isOpen={loginOpen} onClose={() => setLoginOpen(false)} onLogin={async (username, password) => {
        const signedIn = await records.login(username, password);
        if (signedIn) toast.success('Anda telah log masuk');
        return signedIn;
      }} />

      <Dialog open={importOpen} onOpenChange={setImportOpen}>
        <DialogContent className="qpm-dialog">
          <DialogHeader><DialogTitle>Import Data</DialogTitle></DialogHeader>
          <form className="qpm-form" onSubmit={event => { event.preventDefault(); void importData(); }}>
            <p>Import menggantikan rekod dalam pangkalan data dan menerbitkannya kepada semua pembaca.</p>
            <button type="button" className="qpm-button" disabled={importing} onClick={() => {
              const saved = readBrowserRecords();
              if (saved === null) toast.error('Tiada data lama dalam pelayar ini.');
              else setImportText(JSON.stringify(saved, null, 2));
            }}>Isi dengan data lama dalam pelayar ini</button>
            <label htmlFor="qpm-import">Data JSON</label>
            <textarea id="qpm-import" rows={8} value={importText} onChange={event => setImportText(event.target.value)} />
            <button type="submit" className="qpm-button primary" disabled={!importText.trim() || importing}>{importing ? 'Mengimport…' : 'Import Data'}</button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}

export default App;
