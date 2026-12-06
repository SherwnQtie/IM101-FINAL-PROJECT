import { useState } from 'react';
import { api } from '../api';
import Cup from '../components/Cup.jsx';

export default function Login({ onLogin }) {
  const [form, setForm] = useState({ username: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      onLogin(await api.post('auth/login', form));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="login">
      <div className="login-art" aria-hidden="true">
        <div className="login-brand"><span className="brand-mark">C</span><span>CLEM’S CAFE <small>INVENTORY SYSTEM</small></span></div>
        <Cup pct={0.78} size={220} />
        <p>Know what’s on the shelf before the morning rush.</p>
        <div className="login-points"><span>Stock visibility</span><i /> <span>Clear daily moves</span><i /> <span>One calm counter</span></div>
      </div>
      <form className="login-card" onSubmit={submit}>
        <p className="eyebrow">WELCOME BACK</p>
        <h1>Clem’s Caffeinated Inventory</h1>
        <p className="muted">Sign in to track stock and record deliveries.</p>
        <label className="field"><span>Username</span>
          <input autoFocus value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} required />
        </label>
        <label className="field"><span>Password</span>
          <input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required />
        </label>
        {error && <div className="form-error">{error}</div>}
        <button className="btn primary" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
        <small className="muted">First time? Use admin / admin123, then change it.</small>
      </form>
    </div>
  );
}
