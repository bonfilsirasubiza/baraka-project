import { useEffect, useMemo, useState } from 'react';
import { api, fmt, statuses } from './api';
import { ProductCard, ServiceCard } from './components';

const CATS = ['All', 'Smartphones', 'Feature Phones', 'Audio', 'Smartwatches', 'Torches & Lights', 'Storage & Power'];

export function Home({ products, services, onAdd, onBuy, onRequest, setView }) {
  return (
    <main>
      <section className="hero">
        <div className="hero-copy">
          <span className="eyebrow">🇷🇼 Built for Rwanda</span>
          <h1>Everything tech.<br /><em>Every service.</em><br />One shop.</h1>
          <p>Phones, audio, power and government services — all under one roof in Huye. Pay securely with MTN MoMo, Airtel Money, or at the counter.</p>
          <div className="hero-actions">
            <button className="btn primary" onClick={() => setView('shop')}>Shop electronics →</button>
            <button className="btn outline light" onClick={() => setView('services')}>Browse services</button>
          </div>
          <div className="hero-stats">
            <div><b>24</b><span>products</span></div>
            <div><b>8</b><span>services</span></div>
            <div><b>24–48h</b><span>delivery</span></div>
          </div>
        </div>
        <div className="hero-visual">
          <div className="hero-orb" />
          <img src="/electronicimage/iphone%2015%20Pro%20Max%20-%20Best%20Features%20in%202025.jpg" alt="iPhone 15 Pro Max" />
          <div className="hero-card"><span>🔒 Secure checkout</span><b>MTN MoMo · Airtel · Cash</b></div>
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <div><span className="eyebrow">Popular</span><h2>Featured electronics</h2></div>
          <button className="link" onClick={() => setView('shop')}>View all products →</button>
        </div>
        <div className="grid home-grid">
          {products.slice(0, 4).map((p) => (
            <ProductCard key={p.id} product={p} onAdd={onAdd} onBuy={onBuy} />
          ))}
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <div><span className="eyebrow">Services</span><h2>We handle the paperwork</h2></div>
          <button className="link" onClick={() => setView('services')}>All services →</button>
        </div>
        <div className="grid services-grid">
          {services.slice(0, 3).map((s) => (
            <ServiceCard key={s.title} service={s} onRequest={onRequest} />
          ))}
        </div>
      </section>

      <section className="section guide">
        <span className="eyebrow">How it works</span>
        <h2>Buy in three clear steps</h2>
        <div className="guide-grid">
          {[
            ['01', 'Choose your device', 'Pick a product or service. Add it to your cart or press Buy Now.'],
            ['02', 'Pay securely', 'Choose MTN MoMo, Airtel Money, or cash pickup. We show official details before you pay.'],
            ['03', 'Track your order', 'Your dashboard shows the order reference, delivery status, and payment updates.']
          ].map(([n, title, text]) => (
            <div className="guide-card" key={n}><span>{n}</span><h3>{title}</h3><p>{text}</p></div>
          ))}
        </div>
      </section>

      <section className="section cta">
        <div>
          <span className="eyebrow">Ready when you are</span>
          <h2>Visit Baraka Shop in Huye</h2>
          <p>Free delivery in Kigali after payment verification. Open Monday–Saturday, 8:00–19:00.</p>
        </div>
        <button className="btn primary" onClick={() => setView('shop')}>Start shopping →</button>
      </section>
    </main>
  );
}

export function Shop({ products, onAdd, onBuy }) {
  const [cat, setCat] = useState('All');
  const [q, setQ] = useState('');
  const [sort, setSort] = useState('featured');

  const filtered = useMemo(() => {
    let list = products.filter((p) => (cat === 'All' || p.cat === cat) && (!q || p.name.toLowerCase().includes(q.toLowerCase())));
    if (sort === 'low') list = [...list].sort((a, b) => a.price - b.price);
    if (sort === 'high') list = [...list].sort((a, b) => b.price - a.price);
    if (sort === 'rating') list = [...list].sort((a, b) => b.r - a.r);
    return list;
  }, [products, cat, q, sort]);

  const grouped = useMemo(() => {
    if (cat !== 'All' || q || sort !== 'featured') return null;
    return CATS.slice(1).map((name) => ({ name, items: products.filter((p) => p.cat === name) })).filter((g) => g.items.length);
  }, [products, cat, q, sort]);

  return (
    <main className="section page">
      <div className="section-head">
        <div><span className="eyebrow">Shop</span><h1>Electronics that fit your life</h1></div>
      </div>
      <div className="shop-tools">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search products…" />
        <select value={sort} onChange={(e) => setSort(e.target.value)}>
          <option value="featured">Featured</option>
          <option value="low">Price: low to high</option>
          <option value="high">Price: high to low</option>
          <option value="rating">Top rated</option>
        </select>
      </div>
      <div className="chips">
        {CATS.map((c) => <button key={c} className={cat === c ? 'active' : ''} onClick={() => setCat(c)}>{c}</button>)}
      </div>
      {grouped ? grouped.map((g) => (
        <section className="cat-block" key={g.name}>
          <div className="cat-head"><h2>{g.name}</h2><span>{g.items.length} products</span></div>
          <div className="grid">{g.items.map((p) => <ProductCard key={p.id} product={p} onAdd={onAdd} onBuy={onBuy} />)}</div>
        </section>
      )) : (
        <div className="grid">{filtered.map((p) => <ProductCard key={p.id} product={p} onAdd={onAdd} onBuy={onBuy} />)}</div>
      )}
      {!filtered.length && <div className="empty"><span>🔎</span><p>No products match your search.</p></div>}
    </main>
  );
}

