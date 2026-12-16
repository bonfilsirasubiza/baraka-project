import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion, useScroll, useTransform } from "framer-motion";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { HERO_SLIDES } from "../data/images";
import { cn } from "../lib/cn";
import SmartImage from "./SmartImage";
import Hero3D from "./Hero3D";

const EYEBROWS = { electronics: "Electronics", services: "Services", solar: "Solar and power", money: "Mobile Money and Bank Agent" };

/**
 * Full-width hero slideshow: autoplay every 5 seconds, pause on hover,
 * touch, focus and for reduced-motion users. Arrows, dots, swipe and
 * keyboard arrows are all supported.
 */
export default function HeroSlideshow({ slides = HERO_SLIDES }) {
  const [[index, direction], setState] = useState([0, 0]);
  const [paused, setPaused] = useState(false);
  const [reduced] = useState(() => Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches));
  const touchX = useRef(null);
  const sectionRef = useRef(null);
  const { scrollYProgress } = useScroll({ target: sectionRef, offset: ["start start", "end start"] });
  const parallaxY = useTransform(scrollYProgress, [0, 1], [0, reduced ? 0 : 36]);
  const count = slides.length;

  const go = useCallback((next) => {
    setState(([current]) => {
      const target = ((next % count) + count) % count;
      return [target, target === current ? 0 : target > current ? 1 : -1];
    });
  }, [count]);

  useEffect(() => {
    if (paused || reduced || count < 2) return undefined;
    const t = setInterval(() => go(index + 1), 5000);
    return () => clearInterval(t);
  }, [paused, reduced, count, index, go]);

  const slide = slides[index];
  const variants = {
    enter: (d) => ({ opacity: 0, x: d * 48 }),
    center: { opacity: 1, x: 0 },
    exit: (d) => ({ opacity: 0, x: d * -48 }),
  };

  return (
    <section
      ref={sectionRef}
      aria-roledescription="carousel"
      aria-label="Featured from Baraka"
      tabIndex={0}
      className="relative z-0 isolate outline-none focus-visible:ring-2 focus-visible:ring-ink"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") { e.preventDefault(); go(index + 1); }
        if (e.key === "ArrowLeft") { e.preventDefault(); go(index - 1); }
      }}
      onTouchStart={(e) => { touchX.current = e.touches[0].clientX; setPaused(true); }}
      onTouchEnd={(e) => {
        if (touchX.current == null) return;
        const dx = e.changedTouches[0].clientX - touchX.current;
        touchX.current = null;
        if (dx > 40) go(index - 1);
        else if (dx < -40) go(index + 1);
      }}
    >
      <div className="relative aspect-[4/5] overflow-hidden rounded-card border border-line bg-elevated shadow-e1 sm:aspect-[16/9] lg:aspect-[21/9]">
        <AnimatePresence initial={false} custom={direction} mode="popLayout">
          <motion.div
            key={slide.key}
            custom={direction}
            variants={variants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ duration: reduced ? 0 : 0.5, ease: "easeOut" }}
            className="absolute inset-0"
          >
            <motion.div style={{ y: parallaxY }} className="absolute inset-0 scale-105">
              <SmartImage src={slide.image} fallback={slide.fallback} alt={slide.alt} eager={index === 0} className="absolute inset-0 h-full w-full" imgClassName="group-hover:scale-105" />
            </motion.div>
            <div aria-hidden="true" className="absolute inset-0 bg-white/40" />
            {index === 0 && (
              <div className="absolute right-6 top-1/2 hidden -translate-y-1/2 lg:block xl:right-16">
                <Hero3D />
              </div>
            )}
            <div className="absolute inset-0 flex items-end p-4 sm:items-center sm:p-8">
              <div className="max-w-xl rounded-card border border-line bg-card/92 p-5 shadow-e2 backdrop-blur sm:p-7">
                <p className="eyebrow">{EYEBROWS[slide.key] || "Baraka"}</p>
                {index === 0
                  ? <h1 className="text-2xl font-extrabold leading-tight tracking-tight sm:text-4xl">{slide.title}</h1>
                  : <h2 className="text-2xl font-extrabold leading-tight tracking-tight sm:text-4xl">{slide.title}</h2>}
                <p className="mt-2 text-sm text-ink-muted sm:text-base">{slide.text}</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Link to={slide.primary.to} className="btn-primary btn-sm sm:btn-lg">{slide.primary.label}</Link>
                  {slide.secondary && <Link to={slide.secondary.to} className="btn-outline btn-sm sm:btn-lg">{slide.secondary.label}</Link>}
                </div>
              </div>
            </div>
          </motion.div>
        </AnimatePresence>

        <div className="absolute inset-y-0 left-3 hidden items-center sm:flex">
          <button type="button" onClick={() => go(index - 1)} aria-label="Previous slide"
            className="grid h-11 w-11 place-items-center rounded-full border border-line bg-card text-ink shadow-e2 transition hover:bg-elevated active:scale-95">
            <ChevronLeft className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>
        <div className="absolute inset-y-0 right-3 hidden items-center sm:flex">
          <button type="button" onClick={() => go(index + 1)} aria-label="Next slide"
            className="grid h-11 w-11 place-items-center rounded-full border border-line bg-card text-ink shadow-e2 transition hover:bg-elevated active:scale-95">
            <ChevronRight className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        <div className="absolute inset-x-0 bottom-3 flex items-center justify-center gap-1.5" role="group" aria-label="Choose slide">
          {slides.map((s, i) => (
            <button
              key={s.key}
              type="button"
              onClick={() => go(i)}
              aria-label={`Go to slide ${i + 1}: ${s.title}`}
              aria-current={i === index ? "true" : undefined}
              className={cn("h-2.5 rounded-full transition-all", i === index ? "w-7 bg-ink" : "w-2.5 bg-ink/35 hover:bg-ink/60")}
            />
          ))}
        </div>
        <p className="sr-only" role="status">Slide {index + 1} of {count}: {slide.title}</p>
      </div>
    </section>
  );
}
