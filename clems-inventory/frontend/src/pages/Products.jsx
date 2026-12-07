import { useEffect, useMemo, useState } from 'react';
import { api } from '../api';
import Cup from '../components/Cup.jsx';
import { Empty, Field, Modal, money, qty, useToast } from '../ui.jsx';

const blank = { sku: '', name: '', category_id: '', supplier_id: '', unit: 'pc', unit_cost: '', selling_price: '0', stock_qty: '0', reorder_level: '10', max_stock: '100' };

export default function Products({ isAdmin }) {
  const toast = useToast();
  const [rows, setRows] = useState([]);
  const [cats, setCats] = useState([]);
  const [sups, setSups] = useState([]);
  const [search, setSearch] = useState('');
  const [cat, setCat] = useState('');
  const [form, setForm] = useState(null);
  const [usage, setUsage] = useState(null);

  const load = () => api.get('products').then(setRows).catch((e) => toast(e.message, 'error'));
  useEffect(() => {
    load();
    api.get('categories').then(setCats).catch(() => {});
    api.get('suppliers').then(setSups).catch(() => {});
  }, []);

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => (!cat || String(r.category_id) === cat) && (!q || r.name.toLowerCase().includes(q) || r.sku.toLowerCase().includes(q)));
  }, [rows, search, cat]);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const save = async (e) => {
    e.preventDefault();
    try {
      if (form.id) await api.put(`products/${form.id}`, form);
      else await api.post('products', form);
      toast(form.id ? 'Product updated' : 'Product added');
      setForm(null);
      load();
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  const recordUsage = async (e) => {
    e.preventDefault();
    try {
      const result = await api.post('transactions', {
        type: 'OUT',
        notes: usage.notes,
        items: [{ product_id: String(usage.product.id), quantity: usage.quantity }],
      });
      toast(`${result.reference_no} recorded`);
      setUsage(null);
      load();
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  const remove = async (p) => {
    if (!confirm(`Remove ${p.name}?`)) return;
    try {
      const r = await api.del(`products/${p.id}`);
      toast(r.archived ? `${p.name} has history, so it was archived` : 'Product removed');
      load();
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  return (
    <div className="page">
      <header className="page-head">
        <div><h1>Products</h1><p className="muted">{rows.length} items on the shelf. {isAdmin ? 'Manage products and receive stock.' : 'Record the quantities your team uses.'}</p></div>
        {isAdmin && <button className="btn primary" onClick={() => setForm({ ...blank, category_id: cats[0]?.id ?? '' })}>Add product</button>}
      </header>

      <div className="toolbar">
        <input placeholder="Search by name or SKU" value={search} onChange={(e) => setSearch(e.target.value)} />
        <select value={cat} onChange={(e) => setCat(e.target.value)}>
          <option value="">All categories</option>
          {cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </div>

      {shown.length === 0 ? (
        <Empty title="No products match" hint="Try a different search, or add a new product." />
      ) : (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Level</th><th>Product</th><th>Category</th><th className="num">In stock</th><th className="num">Cost</th><th className="num">Price</th><th /></tr></thead>
            <tbody>
              {shown.map((p) => {
                const low = Number(p.stock_qty) <= Number(p.reorder_level);
                return (
                  <tr key={p.id}>
                    <td><Cup size={38} low={low} pct={Number(p.stock_qty) / Math.max(Number(p.max_stock), 1)} /></td>
                    <td><strong>{p.name}</strong><small className="block muted">{p.sku}{p.supplier_name ? ` · ${p.supplier_name}` : ''}</small></td>
                    <td>{p.category_name}</td>
                    <td className={`num ${low ? 'low-text' : ''}`}>{qty(p.stock_qty)} {p.unit}{low && <small className="block">reorder at {qty(p.reorder_level)}</small>}</td>
                    <td className="num">{money(p.unit_cost)}</td>
                    <td className="num">{Number(p.selling_price) ? money(p.selling_price) : '—'}</td>
                    <td className="actions">
                      {isAdmin ? (
                        <>
                          <button className="link" onClick={() => setForm({ ...p, supplier_id: p.supplier_id ?? '' })}>Edit</button>
                          <button className="link danger" onClick={() => remove(p)}>Remove</button>
                        </>
                      ) : (
                        <button className="link" onClick={() => setUsage({ product: p, quantity: '', notes: '' })}>Record usage</button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {form && (
        <Modal title={form.id ? 'Edit product' : 'Add product'} onClose={() => setForm(null)} wide>
          <form onSubmit={save} className="grid">
            <Field label="SKU"><input value={form.sku} onChange={set('sku')} required /></Field>
            <Field label="Name"><input value={form.name} onChange={set('name')} required /></Field>
            <Field label="Category">
              <select value={form.category_id} onChange={set('category_id')} required>
                <option value="" disabled>Choose…</option>
                {cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </Field>
            <Field label="Supplier">
              <select value={form.supplier_id} onChange={set('supplier_id')}>
                <option value="">None</option>
                {sups.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </Field>
            <Field label="Unit (kg, L, pc…)"><input value={form.unit} onChange={set('unit')} required /></Field>
            <Field label="Unit cost"><input type="number" step="0.01" min="0" value={form.unit_cost} onChange={set('unit_cost')} required /></Field>
            <Field label="Selling price"><input type="number" step="0.01" min="0" value={form.selling_price} onChange={set('selling_price')} /></Field>
            {!form.id && <Field label="Opening stock"><input type="number" step="0.01" min="0" value={form.stock_qty} onChange={set('stock_qty')} /></Field>}
            <Field label="Reorder at"><input type="number" step="0.01" min="0" value={form.reorder_level} onChange={set('reorder_level')} /></Field>
            <Field label="Full shelf (cup is full at)"><input type="number" step="0.01" min="1" value={form.max_stock} onChange={set('max_stock')} /></Field>
            <div className="form-actions span">
              <button type="button" className="btn" onClick={() => setForm(null)}>Cancel</button>
              <button className="btn primary">Save product</button>
            </div>
          </form>
        </Modal>
      )}

      {usage && (
        <Modal title={`Record ${usage.product.name} usage`} onClose={() => setUsage(null)}>
          <form onSubmit={recordUsage}>
            <p className="muted">Current stock: {qty(usage.product.stock_qty)} {usage.product.unit}</p>
            <div className="grid one">
              <Field label={`Quantity used (${usage.product.unit})`}>
                <input type="number" step="0.01" min="0.01" max={usage.product.stock_qty} value={usage.quantity}
                  onChange={(e) => setUsage({ ...usage, quantity: e.target.value })} required />
              </Field>
              <Field label="Note">
                <input value={usage.notes} onChange={(e) => setUsage({ ...usage, notes: e.target.value })} placeholder="Optional" />
              </Field>
            </div>
            <div className="form-actions">
              <button type="button" className="btn" onClick={() => setUsage(null)}>Cancel</button>
              <button className="btn primary">Save usage</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
