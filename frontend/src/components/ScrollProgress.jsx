import { motion, useScroll, useSpring } from "framer-motion";

/** Thin progress bar at the top of the page. It follows the scroll position. */
export default function ScrollProgress() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 120, damping: 28, mass: 0.4 });
  return (
    <motion.div
      aria-hidden="true"
      className="fixed inset-x-0 top-0 z-[100] h-[3px] origin-left bg-ink"
      style={{ scaleX }}
    />
  );
}
