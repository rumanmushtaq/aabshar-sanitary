"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

/**
 * Page motion, one place for every page:
 * - Reveal: section headings and anything with .rise fade up as they scroll in, siblings one after another.
 *   Only elements below the fold at load are hidden first, so nothing on screen ever flickers.
 * - Spotlight: a soft brass light follows the pointer over dark cards (.way, .tankf).
 * All of it is off when the visitor asks for reduced motion.
 */
export function Effects() {
  const pathname = usePathname();

  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const cleanups: (() => void)[] = [];
    let frame = 0;
    const start = () => (frame = requestAnimationFrame(() => {
      /* reveal */
      const targets = [...document.querySelectorAll<HTMLElement>("main .rise, main .band .head, main .feats .feat, main .steps > *")];
      const io = new IntersectionObserver(
        (entries) => {
          for (const e of entries) {
            if (!e.isIntersecting) continue;
            e.target.classList.add("rv-in");
            io.unobserve(e.target);
          }
        },
        { rootMargin: "0px 0px -8% 0px", threshold: 0.08 },
      );
      for (const el of targets) {
        if (el.classList.contains("rv")) continue;
        if (el.getBoundingClientRect().top < innerHeight * 0.92) continue; // already on screen: leave as is
        const sibs = el.parentElement ? [...el.parentElement.children].filter((c) => targets.includes(c as HTMLElement)) : [];
        el.style.setProperty("--rv-d", Math.min(sibs.indexOf(el), 6) * 80 + "ms");
        el.classList.add("rv");
        io.observe(el);
      }
      cleanups.push(() => io.disconnect());

      /* spotlight */
      if (matchMedia("(hover: hover)").matches) {
        for (const el of document.querySelectorAll<HTMLElement>(".way, .tankf")) {
          const move = (ev: PointerEvent) => {
            const r = el.getBoundingClientRect();
            el.style.setProperty("--mx", ev.clientX - r.left + "px");
            el.style.setProperty("--my", ev.clientY - r.top + "px");
          };
          el.addEventListener("pointermove", move);
          cleanups.push(() => el.removeEventListener("pointermove", move));
        }
      }
    }));
    // Wait for the full page load so React has finished hydrating before classes are added.
    if (document.readyState === "complete") start();
    else addEventListener("load", start, { once: true });
    return () => {
      removeEventListener("load", start);
      cancelAnimationFrame(frame);
      cleanups.forEach((c) => c());
    };
  }, [pathname]);

  return null;
}
