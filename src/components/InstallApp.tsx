import { useEffect, useState } from 'react';
import { ArrowDownToLine } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';

interface InstallPrompt extends Event {
  prompt(): Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

function isStandalone() {
  return window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

export function InstallApp() {
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null);
  const [installed, setInstalled] = useState(isStandalone);
  const [instructions, setInstructions] = useState(false);

  useEffect(() => {
    const handlePrompt = (event: Event) => {
      event.preventDefault();
      setPrompt(event as InstallPrompt);
    };
    const onInstall = () => { setInstalled(true); setPrompt(null); setInstructions(false); };
    window.addEventListener('beforeinstallprompt', handlePrompt);
    window.addEventListener('appinstalled', onInstall);
    return () => {
      window.removeEventListener('beforeinstallprompt', handlePrompt);
      window.removeEventListener('appinstalled', onInstall);
    };
  }, []);

  if (installed) return null;

  return <>
    <button type="button" className="qpm-button install-button" onClick={async () => {
      if (!prompt) {
        setInstructions(true);
        return;
      }
      setPrompt(null);
      try { await prompt.prompt(); } catch { setInstructions(true); }
    }}><ArrowDownToLine size={17} aria-hidden="true" />Install</button>
    <Dialog open={instructions} onOpenChange={setInstructions}>
      <DialogContent className="qpm-dialog">
        <DialogHeader>
          <DialogTitle>Pasang QPM</DialogTitle>
          <DialogDescription>Letak QPM pada skrin utama untuk buka terus sebagai aplikasi.</DialogDescription>
        </DialogHeader>
        <dl className="install-steps">
          <div><dt>iPhone atau iPad</dt><dd>Buka QPM dalam Safari. Tekan <strong>Kongsi</strong>, pilih <strong>Tambah ke Skrin Utama</strong>, kemudian tekan <strong>Tambah</strong>.</dd></div>
          <div><dt>Android atau komputer</dt><dd>Buka menu Chrome atau Edge dan pilih <strong>Install app</strong> atau <strong>Add to Home screen</strong>.</dd></div>
        </dl>
      </DialogContent>
    </Dialog>
  </>;
}
