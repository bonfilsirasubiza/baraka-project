import { useCallback, useState } from "react";
import { motion } from "framer-motion";
import { useCalmMotion } from "../lib/theme";

/**
 * Fly-to-cart micro-animation.
 *
 * Usage:
 *   const { fly, layer } = useFlyToCart();
 *   onClick={(e) => fly(e, product)}
 *   ...render {layer} once near the page root.
 *
 * A copy of the product image flies from the click point to the cart
 * button in the header, then disappears. On touch devices and for
 * reduced-motion users the fly is skipped and the cart still opens.
 */
export function useFlyToCart() {
  const calm = useCalmMotion();
  const [items, setItems] = useState([]);

  const fly = useCallback((event, product) => {
    if (calm || !product) return;
    const from = event?.currentTarget?.getBoundingClientRect?.();
    const to = document.querySelector('[data-cart-target="true"]')?.getBoundingClientRect?.();
    if (!from || !to) return;
    const id = `${Date.now()}-${Math.random()}`;
    const start = { x: from.left + from.width / 2 - 20, y: from.top + from.height / 2 - 20 };
    const end = { x: to.left + to.width / 2 - 20, y: to.top + to.height / 2 - 20 };
    setItems((list) => [...list, { id, start, end, product }]);
    window.setTimeout(() => setItems((list) => list.filter((i) => i.id !== id)), 750);
  }, [calm]);

  const layer = (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-[110]">
      {items.map(({ id, start, end, product }) => (
        <motion.span
          key={id}
          initial={{ x: start.x, y: start.y, scale: 1, opacity: 1 }}
          animate={{ x: [start.x, (start.x + end.x) / 2, end.x], y: [start.y, Math.min(start.y, end.y) - 120, end.y], scale: [1, 0.75, 0.18], opacity: [1, 1, 0.6] }}
          transition={{ duration: 0.72, ease: [0.22, 1, 0.36, 1] }}
          className="absolute left-0 top-0 h-10 w-10 overflow-hidden rounded-control border border-line bg-card shadow-depth2"
        >
          {product.imageUrl || product.image ? (
            <img src={product.imageUrl || product.image} alt="" className="h-full w-full object-cover" />
          ) : (
            <span className="grid h-full w-full place-items-center bg-elevated text-xs font-bold">{product.name?.[0] || "B"}</span>
          )}
        </motion.span>
      ))}
    </div>
  );

  return { fly, layer };
}
