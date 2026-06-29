import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { Api } from '../lib/api';
import { extractError } from '../lib/useAsync';
import { useApp } from '../lib/appContext';

export default function Login() {
  const navigate = useNavigate();
  const { user, ready, login } = useApp();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // already authenticated → leave the login page
  useEffect(() => { if (ready && user) navigate('/posters', { replace: true }); }, [ready, user, navigate]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const { token, user: u } = await Api.login(email, password);
      login(token, u);
      navigate('/posters', { replace: true });
    } catch (err) {
      setError(extractError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="app" style={{ gridTemplateColumns: '1fr', placeItems: 'center' }}>
      <form onSubmit={submit} className="card rise" style={{ position: 'relative', zIndex: 2, width: 380, padding: 30, display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 11 }}>
          <div className="brand-mark">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 4h14v16H5z" /><path d="M5 9h14" /><path d="M9 4v5" /></svg>
          </div>
          <div className="brand-name">Poster Studio<small>scheduler</small></div>
        </div>
        <div>
          <h1 style={{ margin: '8px 0 4px', fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: 24, letterSpacing: '-.02em' }}>Sign in</h1>
          <div style={{ fontSize: 13.5, color: 'var(--ink-3)' }}>Manage every client's posters in one studio.</div>
        </div>
        <label style={{ display: 'block' }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--ink-2)', marginBottom: 6 }}>Email</div>
          <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" autoComplete="username" placeholder="admin@studio.co" style={inp} />
        </label>
        <label style={{ display: 'block' }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--ink-2)', marginBottom: 6 }}>Password</div>
          <div style={{ position: 'relative' }}>
            <input value={password} onChange={(e) => setPassword(e.target.value)} type={showPassword ? 'text' : 'password'} autoComplete="current-password" placeholder="••••••••" style={{ ...inp, paddingRight: 42 }} />
            <button type="button" onClick={() => setShowPassword((s) => !s)} title={showPassword ? 'Hide password' : 'Show password'}
              style={{ position: 'absolute', right: 6, top: 0, bottom: 0, width: 32, display: 'grid', placeItems: 'center', background: 'none', border: 'none', cursor: 'pointer', color: showPassword ? 'var(--brand)' : 'var(--ink-3)' }}>
              <Icon name="eye" size={17} />
            </button>
          </div>
        </label>
        {error && <div style={{ fontSize: 12.5, color: 'var(--err)' }}>{error}</div>}
        <button className="btn btn-primary" disabled={busy || !email || !password} type="submit"><Icon name="arrowRight" size={16} />{busy ? 'Signing in…' : 'Sign in'}</button>
      </form>
    </div>
  );
}

const inp: React.CSSProperties = { width: '100%', height: 40, padding: '0 12px', borderRadius: 10, border: '1px solid var(--line-2)', background: 'var(--surface)', color: 'var(--ink)', fontSize: 13.5, outline: 'none' };
