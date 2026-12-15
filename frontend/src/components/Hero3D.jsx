import { Component, lazy, Suspense, useState } from "react";
import { motion, useMotionValue, useSpring, useTransform } from "framer-motion";
import { BatteryCharging, Lightbulb } from "lucide-react";
import { useCalmMotion } from "../lib/theme";
import SmartImage from "./SmartImage";
import { CATEGORY_IMAGES } from "../data/images";

const Hero3DScene = lazy(() => import("./Hero3DScene"));

/* If the 3D file or WebGL fails, show a still phone photo. The page must never crash because of the hero. */
class Hero3DErrorBoundary extends Component {
  state = { hasError: false };
  static getDerivedStateFromError() { return { hasError: true }; }
  componentDidCatch() {}
  render() { return this.state.hasError ? this.props.fallback : this.props.children; }
}

function StaticHeroImage() {
  const phone = CATEGORY_IMAGES.smartphones;
  return (
    <div className="relative h-64 w-56 overflow-hidden rounded-card border border-line bg-elevated shadow-depth2 sm:h-72 sm:w-64" aria-hidden="true">
      <SmartImage src={phone.image} fallback={phone.fallback} alt="" className="h-full w-full" />
    </div>
  );
}

/**
 * Hero 3D scene. On strong devices this loads the real React Three Fiber
 * model lazily, behind a skeleton, and falls back to a static phone photo
 * on weak devices, small screens or when reduced motion is on.
 */
function Hero3DSkeleton() {
  return (
    <div className="relative h-72 w-72 sm:h-80 sm:w-80" aria-hidden="true">
      <div className="skeleton absolute left-6 top-10 h-64 w-36 rotate-[-4deg] rounded-[1.4rem]" />
      <div className="skeleton absolute bottom-8 right-2 h-40 w-24 rounded-card" />
      <div className="skeleton absolute right-0 top-4 h-9 w-32 rounded-card" />
      <p className="absolute bottom-0 left-1/2 -translate-x-1/2 whitespace-nowrap text-2xs font-semibold text-ink-muted">Loading 3D…</p>
    </div>
  );
}

function canUseWebGL() {
  try {
    const canvas = document.createElement("canvas");
    return Boolean(canvas.getContext("webgl2") || canvas.getContext("webgl"));
  } catch {
    return false;
  }
}

/**
 * Lightweight CSS 3D hero scene (no WebGL, so the page stays fast):
 * a phone in front of a power bank, built from layered divs with soft
 * gray shadows and a gentle float. Moving the mouse over the scene
 * rotates it a little; on touch devices, small screens and for
 * reduced-motion users it falls back to a still phone photo.
 */
export default function Hero3D() {
  const calm = useCalmMotion();
  const [webgl] = useState(canUseWebGL);
  const px = useMotionValue(0);
  const py = useMotionValue(0);
  const sx = useSpring(px, { stiffness: 120, damping: 18 });
  const sy = useSpring(py, { stiffness: 120, damping: 18 });
  const rotateY = useTransform(sx, [-0.5, 0.5], [-14, 14]);
  const rotateX = useTransform(sy, [-0.5, 0.5], [10, -10]);

  if (calm) {
    return <StaticHeroImage />;
  }

  if (webgl) {
    return (
      <div className="relative h-72 w-72 sm:h-80 sm:w-80" role="img" aria-label="Interactive 3D model of a phone, power bank and solar lamp. Drag to rotate.">
        <Hero3DErrorBoundary fallback={<StaticHeroImage />}>
          <Suspense fallback={<Hero3DSkeleton />}>
            <Hero3DScene />
          </Suspense>
        </Hero3DErrorBoundary>
        <p className="pointer-events-none absolute -bottom-1 left-1/2 -translate-x-1/2 whitespace-nowrap text-2xs font-semibold text-ink-muted">Drag to rotate</p>
      </div>
    );
  }

  const move = (e) => {
    if (e.pointerType !== "mouse") return;
    const r = e.currentTarget.getBoundingClientRect();
    px.set((e.clientX - r.left) / r.width - 0.5);
    py.set((e.clientY - r.top) / r.height - 0.5);
  };

  return (
    <div
      className="relative h-72 w-72 [perspective:1000px] sm:h-80 sm:w-80"
      onPointerMove={move}
      onPointerLeave={() => { px.set(0); py.set(0); }}
      aria-hidden="true"
    >
      {/* soft shadow on the floor */}
      <div className="absolute bottom-2 left-1/2 h-6 w-44 -translate-x-1/2 rounded-full bg-ink/15 blur-xl" />
      <motion.div
        className="absolute inset-0 [transform-style:preserve-3d]"
        style={{ rotateX, rotateY, transformPerspective: 1000 }}
      >
        <motion.div
          className="absolute inset-0 [transform-style:preserve-3d]"
          animate={{ y: [0, -10, 0] }}
          transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
        >
          {/* power bank behind, turned a little */}
          <div className="absolute bottom-8 left-2 flex h-40 w-24 flex-col justify-between rounded-card border border-line bg-elevated p-3 shadow-depth2 [transform:translateZ(-30px)_rotate(-8deg)]">
            <BatteryCharging className="h-6 w-6 text-ink-muted" strokeWidth={1.75} />
            <div>
              <p className="text-2xs font-bold uppercase tracking-wide text-ink-muted">Power bank</p>
              <p className="text-sm font-extrabold">20,000 mAh</p>
            </div>
          </div>
          {/* phone in front */}
          <div className="absolute bottom-6 right-3 h-64 w-36 overflow-hidden rounded-[1.4rem] border border-line bg-card shadow-depth3 [transform:translateZ(46px)]">
            <SmartImage src={CATEGORY_IMAGES.smartphones.image} fallback={CATEGORY_IMAGES.smartphones.fallback} alt="" eager className="h-[78%] w-full" />
            <div className="space-y-1.5 p-3">
              <div className="h-2 w-3/4 rounded-full bg-line" />
              <div className="h-2 w-1/2 rounded-full bg-line" />
              <div className="mt-2 flex items-center gap-1.5 rounded-control bg-ink px-2 py-1.5 text-2xs font-bold text-white">
                <BatteryCharging className="h-3.5 w-3.5" strokeWidth={1.75} /> Fast charge
              </div>
            </div>
          </div>
          {/* small floating solar card */}
          <div className="absolute right-0 top-4 flex items-center gap-2 rounded-card border border-line bg-card/95 px-3 py-2 shadow-depth2 backdrop-blur [transform:translateZ(72px)]">
            <Lightbulb className="h-5 w-5 text-ink-muted" strokeWidth={1.75} aria-hidden="true" />
            <span className="text-xs font-bold">Solar light</span>
          </div>
        </motion.div>
      </motion.div>
    </div>
  );
}
