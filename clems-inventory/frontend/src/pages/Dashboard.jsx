import { useEffect, useMemo, useState } from 'react';
import { api } from '../api';
import Cup from '../components/Cup.jsx';
import { Empty, money, qty, useToast, when } from '../ui.jsx';

function lastSevenDays() {
  return [...Array(7)].map((_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    return { key, label: d.toLocaleDateString(undefined, { weekday: 'short' }) };
  });
}

export default function Dashboard({ go, isAdmin }) {
  const toast = useToast();
  const [data, setData] = useState(null);

  useEffect(() => {
    api.get('dashboard').then(setData).catch((e) => toast(e.message, 'error'));
  }, []);

  const bars = useMemo(() => {
    if (!data) return [];
    return lastSevenDays().map((d) => ({
      ...d,
      in: Number(data.week.find((w) => w.day === d.key && w.type === 'IN')?.qty || 0),
      out: Number(data.week.find((w) => w.day === d.key && w.type === 'OUT')?.qty || 0),
    }));
  }, [data]);

  if (!data) return <div className="page"><p className="muted">Loading the counter…</p></div>;
  const { stats } = data;
  const max = Math.max(1, ...bars.flatMap((b) => [b.in, b.out]));

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <p className="eyebrow">CLEM’S CAFE · INVENTORY</p>
          <h1>Counter</h1>
          <p className="muted">What’s in the pantry right now.</p>
        </div>
        <div className="page-actions">
          {isAdmin && <button className="btn" onClick={() => go('staff')}>Manage staff</button>}
          <button className="btn primary" onClick={() => go('transactions')}>{isAdmin ? 'Record stock move' : 'Record usage'}</button>
        </div>
      </header>

      <section className="strip">
        <div><b>{stats.products}</b><span>active products</span></div>
        <div><b>{money(stats.stock_value)}</b><span>stock on hand, at cost</span></div>
        <div className={Number(stats.low_count) ? 'warn' : ''}><b>{stats.low_count}</b><span>at or below reorder level</span></div>
        <div><b>{stats.today_tx}</b><span>stock moves today</span></div>
      </section>

      <section>
        <h2>Pantry levels</h2>
        <p className="muted small">Lowest first. A red cup means it’s time to reorder.</p>
        {data.low.length === 0 ? (
          <Empty title="No products yet" hint="Add your first product to see its cup fill up." />
        ) : (
          <div className="cups">
            {data.low.map((p) => {
              const pct = Number(p.stock_qty) / Math.max(Number(p.max_stock), 1);
              const low = Number(p.stock_qty) <= Number(p.reorder_level);
              return (
                <div key={p.id} className="cup-item">
                  <Cup pct={pct} low={low} />
                  <strong>{p.name}</strong>
                  <span className={low ? 'low-text' : 'muted'}>{qty(p.stock_qty)} {p.unit}</span>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <div className="two">
        <section>
          <h2>Last 7 days</h2>
          <div className="legend"><i className="k-in" /> Received <i className="k-out" /> Used</div>
          <div className="bars" role="img" aria-label="Quantity received and used per day for the last 7 days">
            {bars.map((b) => (
              <div key={b.key} className="bar-col">
                <div className="bar-pair">
                  <div className="bar in" style={{ height: `${(b.in / max) * 100}%` }} title={`Received ${qty(b.in)}`} />
                  <div className="bar out" style={{ height: `${(b.out / max) * 100}%` }} title={`Used ${qty(b.out)}`} />
                </div>
                <small>{b.label}</small>
              </div>
            ))}
          </div>
        </section>

        <section>
          <h2>Latest stock moves</h2>
          {data.recent.length === 0 ? (
            <Empty title="Nothing recorded yet" hint="Receive a delivery or log usage to start the ledger." />
          ) : (
            <ul className="feed">
              {data.recent.map((t) => (
                <li key={t.id}>
                  <span className={`tag ${t.type}`}>{t.type === 'IN' ? 'Received' : t.type === 'OUT' ? 'Used' : 'Counted'}</span>
                  <div><strong>{t.reference_no}</strong><small>{t.line_count} item{t.line_count == 1 ? '' : 's'} · {t.user_name}</small></div>
                  <small>{when(t.created_at)}</small>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}