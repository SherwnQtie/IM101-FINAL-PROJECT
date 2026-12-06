import { useEffect, useState } from 'react';
import { api } from '../api';
import { Empty, Field, Modal, useToast, when } from '../ui.jsx';

const blank = { full_name: '', username: '', password: '' };

export default function Staff() {
  const toast = useToast();
  const [rows, setRows] = useState([]);
  const [form, setForm] = useState(null);

  const load = () => api.get('users').then(setRows).catch((e) => toast(e.message, 'error'));
  useEffect(() => { load(); }, []);

  const save = async (e) => {
    e.preventDefault();
    try {
      await api.post('users', form);
      toast('Staff account created');
      setForm(null);
      load();
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  return (
    <div className="page">
      <header className="page-head">
        <div><h1>Staff accounts</h1><p className="muted">{rows.length} staff account{rows.length === 1 ? '' : 's'}.</p></div>
        <button className="btn primary" onClick={() => setForm({ ...blank })}>Create staff account</button>
      </header>

      {rows.length === 0 ? (
        <Empty title="No staff accounts yet" hint="Create an account here. Staff credentials are saved in the users database table." />
      ) : (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Name</th><th>Username</th><th>Role</th><th>Created</th></tr></thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td><strong>{row.full_name}</strong></td>
                  <td>{row.username}</td>
                  <td>{row.role}</td>
                  <td>{when(row.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {form && (
        <Modal title="Create staff account" onClose={() => setForm(null)}>
          <form onSubmit={save} className="grid one">
            <Field label="Full name">
              <input value={form.full_name} maxLength={100} required onChange={(e) => setForm({ ...form, full_name: e.target.value })} />
            </Field>
            <Field label="Username">
              <input value={form.username} maxLength={50} autoComplete="username" required onChange={(e) => setForm({ ...form, username: e.target.value })} />
            </Field>
            <Field label="Temporary password (at least 8 characters)">
              <input type="password" value={form.password} minLength={8} autoComplete="new-password" required onChange={(e) => setForm({ ...form, password: e.target.value })} />
            </Field>
            <div className="form-actions">
              <button type="button" className="btn" onClick={() => setForm(null)}>Cancel</button>
              <button className="btn primary">Create account</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
