import { useEffect, useMemo, useState } from 'react';
import { api, fmt, PAY, statuses } from './api';

export function Navbar({ view, setView, user, cartCount, onCart, onLogin, onLogout }) {
  return (
    <header className="nav">
      <button className="brand" onClick={() => setView('home')}>
        <span className="brand-mark">B</span>
        <span><b>BARAKA</b><small>SHOP</small></span>
      </button>
      <nav className="nav-links">
        {[
          ['home', 'Home'],
          ['shop', 'Shop'],
          ['services', 'Services'],
          ...(user ? [['dashboard', 'Dashboard']] : [])
        ].map(([key, label]) => (
          <button key={key} className={view === key ? 'active' : ''} onClick={() => setView(key)}>
            {label}
          </button>
        ))}
      </nav>
      <div className="nav-actions">
        <button className="icon-btn" onClick={onCart} aria-label="Open cart">
          🛒{cartCount > 0 && <span className="cart-badge">{cartCount}</span>}
        </button>
        {user ? (
          <div className="user-chip">
            <span className="avatar">{user.name?.slice(0, 1).toUpperCase()}</span>
            <span className="user-meta"><b>{user.name}</b><small>{user.role}</small></span>
            <button className="ghost" onClick={onLogout}>Sign out</button>
          </div>
        ) : (
          <button className="btn primary sm" onClick={onLogin}>Sign in</button>
        )}
      </div>
    </header>
  );
}

