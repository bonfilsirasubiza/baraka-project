import { motion, useMotionTemplate, useSpring, useTransform, useMotionValue } from "framer-motion";
import { useState } from "react";
import { useCalmMotion } from "../lib/theme";
import { cn } from "../lib/cn";

/**
 * Mouse-follow 3D tilt card.
 * Max rotation is kept small (8 degrees by default), perspective is 1000px,
 * and the card returns smoothly to flat with a spring. Tilt and glare are
 * disabled on touch devices, narrow screens and for reduced-motion users.
 * The shine is a soft white light only — depth comes from shadow and layering.
 */
export default function TiltCard({ children, className, max = 8, glare = true }) {
  const calm = useCalmMotion();
  const [hover, setHover] = useState(false);
  const px = useMotionValue(0);
  const py = useMotionValue(0);
  const sx = useSpring(px, { stiffness: 180, damping: 22, mass: 0.4 });
  const sy = useSpring(py, { stiffness: 180, damping: 22, mass: 0.4 });
  const rotateY = useTransform(sx, [-0.5, 0.5], [-max, max]);
  const rotateX = useTransform(sy, [-0.5, 0.5], [max, -max]);
  const gx = useTransform(sx, (v) => `${(v + 0.5) * 100}%`);
  const gy = useTransform(sy, (v) => `${(v + 0.5) * 100}%`);
  const shine = useMotionTemplate`radial-gradient(circle at ${gx} ${gy}, rgb(255 255 255 / 0.55), transparent 55%)`;

  const move = (e) => {
    if (calm || e.pointerType !== "mouse") return;
    const r = e.currentTarget.getBoundingClientRect();
    px.set((e.clientX - r.left) / r.width - 0.5);
    py.set((e.clientY - r.top) / r.height - 0.5);
  };
  const leave = () => { px.set(0); py.set(0); setHover(false); };

  return (
    <motion.div
      className={cn("relative h-full [transform-style:preserve-3d]", className)}
      style={calm ? undefined : { rotateX, rotateY, transformPerspective: 1000 }}
      onPointerMove={move}
      onPointerEnter={(e) => { if (!calm && e.pointerType === "mouse") setHover(true); }}
      onPointerLeave={leave}
    >
      {children}
      {glare && !calm && (
        <span
          aria-hidden="true"
          className={cn("pointer-events-none absolute inset-0 z-20 rounded-[inherit] transition-opacity duration-300", hover ? "opacity-100" : "opacity-0")}
          style={{ background: shine }}
        />
      )}
    </motion.div>
  );
}
