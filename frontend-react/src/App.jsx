import { useEffect, useState } from 'react';
import { api, getToken, setToken } from './api';
import { Navbar, AuthModal, CartDrawer, CheckoutModal, RequestModal } from './components';
import { Home, Shop, Services, Dashboard } from './pages';

const CART_KEY = 'baraka_cart';

export default function App() {
  const [user, setUser] = useState(null);
  const [products, setProducts] = useState([]);
  const [services, setServices] = useState([]);
  const [cart, setCart] = useState(() => {
    try { return JSON.parse(localStorage.getItem(CART_KEY) || '[]'); } catch { return []; }
  });
  const [view, setView] = useState('home');
  const [authMode, setAuthMode] = useState(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [requestService, setRequestService] = useState(null);
  const [toast, setToast] = useState(null);
  const [loading, setLoading] = useState(true);

  function notify(msg, icon = '✨') {
    setToast({ msg, icon });
    window.clearTimeout(window.__barakaToast);
    window.__barakaToast = window.setTimeout(() => setToast(null), 3600);
  }

  function go(next) {
    setView(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  useEffect(() => {
    Promise.all([api.products(), api.services()])
      .then(([p, s]) => { setProducts(p); setServices(s); })
      .catch((err) => notify(err.message, '⚠️'))
      .finally(() => setLoading(false));

    if (getToken()) {
      api.me().then(setUser).catch(() => setToken(null));
    }
  }, []);

  useEffect(() => {
    localStorage.setItem(CART_KEY, JSON.stringify(cart));
  }, [cart]);

  const cartCount = cart.reduce((s, i) => s + i.q, 0);

  function addCart(id) {
    setCart((list) => {
      const found = list.find((i) => i.id === id);
      if (found) return list.map((i) => (i.id === id ? { ...i, q: i.q + 1 } : i));
      return [...list, { id, q: 1 }];
    });
    notify('Added to cart', '🛍');
  }

  function changeQty(id, delta) {
    setCart((list) => list.map((i) => (i.id === id ? { ...i, q: Math.max(1, i.q + delta) } : i)));
  }

  function removeItem(id) {
    setCart((list) => list.filter((i) => i.id !== id));
  }

  function requireUser(message = 'Please sign in to continue') {
    if (user) return true;
    notify(message, '🔐');
    setAuthMode('login');
    return false;
  }

  function buyNow(id) {
    if (!requireUser('Please sign in to buy this product')) return;
    const exists = cart.some((i) => i.id === id);
    if (!exists) setCart((list) => [...list, { id, q: 1 }]);
    setCartOpen(false);
    setCheckoutOpen(true);
  }

  function openCheckout() {
    if (!cart.length) return notify('Your cart is empty', '🛍');
    if (!requireUser('Please sign in to place your order')) return;
    setCartOpen(false);
    setCheckoutOpen(true);
  }

  function openRequest(service) {
    if (!requireUser('Please sign in to request a service')) return;
    setRequestService(service);
  }

  async function placeOrder({ method, phone }) {
    const order = await api.createOrder({ items: cart.map(({ id, q }) => ({ id, q })), method, phone });
    setCart([]);
    return order;
  }

  function onAuth(nextUser) {
    setUser(nextUser);
    setAuthMode(null);
    notify(`Welcome, ${nextUser.name}`, '👋');
    if (nextUser.role === 'Admin') go('dashboard');
  }

  function logout() {
    setToken(null);
    setUser(null);
    setView('home');
    notify('Signed out', '👋');
  }

  return (
    <div className="app">
      <Navbar
        view={view}
        setView={go}
        user={user}
        cartCount={cartCount}
        onCart={() => setCartOpen(true)}
        onLogin={() => setAuthMode('login')}
        onLogout={logout}
      />

      {loading ? (
        <div className="loading"><span className="spinner" />Loading Baraka Shop…</div>
      ) : view === 'home' ? (
        <Home
          products={products}
          services={services}
          onAdd={addCart}
          onBuy={buyNow}
          onRequest={openRequest}
          setView={go}
        />
      ) : view === 'shop' ? (
        <Shop products={products} onAdd={addCart} onBuy={buyNow} />
      ) : view === 'services' ? (
        <Services services={services} onRequest={openRequest} />
      ) : (
        <Dashboard user={user} onLogin={() => setAuthMode('login')} />
      )}

      <footer className="footer">
        <div><b>BARAKA SHOP</b><span>Huye · Rwanda</span></div>
        <div><span>Mon–Sat 8:00–19:00</span><span>+250 788 123 456</span></div>
        <div><span>Secure payments · Fast delivery · Trusted service</span></div>
      </footer>

      {cartOpen && (
        <CartDrawer
          items={cart}
          products={products}
          onClose={() => setCartOpen(false)}
          onQty={changeQty}
          onRemove={removeItem}
          onCheckout={openCheckout}
        />
      )}

      {authMode && (
        <AuthModal mode={authMode} onClose={() => setAuthMode(null)} onAuth={onAuth} />
      )}

      {checkoutOpen && (
        <CheckoutModal
          items={cart}
          products={products}
          user={user}
          onClose={() => setCheckoutOpen(false)}
          onPlace={placeOrder}
          notify={notify}
        />
      )}

      {requestService && (
        <RequestModal
          services={services}
          initial={requestService}
          onClose={() => setRequestService(null)}
          onSubmitted={() => notify('Service request submitted', '📨')}
        />
      )}

      {toast && (
        <div className="toast"><span>{toast.icon}</span><span>{toast.msg}</span></div>
      )}
    </div>
  );
}
