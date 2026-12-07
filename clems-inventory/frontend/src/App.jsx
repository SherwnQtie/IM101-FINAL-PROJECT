import { useEffect, useState } from 'react';
import { api } from './api';
import Login from './pages/Login.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Products from './pages/Products.jsx';
import Transactions from './pages/Transactions.jsx';
import Lookups from './pages/Lookups.jsx';
import Staff from './pages/Staff.jsx';

const NAV = [
  { id: 'dashboard', label: 'Counter' },
  { id: 'products', label: 'Products' },
  { id: 'transactions', label: 'Stock moves' },
  { id: 'categories', label: 'Categories', adminOnly: true },
  { id: 'suppliers', label: 'Suppliers', adminOnly: true },
];

export default function App() {
  const [user, setUser] = useState(undefined); // undefined = checking session
  const [page, setPage] = useState('dashboard');

  useEffect(() => {
    api.get('auth/me').then(setUser).catch(() => setUser(null));
  }, []);

  if (user === undefined) return <div className="boot">Warming up the machine…</div>;
  if (user === null) return <Login onLogin={setUser} />;

  const logout = async () => {
    await api.post('auth/logout').catch(() => {});
    setUser(null);
  };

  return (
    <div className="shell">
      <aside className="side">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">C</span>
          <div>
            <strong>Clem’s</strong>
            <small>Caffeinated Inventory</small>
          </div>
        </div>
        <div className="nav-label">Workspace</div>
        <nav>
          {NAV.filter((n) => !n.adminOnly || user.role === 'admin').map((n) => (
            <button key={n.id} data-page={n.id} className={page === n.id ? 'on' : ''} onClick={() => setPage(n.id)}>
              {n.label}
            </button>
          ))}
        </nav>
        <div className="who">
          <span className="user-avatar" aria-hidden="true">{user.full_name?.trim().charAt(0).toUpperCase() || 'U'}</span>
          <span className="user-meta"><strong>{user.full_name}</strong><small>{user.role === 'admin' ? 'Administrator' : 'Staff'}</small></span>
          <button className="link" onClick={logout}>Sign out</button>
        </div>
      </aside>
      <main className="main">
        {page === 'dashboard' && <Dashboard go={setPage} isAdmin={user.role === 'admin'} />}
        {page === 'products' && <Products isAdmin={user.role === 'admin'} />}
        {page === 'transactions' && <Transactions isAdmin={user.role === 'admin'} />}
        {page === 'staff' && user.role === 'admin' && <Staff />}
        {page === 'categories' && (
          <Lookups key="c" endpoint="categories" title="Categories" noun="category"
            fields={[['name', 'Name', true], ['description', 'Description']]} />
        )}
        {page === 'suppliers' && (
          <Lookups key="s" endpoint="suppliers" title="Suppliers" noun="supplier"
            fields={[['name', 'Name', true], ['contact_person', 'Contact person'], ['phone', 'Phone'], ['email', 'Email'], ['address', 'Address']]} />
        )}
      </main>
    </div>
  );
}