export function Services({ services, onRequest }) {
  return (
    <main className="section page">
      <div className="section-head">
        <div><span className="eyebrow">Services</span><h1>Government & everyday services</h1><p>We handle the queue, paperwork and follow-up for you.</p></div>
      </div>
      <div className="grid services-grid">
        {services.map((s) => <ServiceCard key={s.title} service={s} onRequest={onRequest} />)}
      </div>
    </main>
  );
}

export function Dashboard({ user, onLogin }) {
  const [orders, setOrders] = useState([]);
  const [requests, setRequests] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const [o, r] = await Promise.all([api.orders(), api.requests()]);
      setOrders(o);
      setRequests(r);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) load();
  }, [user]);

  if (!user) {
    return (
      <main className="section page">
        <div className="empty"><span>🔐</span><h2>Sign in to see your dashboard</h2><button className="btn primary" onClick={onLogin}>Sign in</button></div>
      </main>
    );
  }

  const isAdmin = user.role === 'Admin';
  const paid = orders.filter((o) => ['Paid', 'Processing', 'Shipped', 'Delivered'].includes(o.status)).length;
  const revenue = orders.filter((o) => o.status !== 'Cancelled').reduce((s, o) => s + o.total, 0);

  async function changeStatus(order, status) {
    try {
      const updated = await api.updateOrderStatus(order.id, status);
      setOrders((list) => list.map((o) => (o.id === updated.id ? updated : o)));
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <main className="dashboard">
      <section className="dash-hero">
        <div>
          <span className="eyebrow">{isAdmin ? 'Admin portal' : 'Customer space'}</span>
          <h1>Welcome back, {user.name}</h1>
          <p>{isAdmin ? 'Manage orders, service requests and customer activity.' : 'Track your orders, payments and service requests.'}</p>
        </div>
        <span className="role-badge">{user.role}</span>
      </section>
      <section className="stats">
        <div><span>Orders</span><b>{orders.length}</b></div>
        <div><span>{isAdmin ? 'Paid / fulfilled' : 'Paid orders'}</span><b>{paid}</b></div>
        <div><span>{isAdmin ? 'Revenue' : 'Total value'}</span><b>{fmt(revenue)}</b></div>
        <div><span>Requests</span><b>{requests.length}</b></div>
      </section>
      {error && <div className="error">{error}</div>}
      <section className="panel">
        <div className="panel-head"><h2>Orders</h2><button className="btn outline sm" onClick={load}>Refresh</button></div>
        {loading ? <p>Loading…</p> : orders.length ? (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Reference</th><th>Items</th><th>Total</th><th>Status</th><th>Date</th></tr></thead>
              <tbody>
                {orders.map((o) => (
                  <tr key={o.id}>
                    <td><b>{o.id}</b></td>
                    <td>{o.items?.map((i) => `${i.q}× ${i.name}`).join(', ')}</td>
                    <td>{fmt(o.total)}</td>
                    <td>
                      {isAdmin ? (
                        <select value={o.status} onChange={(e) => changeStatus(o, e.target.value)}>
                          {statuses.map((s) => <option key={s}>{s}</option>)}
                        </select>
                      ) : <span className={`status ${o.status.toLowerCase().replace(/\s+/g, '-')}`}>{o.status}</span>}
                    </td>
                    <td>{new Date(o.created).toLocaleDateString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p className="muted">No orders yet.</p>}
      </section>
      <section className="panel">
        <div className="panel-head"><h2>Service requests</h2></div>
        {loading ? <p>Loading…</p> : requests.length ? (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Service</th><th>Phone</th><th>Details</th><th>Status</th><th>Date</th></tr></thead>
              <tbody>
                {requests.map((r) => (
                  <tr key={r.id}>
                    <td><b>{r.service}</b></td>
                    <td>{r.phone}</td>
                    <td>{r.details}</td>
                    <td><span className="status new">{r.status}</span></td>
                    <td>{new Date(r.created).toLocaleDateString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p className="muted">No service requests yet.</p>}
      </section>
    </main>
  );
}