export function Modal({ title, subtitle, children, onClose, wide = false }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [onClose]);
  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal ${wide ? 'wide' : ''}`} role="dialog" aria-modal="true">
        <button className="modal-x" onClick={onClose} aria-label="Close">×</button>
        {title && <h2>{title}</h2>}
        {subtitle && <p className="modal-sub">{subtitle}</p>}
        {children}
      </div>
    </div>
  );
}

export function AuthModal({ mode, onClose, onAuth }) {
  const [tab, setTab] = useState(mode || 'login');
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '', password2: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (tab === 'register') {
        if (form.password !== form.password2) throw new Error('Passwords do not match');
        const res = await api.register({ name: form.name, email: form.email, phone: form.phone, password: form.password });
        localStorage.setItem('baraka_token', res.token);
        onAuth(res.user);
      } else {
        const res = await api.login({ email: form.email, password: form.password });
        localStorage.setItem('baraka_token', res.token);
        onAuth(res.user);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal title={tab === 'login' ? 'Welcome back' : 'Create your account'} onClose={onClose}>
      <div className="tabs">
        <button className={tab === 'login' ? 'active' : ''} onClick={() => setTab('login')}>Sign in</button>
        <button className={tab === 'register' ? 'active' : ''} onClick={() => setTab('register')}>Register</button>
      </div>
      <form className="form" onSubmit={submit}>
        {tab === 'register' && (
          <>
            <label>Full name<input required value={form.name} onChange={set('name')} placeholder="Your name" /></label>
            <label>Phone<input required value={form.phone} onChange={set('phone')} placeholder="0788 123 456" /></label>
          </>
        )}
        <label>Email<input required type="email" value={form.email} onChange={set('email')} placeholder="you@example.com" /></label>
        <label>Password<input required type="password" value={form.password} onChange={set('password')} placeholder="••••••••" /></label>
        {tab === 'register' && (
          <label>Confirm password<input required type="password" value={form.password2} onChange={set('password2')} /></label>
        )}
        {error && <div className="error">{error}</div>}
        <button className="btn primary fluid" disabled={busy}>{busy ? 'Please wait…' : tab === 'login' ? 'Sign in' : 'Create account'}</button>
      </form>
    </Modal>
  );
}

export function ProductCard({ product, onAdd, onBuy }) {
  return (
    <article className="product-card">
      <div className="product-media">
        {product.badge && <span className="badge">{product.badge}</span>}
        <img src={product.img} alt={product.name} loading="lazy" />
      </div>
      <div className="product-body">
        <div className="product-top">
          <span className="pill">{product.cat}</span>
          <span className="rating">★ {product.r}</span>
        </div>
        <h3>{product.name}</h3>
        <p>{product.desc}</p>
        <div className="product-bottom">
          <strong>{fmt(product.price)}</strong>
          <div className="product-actions">
            <button className="add" onClick={() => onAdd(product.id)} aria-label="Add to cart">+</button>
            <button className="buy-now" onClick={() => onBuy(product.id)}>Buy Now →</button>
          </div>
        </div>
      </div>
    </article>
  );
}

export function ServiceCard({ service, onRequest }) {
  return (
    <article className="service-card">
      <div className="service-img"><img src={service.img} alt={service.title} loading="lazy" /></div>
      <div className="service-body">
        <div className="service-head">
          <span className="service-icon">{service.icon}</span>
          <span className="pill">{service.time}</span>
        </div>
        <h3>{service.title}</h3>
        <p>{service.desc}</p>
        <button className="btn outline" onClick={() => onRequest(service)}>Apply now →</button>
      </div>
    </article>
  );
}

export function CartDrawer({ items, products, onClose, onQty, onRemove, onCheckout }) {
  const rows = items.map((i) => ({ ...i, product: products.find((p) => p.id === i.id) })).filter((i) => i.product);
  const total = rows.reduce((s, i) => s + i.product.price * i.q, 0);
  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <aside className="cart-drawer" role="dialog" aria-modal="true">
        <div className="cart-head">
          <h2>Your cart</h2>
          <button className="modal-x static" onClick={onClose}>×</button>
        </div>
        <div className="cart-list">
          {!rows.length && <div className="empty"><span>🛍</span><p>Your cart is empty.</p></div>}
          {rows.map((i) => (
            <div className="cart-row" key={i.id}>
              <img src={i.product.img} alt="" />
              <div className="cart-info">
                <b>{i.product.name}</b>
                <small>{fmt(i.product.price)}</small>
                <div className="qty">
                  <button onClick={() => onQty(i.id, -1)}>−</button>
                  <span>{i.q}</span>
                  <button onClick={() => onQty(i.id, 1)}>+</button>
                </div>
              </div>
              <div className="cart-right">
                <b>{fmt(i.product.price * i.q)}</b>
                <button className="link danger" onClick={() => onRemove(i.id)}>Remove</button>
              </div>
            </div>
          ))}
        </div>
        <div className="cart-foot">
          <div className="cart-total"><span>Total</span><b>{fmt(total)}</b></div>
          <button className="btn primary fluid" onClick={onCheckout}>Secure checkout →</button>
        </div>
      </aside>
    </div>
  );
}

export function CheckoutModal({ items, products, user, onClose, onPlace, notify }) {
  const [step, setStep] = useState(1);
  const [method, setMethod] = useState('momo');
  const [phone, setPhone] = useState(user?.phone || '');
  const [order, setOrder] = useState(null);
  const [txn, setTxn] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const rows = useMemo(
    () => items.map((i) => ({ ...i, product: products.find((p) => p.id === i.id) })).filter((i) => i.product),
    [items, products]
  );
  const total = rows.reduce((s, i) => s + i.product.price * i.q, 0);
  const pay = PAY[method];

  async function toDetails() {
    setError('');
    setBusy(true);
    try {
      const created = await onPlace({ method, phone });
      setOrder(created);
      setStep(3);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function submitProof() {
    setError('');
    setBusy(true);
    try {
      if (method !== 'cash') {
        if (!/^[A-Z0-9]{8,16}$/.test(txn.trim().toUpperCase())) {
          throw new Error('Enter the 8–16 character transaction ID from your SMS.');
        }
        await api.submitProof(order.id, txn.trim().toUpperCase());
      }
      notify('Payment submitted. We will verify and update your order.', '✅');
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal onClose={onClose} wide>
      <h2 className="checkout-title">🔒 Secure Checkout</h2>
      <p className="modal-sub">
        Step {step} of 4 · {['Confirm your order', 'Choose payment method', 'Pay using verified details', 'Confirm your payment'][step - 1]}
      </p>
      <div className="progress"><i className={step >= 1 ? 'on' : ''} /><i className={step >= 2 ? 'on' : ''} /><i className={step >= 3 ? 'on' : ''} /><i className={step >= 4 ? 'on' : ''} /></div>

      <div className="checkout-body">
        {step === 1 && (
          <>
            <div className="review-list">
              {rows.map((i) => (
                <div className="review-row" key={i.id}>
                  <span>{i.q}× {i.product.name}</span>
                  <b>{fmt(i.product.price * i.q)}</b>
                </div>
              ))}
            </div>
            <div className="total-row"><span>Total</span><b>{fmt(total)}</b></div>
            <div className="notice blue">🔐 Your cart is reviewed before payment. Next, you choose a secure payment method.</div>
            <div className="actions">
              <button className="btn outline" onClick={onClose}>Back to cart</button>
              <button className="btn primary" onClick={() => setStep(2)}>Continue</button>
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <div className="pay-grid">
              {Object.entries(PAY).map(([key, value]) => (
                <label className={`pay-option ${method === key ? 'selected' : ''}`} key={key}>
                  <input type="radio" name="pay" value={key} checked={method === key} onChange={() => setMethod(key)} />
                  <span><b>{value.name}</b><small>{value.inst}</small></span>
                </label>
              ))}
            </div>
            <label className="field">Phone for payment confirmation
              <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="0788 123 456" maxLength={20} />
            </label>
            <div className="total-row"><span>Total to pay</span><b>{fmt(total)}</b></div>
            <div className="notice blue">🔒 We show official payment details before confirmation. Never pay to a number not shown on this screen.</div>
            {error && <div className="error">{error}</div>}
            <div className="actions">
              <button className="btn outline" onClick={() => setStep(1)}>Back</button>
              <button className="btn primary" onClick={toDetails} disabled={busy}>{busy ? 'Creating order…' : 'See payment details'}</button>
            </div>
          </>
        )}

        {step === 3 && order && (
          <>
            <div className="pay-details">
              <h4>{pay.name} payment details</h4>
              <div className="pay-line"><span>Order reference</span><b>{order.id}</b></div>
              <div className="pay-line"><span>Amount</span><b>{fmt(order.total)}</b></div>
              <div className="pay-line"><span>Pay to</span><b>{pay.account}</b></div>
              <div className="pay-line"><span>Merchant/Code</span><b>{pay.code}</b></div>
              <div className="pay-line"><span>Account name</span><b>{pay.extra}</b></div>
              <div className="pay-line"><span>Confirmation phone</span><b>{order.phone || '—'}</b></div>
            </div>
            <div className="notice green">
              <b>📦 Delivery</b> Free delivery in Kigali after payment verification. Orders typically arrive within 24–48 hours. Track progress in your dashboard.
              <br /><br />
              <b>🔒 Security</b> Verified Rwandan mobile-money platforms only. Your reference and phone are never shared. Passwords use PBKDF2; sessions auto-logout after inactivity.
            </div>
            <div className="actions">
              <button className="btn outline" onClick={() => navigator.clipboard?.writeText(pay.code)}>Copy code</button>
              <button className="btn primary" onClick={() => setStep(4)}>I have paid →</button>
            </div>
          </>
        )}

        {step === 4 && order && (
          <>
            <div className="pay-details">
              <h4>Confirm payment for {order.id}</h4>
              <div className="pay-line"><span>Amount</span><b>{fmt(order.total)}</b></div>
            </div>
            {method === 'cash' ? (
              <div className="notice blue">Pay at the counter and show your order reference. Staff will mark it paid.</div>
            ) : (
              <label className="field">Transaction ID from your SMS
                <input value={txn} onChange={(e) => setTxn(e.target.value.toUpperCase())} placeholder="e.g. 1234567890" maxLength={16} />
              </label>
            )}
            {error && <div className="error">{error}</div>}
            <div className="notice blue">🔒 Staff match this ID with the mobile-money statement before your order is marked Paid.</div>
            <div className="actions">
              <button className="btn outline" onClick={() => setStep(3)}>Back</button>
              <button className="btn primary" onClick={submitProof} disabled={busy}>{busy ? 'Submitting…' : 'Submit payment proof'}</button>
            </div>
          </>
        )}
      </div>

      <div className="checkout-footer">
        <div><b>📦 Delivery</b><span>Free in Kigali after verification · 24–48 hours · trackable in your dashboard.</span></div>
        <div><b>🔒 Security</b><span>Verified mobile-money only · PBKDF2 passwords · auto-logout sessions.</span></div>
        <div><b>💳 Methods</b><span>MTN MoMo <b>BARAKA-MOMO-8842</b> · Airtel <b>+250 733 123 456</b> · Cash at the counter.</span></div>
      </div>
    </Modal>
  );
}

export function RequestModal({ services, initial, onClose, onSubmitted }) {
  const [service, setService] = useState(initial?.title || services[0]?.title || '');
  const [phone, setPhone] = useState('');
  const [details, setDetails] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await api.createRequest({ service, phone, details });
      onSubmitted();
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal title="Service request" subtitle="Tell us what you need and we will handle the steps." onClose={onClose}>
      <form className="form" onSubmit={submit}>
        <label>Service
          <select value={service} onChange={(e) => setService(e.target.value)}>
            {services.map((s) => <option key={s.title} value={s.title}>{s.title}</option>)}
          </select>
        </label>
        <label>Phone number<input required value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="0788 123 456" /></label>
        <label>Details<textarea required value={details} onChange={(e) => setDetails(e.target.value)} placeholder="Describe your request…" rows={4} /></label>
        {error && <div className="error">{error}</div>}
        <button className="btn primary fluid" disabled={busy}>{busy ? 'Submitting…' : 'Submit request 📨'}</button>
      </form>
    </Modal>
  );
}
