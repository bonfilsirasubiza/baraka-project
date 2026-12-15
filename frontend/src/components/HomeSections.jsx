import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown, ChevronLeft, ChevronRight, Quote, Star } from "lucide-react";
import { cn } from "../lib/cn";
import { Eyebrow } from "./ui";
import { Reveal } from "./Reveal";

const TESTIMONIALS = [
  { name: "Aline U.", place: "Huye", text: "I bought a phone and asked for Irembo help in the same visit. Everything was clear, and I paid by Mobile Money.", stars: 5 },
  { name: "Jean B.", place: "Gasabo", text: "My radio arrived the next day. The shop called me before the rider left, so I knew when to expect it.", stars: 5 },
  { name: "Mugisha E.", place: "Nyarugenge", text: "I needed help with an RRA declaration. They confirmed the price first. No surprises after.", stars: 4 },
  { name: "Sandrine K.", place: "Musanze", text: "The solar light and power bank work well at home. Friendly staff, and the prices are in the open.", stars: 5 },
];

export function TestimonialCarousel() {
  const [[index, direction], setState] = useState([0, 0]);
  const [paused, setPaused] = useState(false);
  const [reduced] = useState(() => Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches));
  const count = TESTIMONIALS.length;

  const go = useCallback((next) => {
    setState(([current]) => {
      const target = ((next % count) + count) % count;
      return [target, target === current ? 0 : target > current ? 1 : -1];
    });
  }, [count]);

  useEffect(() => {
    if (paused || reduced) return undefined;
    const t = setInterval(() => go(index + 1), 6000);
    return () => clearInterval(t);
  }, [paused, reduced, index, go]);

  const item = TESTIMONIALS[index];

  return (
    <div
      className="card mx-auto max-w-2xl text-center"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      aria-roledescription="carousel"
      aria-label="Customer stories"
    >
      <Quote className="mx-auto h-6 w-6 text-ink-muted" strokeWidth={1.75} aria-hidden="true" />
      <div className="relative mt-3 min-h-24">
        <AnimatePresence initial={false} custom={direction} mode="wait">
          <motion.figure
            key={index}
            custom={direction}
            initial={{ opacity: 0, x: direction * 32 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: direction * -32 }}
            transition={{ duration: reduced ? 0 : 0.35, ease: "easeOut" }}
          >
            <blockquote className="text-base font-medium leading-relaxed sm:text-lg">“{item.text}”</blockquote>
            <figcaption className="mt-3">
              <span className="flex items-center justify-center gap-0.5" aria-label={`${item.stars} out of 5 stars`}>
                {Array.from({ length: 5 }, (_, i) => (
                  <Star key={i} className={cn("h-4 w-4", i < item.stars ? "fill-warning text-warning" : "fill-transparent text-line")} aria-hidden="true" />
                ))}
              </span>
              <span className="mt-1 block text-sm font-bold">{item.name}</span>
              <span className="text-xs text-ink-muted">{item.place}</span>
            </figcaption>
          </motion.figure>
        </AnimatePresence>
      </div>
      <div className="mt-4 flex items-center justify-center gap-2">
        <button type="button" onClick={() => go(index - 1)} aria-label="Previous story"
          className="btn-icon border border-line bg-card shadow-e1 active:scale-95">
          <ChevronLeft className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
        </button>
        <div className="flex items-center gap-1.5" role="group" aria-label="Choose story">
          {TESTIMONIALS.map((t, i) => (
            <button key={t.name} type="button" onClick={() => go(i)} aria-label={`Story ${i + 1}: ${t.name}`}
              aria-current={i === index ? "true" : undefined}
              className={cn("h-2.5 rounded-full transition-all", i === index ? "w-6 bg-ink" : "w-2.5 bg-ink/30 hover:bg-ink/55")} />
          ))}
        </div>
        <button type="button" onClick={() => go(index + 1)} aria-label="Next story"
          className="btn-icon border border-line bg-card shadow-e1 active:scale-95">
          <ChevronRight className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

const FAQS = [
  { q: "How much does a service cost?", a: "Price depends on the service you need. Send a request, and we confirm the price with you before any work starts. Official fees, if any, are paid to the institution." },
  { q: "How do I pay for a product?", a: "You can pay by card, MTN MoMo, Airtel Money, bank transfer, or cash when we deliver. The total is shown at checkout before you pay." },
  { q: "Do you deliver outside Huye?", a: "Yes. We deliver from our Huye store to districts across Rwanda. The fee and time depend on your zone, and you see them at checkout." },
  { q: "Can you help me with Irembo, RRA or RSSB?", a: "Yes. We help with Irembo, RRA, RDB, RSSB, RURA, bank agent and Mobile Money. BARAKA is a private business, not an official government platform." },
  { q: "What if my product stops working?", a: "Many products carry a warranty. You can check your warranty on the support page, or open a support ticket and we will help you." },
];

export function FaqAccordion() {
  const [open, setOpen] = useState(0);
  return (
    <div className="mx-auto max-w-3xl divide-y divide-line rounded-card border border-line bg-card shadow-e1">
      {FAQS.map((f, i) => {
        const isOpen = open === i;
        return (
          <div key={f.q}>
            <h3>
              <button
                type="button"
                aria-expanded={isOpen}
                aria-controls={`faq-panel-${i}`}
                id={`faq-button-${i}`}
                onClick={() => setOpen(isOpen ? -1 : i)}
                className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left text-sm font-bold hover:bg-elevated sm:text-base"
              >
                {f.q}
                <ChevronDown className={cn("h-5 w-5 shrink-0 text-ink-muted transition-transform duration-300", isOpen && "rotate-180")} strokeWidth={1.75} aria-hidden="true" />
              </button>
            </h3>
            <AnimatePresence initial={false}>
              {isOpen && (
                <motion.div
                  id={`faq-panel-${i}`}
                  role="region"
                  aria-labelledby={`faq-button-${i}`}
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.28, ease: "easeOut" }}
                  className="overflow-hidden"
                >
                  <p className="px-5 pb-5 text-sm leading-relaxed text-ink-muted">{f.a}</p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        );
      })}
    </div>
  );
}

export function TestimonialsSection() {
  return (
    <section className="section" aria-labelledby="testimonials-heading">
      <Reveal>
        <Eyebrow>Customer stories</Eyebrow>
        <h2 id="testimonials-heading" className="h2">What customers say</h2>
        <TestimonialCarousel />
      </Reveal>
    </section>
  );
}

export function FaqSection() {
  return (
    <section className="section" aria-labelledby="faq-heading">
      <Reveal>
        <Eyebrow>Questions</Eyebrow>
        <h2 id="faq-heading" className="h2">Frequently asked questions</h2>
        <FaqAccordion />
      </Reveal>
    </section>
  );
}

