import { useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';

interface LoginDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onLogin: (username: string, password: string) => Promise<boolean>;
}

export function LoginDialog({ isOpen, onClose, onLogin }: LoginDialogProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [signingIn, setSigningIn] = useState(false);

  function close() {
    setUsername('');
    setPassword('');
    setShowPassword(false);
    setError('');
    onClose();
  }

  return (
    <Dialog open={isOpen} onOpenChange={open => { if (!open && !signingIn) close(); }}>
      <DialogContent className="qpm-dialog">
        <DialogHeader>
          <DialogTitle>Log masuk</DialogTitle>
          <DialogDescription>Log masuk sebagai pentadbir untuk menyunting kandungan QPM.</DialogDescription>
        </DialogHeader>
        <form className="qpm-form" onSubmit={async event => {
          event.preventDefault();
          if (!username.trim() || !password || signingIn) return;
          setSigningIn(true);
          setError('');
          try {
            if (await onLogin(username.trim(), password)) close();
            else setError('Nama pengguna atau kata laluan tidak sah.');
          } catch {
            setError('Sambungan ke pelayan gagal. Sila cuba lagi.');
          } finally {
            setSigningIn(false);
          }
        }}>
          {error && <p role="alert">{error}</p>}
          <label htmlFor="qpm-username">Nama pengguna</label>
          <input id="qpm-username" autoComplete="username" value={username} onChange={e => setUsername(e.target.value)} required />
          <label htmlFor="qpm-password">Kata laluan</label>
          <input id="qpm-password" type={showPassword ? 'text' : 'password'} autoComplete="current-password" value={password}
            onChange={e => setPassword(e.target.value)} required />
          <button type="button" className="qpm-button small justify-self-start" onClick={() => setShowPassword(show => !show)}>
            {showPassword ? 'Sembunyikan kata laluan' : 'Tunjukkan kata laluan'}
          </button>
          <button type="submit" className="qpm-button primary" disabled={signingIn || !username.trim() || !password}>{signingIn ? 'Memproses…' : 'Log masuk'}</button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
