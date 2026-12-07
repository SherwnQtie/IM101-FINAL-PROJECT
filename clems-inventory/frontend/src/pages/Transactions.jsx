import { useEffect, useState } from 'react';
import { api } from '../api';
import { Empty, Field, Modal, money, qty, useToast, when } from '../ui.jsx';

const LABEL = { IN: 'Received', OUT: 'Used', ADJUST: 'Counted' };
const FILTERS = [['', 'All'], ['IN', 'Received'], ['OUT', 'Used'], ['ADJUST', 'Counted']];
const newLine = () => ({ product_id: '', quantity: '', unit_cost: '' });

export default function Transactions({ isAdmin }) {
  const toast = useToast();
  const [rows, setRows] = useState([]);
  const [type, setType] = useState('');
  const [products, setProducts] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [draft, setDraft] = useState(null);
  const [detail, setDetail] = useState(null);

  const load = () => api.get(`transactions${type ? `?type=${type}` : ''}`).then(setRows).catch((e) => toast(e.message, 'error'));
  useEffect(() => { load(); }, [type]);
  useEffect(() => {
    api.get('products').then(setProducts).catch(() => {});
    api.get('suppliers').then(setSuppliers).catch(() => {});
  }, []);

  const openNew = () => {
    api.get('products').then(setProducts).catch(() => {}); // refresh stock numbers
    setDraft({ type: isAdmin ? 'IN' : 'OUT', supplier_id: '', notes: '', items: [newLine()] });
  };

  const setLine = (i, patch) =>
    setDraft((d) => ({ ...d, items: d.items.map((l, idx) => {
      if (idx !== i) return l;
      const next = { ...l, ...patch };
      if (patch.product_id) next.unit_cost = products.find((p) => String(p.id) === patch.product_id)?.unit_cost ?? '';
      return next;
    }) }));

  const submit = async (e) => {
    e.preventDefault();
    try {
      const r = await api.post('transactions', draft);
      toast(`${r.reference_no} recorded`);
      setDraft(null);
      load();
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  const open = (id) => api.get(`transactions/${id}`).then(setDetail).catch((e) => toast(e.message, 'error'));
  const qtyLabel = draft?.type === 'ADJUST' ? 'Counted qty' : draft?.type === 'OUT' ? 'Qty used' : 'Qty received';

  return (
    <div className="page">
      <header className="page-head">
        <div><h1>Stock moves</h1><p className="muted">Every delivery, use, and recount, newest first.</p></div>
        <button className="btn primary" onClick={openNew}>{isAdmin ? 'New stock move' : 'Record usage'}</button>
      </header>

      <div className="chips">
        {FILTERS.map(([v, l]) => (
          <button key={v} className={`chip ${type === v ? 'on' : ''}`} onClick={() => setType(v)}>{l}</button>
        ))}
      </div>

      {rows.length === 0 ? (
        <Empty title="No stock moves here" hint="Record a delivery or usage to see it in this list." />
      ) : (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Reference</th><th>Type</th><th>When</th><th>By</th><th className="num">Items</th><th className="num">Value</th></tr></thead>
            <tbody>
              {rows.map((t) => (
                <tr key={t.id} className="click" onClick={() => open(t.id)}>
                  <td><strong>{t.reference_no}</strong>{t.supplier_name && <small className="block muted">{t.supplier_name}</small>}</td>
                  <td><span className={`tag ${t.type}`}>{LABEL[t.type]}</span></td>
                  <td>{when(t.created_at)}</td>
                  <td>{t.user_name}</td>
                  <td className="num">{t.line_count}</td>
                  <td className="num">{money(t.total_value)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {draft && (
        <Modal title="New stock move" onClose={() => setDraft(null)} wide>
          <form onSubmit={submit}>
            <div className="seg" role="radiogroup" aria-label="Type of stock move">
              {(isAdmin ? ['IN', 'OUT', 'ADJUST'] : ['OUT']).map((t) => (
                <button type="button" key={t} role="radio" aria-checked={draft.type === t}
                        className={draft.type === t ? 'on' : ''} onClick={() => setDraft({ ...draft, type: t })}>
                  {t === 'IN' ? 'Receive delivery' : t === 'OUT' ? 'Use stock' : 'Recount'}
                </button>
              ))}
            </div>
            {draft.type === 'ADJUST' && <p className="muted small">Enter what you actually counted. Stock is set to that number.</p>}

            <div className="grid">
              {draft.type === 'IN' && (
                <Field label="Supplier">
                  <select value={draft.supplier_id} onChange={(e) => setDraft({ ...draft, supplier_id: e.target.value })}>
                    <option value="">No supplier</option>
                    {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                </Field>
              )}
              <Field label="Note" span={draft.type !== 'IN'}>
                <input value={draft.notes} onChange={(e) => setDraft({ ...draft, notes: e.target.value })} placeholder="Optional" />
              </Field>
            </div>

            <div className="lines">
              {draft.items.map((l, i) => {
                const prod = products.find((p) => String(p.id) === l.product_id);
                return (
                  <div className="line" key={i}>
                    <Field label="Product">
                      <select value={l.product_id} required onChange={(e) => setLine(i, { product_id: e.target.value })}>
                        <option value="" disabled>Choose…</option>
                        {products.map((p) => <option key={p.id} value={p.id}>{p.name} ({qty(p.stock_qty)} {p.unit})</option>)}
                      </select>
                    </Field>
                    <Field label={`${qtyLabel}${prod ? ` (${prod.unit})` : ''}`}>
                      <input type="number" step="0.01" min={draft.type === 'ADJUST' ? 0 : 0.01} required value={l.quantity} onChange={(e) => setLine(i, { quantity: e.target.value })} />
                    </Field>
                    {draft.type === 'IN' && (
                      <Field label="Unit cost">
                        <input type="number" step="0.01" min="0" value={l.unit_cost} onChange={(e) => setLine(i, { unit_cost: e.target.value })} />
                      </Field>
                    )}
                    {draft.items.length > 1 && (
                      <button type="button" className="icon-btn" aria-label="Remove line"
                              onClick={() => setDraft({ ...draft, items: draft.items.filter((_, x) => x !== i) })}>✕</button>
                    )}
                  </div>
                );
              })}
              <button type="button" className="link" onClick={() => setDraft({ ...draft, items: [...draft.items, newLine()] })}>Add another product</button>
            </div>

            <div className="form-actions">
              <button type="button" className="btn" onClick={() => setDraft(null)}>Cancel</button>
              <button className="btn primary">Record stock move</button>
            </div>
          </form>
        </Modal>
      )}

      {detail && (
        <Modal title={detail.reference_no} onClose={() => setDetail(null)}>
          <p className="muted">
            <span className={`tag ${detail.type}`}>{LABEL[detail.type]}</span>{' '}
            {when(detail.created_at)} by {detail.user_name}
            {detail.supplier_name ? ` from ${detail.supplier_name}` : ''}
          </p>
          {detail.notes && <p>{detail.notes}</p>}
          <table className="mini">
            <thead><tr><th>Product</th><th className="num">Qty</th><th className="num">Unit cost</th></tr></thead>
            <tbody>
              {detail.items.map((i) => (
                <tr key={i.id}><td>{i.product_name}<small className="block muted">{i.sku}</small></td><td className="num">{qty(i.quantity)} {i.unit}</td><td className="num">{money(i.unit_cost)}</td></tr>
              ))}
            </tbody>
          </table>
        </Modal>
      )}
    </div>
  );
}
