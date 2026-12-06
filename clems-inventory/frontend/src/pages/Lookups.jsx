import { useEffect, useState } from 'react';
import { api } from '../api';
import { Empty, Field, Modal, useToast } from '../ui.jsx';

// One screen reused for categories and suppliers.
// fields = [[key, label, required?], ...]
export default function Lookups({ endpoint, title, noun, fields }) {
  const toast = useToast();
  const [rows, setRows] = useState([]);
  const [form, setForm] = useState(null);

  const load = () => api.get(endpoint).then(setRows).catch((e) => toast(e.message, 'error'));
  useEffect(() => { load(); }, [endpoint]);

  const blank = Object.fromEntries(fields.map(([k]) => [k, '']));

  const save = async (e) => {
    e.preventDefault();
    try {
      if (form.id) await api.put(`${endpoint}/${form.id}`, form);
      else await api.post(endpoint, form);
      toast(`${noun[0].toUpperCase()}${noun.slice(1)} saved`);
      setForm(null);
      load();
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  const remove = async (r) => {
    if (!confirm(`Delete ${r.name}?`)) return;
    try {
      await api.del(`${endpoint}/${r.id}`);
      toast(`${noun[0].toUpperCase()}${noun.slice(1)} deleted`);
      load();
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  return (
    <div className="page">
      <header className="page-head">
        <div><h1>{title}</h1><p className="muted">{rows.length} saved.</p></div>
        <button className="btn primary" onClick={() => setForm({ ...blank })}>Add {noun}</button>
      </header>

      {rows.length === 0 ? (
        <Empty title={`No ${title.toLowerCase()} yet`} hint={`Add a ${noun} to use it on products.`} />
      ) : (
        <div className="table-wrap">
          <table>
            <thead><tr>{fields.map(([k, label]) => <th key={k}>{label}</th>)}<th /></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  {fields.map(([k], i) => <td key={k}>{i === 0 ? <strong>{r[k]}</strong> : r[k] || '—'}</td>)}
                  <td className="actions">
                    <button className="link" onClick={() => setForm({ ...r })}>Edit</button>
                    <button className="link danger" onClick={() => remove(r)}>Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {form && (
        <Modal title={form.id ? `Edit ${noun}` : `Add ${noun}`} onClose={() => setForm(null)}>
          <form onSubmit={save} className="grid one">
            {fields.map(([k, label, req]) => (
              <Field key={k} label={label}>
                <input value={form[k] ?? ''} required={!!req} onChange={(e) => setForm({ ...form, [k]: e.target.value })} />
              </Field>
            ))}
            <div className="form-actions">
              <button type="button" className="btn" onClick={() => setForm(null)}>Cancel</button>
              <button className="btn primary">Save {noun}</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
