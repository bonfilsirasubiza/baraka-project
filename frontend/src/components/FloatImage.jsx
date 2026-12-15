import { motion } from "framer-motion";
import { useCalmMotion } from "../lib/theme";
import { cn } from "../lib/cn";

/** Floating product image: a gentle up and down motion with a soft shadow under it. Still for reduced-motion users. */
export default function FloatImage({ children, className }) {
  const calm = useCalmMotion();
  return (
    <div className={cn("relative", className)}>
      <motion.div
        animate={calm ? undefined : { y: [0, -7, 0] }}
        transition={calm ? undefined : { duration: 4.5, repeat: Infinity, ease: "easeInOut" }}
      >
        {children}
      </motion.div>
      {!calm && <div aria-hidden="true" className="mx-auto mt-2 h-2.5 w-3/5 rounded-full bg-ink/10 blur-md" />}
    </div>
  );
}
