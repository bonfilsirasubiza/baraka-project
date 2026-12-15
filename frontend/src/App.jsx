import { Component, lazy, Suspense, useEffect } from "react";
import { Link, Route, Routes, useLocation } from "react-router-dom";
import Layout from "./components/Layout";
import { ErrorState, Loading } from "./components/ui";
import { Protected } from "./lib/auth";

const Home = lazy(() => import("./pages/Home"));
const Shop = lazy(() => import("./pages/Shop").then((m) => ({ default: m.Shop })));
const Wishlist = lazy(() => import("./pages/Shop").then((m) => ({ default: m.Wishlist })));
const Compare = lazy(() => import("./pages/Shop").then((m) => ({ default: m.Compare })));
const Promotions = lazy(() => import("./pages/Shop").then((m) => ({ default: m.Promotions })));
const Product = lazy(() => import("./pages/Product"));
const Cart = lazy(() => import("./pages/Checkout").then((m) => ({ default: m.Cart })));
const Checkout = lazy(() => import("./pages/Checkout").then((m) => ({ default: m.Checkout })));
const Account = lazy(() => import("./pages/Account").then((m) => ({ default: m.Account })));
const OrderDetail = lazy(() => import("./pages/Account").then((m) => ({ default: m.OrderDetail })));
const RequestDetail = lazy(() => import("./pages/Account").then((m) => ({ default: m.RequestDetail })));
const Services = lazy(() => import("./pages/Services").then((m) => ({ default: m.Services })));
const Support = lazy(() => import("./pages/Services").then((m) => ({ default: m.Support })));
const Login = lazy(() => import("./pages/Auth").then((m) => ({ default: m.Login })));
const Register = lazy(() => import("./pages/Auth").then((m) => ({ default: m.Register })));
const Forgot = lazy(() => import("./pages/Auth").then((m) => ({ default: m.Forgot })));
const Reset = lazy(() => import("./pages/Auth").then((m) => ({ default: m.Reset })));
const Verify = lazy(() => import("./pages/Auth").then((m) => ({ default: m.Verify })));
const Delivery = lazy(() => import("./pages/Delivery"));
const AdminLayout = lazy(() => import("./pages/admin/AdminLayout"));

class Boundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="page-wrap py-16">
        <ErrorState message="Something went wrong on this page." retry={() => window.location.reload()} />
        <p className="text-center text-sm"><Link className="link" to="/">Return to the home page</Link></p>
      </div>
    );
  }
}

function ScrollTop() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return null;
}

function NotFound() {
  return (
    <div className="py-10 text-center">
      <p className="text-6xl font-black text-brand/20">404</p>
      <h1 className="h1 mt-2">Page not found</h1>
      <p className="mx-auto mt-2 max-w-md text-sm text-ink-muted">The page you are looking for does not exist or has moved. Try the shop or go back home.</p>
      <div className="mt-5 flex justify-center gap-2"><Link to="/" className="btn-primary">Go home</Link><Link to="/shop" className="btn-outline">Browse shop</Link></div>
    </div>
  );
}

const guard = (element, props) => <Protected {...props}>{element}</Protected>;

export default function App() {
  return (
    <Boundary>
      <ScrollTop />
      <Suspense fallback={<div className="page-wrap py-16"><Loading /></div>}>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Home />} />
            <Route path="shop" element={<Shop />} />
            <Route path="product/:id" element={<Product />} />
            <Route path="cart" element={<Cart />} />
            <Route path="checkout" element={guard(<Checkout />)} />
            <Route path="promotions" element={<Promotions />} />
            <Route path="compare" element={<Compare />} />
            <Route path="services" element={<Services />} />
            <Route path="support" element={<Support />} />
            <Route path="login" element={<Login />} />
            <Route path="register" element={<Register />} />
            <Route path="forgot" element={<Forgot />} />
            <Route path="reset" element={<Reset />} />
            <Route path="verify" element={<Verify />} />
            <Route path="account" element={guard(<Account />)} />
            <Route path="wishlist" element={guard(<Wishlist />)} />
            <Route path="orders/:id" element={guard(<OrderDetail />)} />
            <Route path="requests/:id" element={guard(<RequestDetail />)} />
            <Route path="delivery" element={guard(<Delivery />, { permission: "DELIVERY_EXECUTE" })} />
            <Route path="*" element={<NotFound />} />
          </Route>
          <Route path="admin/*" element={guard(<AdminLayout />, { staff: true })} />
        </Routes>
      </Suspense>
    </Boundary>
  );
}
