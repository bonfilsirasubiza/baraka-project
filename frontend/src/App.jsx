import { Component, lazy, Suspense } from "react";
import { Route, Routes } from "react-router-dom";
import Layout from "./components/Layout";
import { ErrorState, Loading } from "./components/ui";
import { Protected } from "./lib/auth";
import Home from "./pages/Home";
import { Product, Shop, Wishlist } from "./pages/Shop";
import { Cart, Checkout } from "./pages/Checkout";
import { Forgot, Login, Register, Reset, Verify } from "./pages/Auth";
import { Services, Support } from "./pages/Services";
import { Account, OrderDetail, RequestDetail } from "./pages/Account";

const AdminLayout = lazy(() => import("./pages/admin/AdminLayout"));
const Delivery = lazy(() => import("./pages/Delivery"));

class Boundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    return this.state.failed ? <ErrorState message="This page failed to load." retry={() => window.location.reload()} /> : this.props.children;
  }
}

const guard = (element, props) => <Protected {...props}>{element}</Protected>;

export default function App() {
  return (
    <Boundary>
      <Suspense fallback={<Loading />}>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Home />} />
            <Route path="shop" element={<Shop />} />
            <Route path="product/:id" element={<Product />} />
            <Route path="cart" element={<Cart />} />
            <Route path="checkout" element={guard(<Checkout />)} />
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
            <Route path="admin/*" element={guard(<AdminLayout />, { staff: true })} />
            <Route path="*" element={<ErrorState message="Page not found." />} />
          </Route>
        </Routes>
      </Suspense>
    </Boundary>
  );
}
