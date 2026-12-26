"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { HeroHeadline } from "./HeroHeadline";
import { HeroEditorMockup } from "./HeroEditorMockup";

export function HeroSection() {
  const parallaxRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number | null>(null);
  const enabledRef = useRef(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => {
      enabledRef.current = true;
    }, 1050);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 80);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const handleMouseMove = useCallback((e: React.MouseEvent<HTMLElement>) => {
    if (!enabledRef.current || rafRef.current !== null) return;
    const { clientX, clientY } = e;
    const rect = e.currentTarget.getBoundingClientRect();

    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      if (!parallaxRef.current) return;
      const x = (clientX - rect.left) / rect.width - 0.5;
      const y = (clientY - rect.top) / rect.height - 0.5;
      parallaxRef.current.style.transform = [
        "perspective(1200px)",
        `rotateY(${x * 8}deg)`,
        `rotateX(${-y * 4.5}deg)`,
        `translate3d(${x * 16}px, ${y * 10}px, 0)`,
      ].join(" ");
    });
  }, []);

  const handleMouseLeave = useCallback(() => {
    if (!parallaxRef.current) return;
    parallaxRef.current.style.transition = "transform 0.75s cubic-bezier(0.16, 1, 0.3, 1)";
    parallaxRef.current.style.transform = "perspective(1200px) rotateY(-4deg) rotateX(2deg) translate3d(0,0,0)";
    const t = setTimeout(() => {
      if (parallaxRef.current) parallaxRef.current.style.transition = "";
    }, 760);
    return () => clearTimeout(t);
  }, []);

  return (
    <section
      className="relative flex min-h-svh items-center overflow-hidden pt-24 pb-16 lg:py-0 lg:pt-20"
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      aria-label="CollabCode — real-time collaborative IDE"
    >
      <div className="relative z-10 mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-[1.02fr_1fr] lg:gap-10 xl:gap-16">
          <HeroHeadline />

          <div className="cc-mockup-enter flex items-center justify-center lg:justify-end">
            <div
              ref={parallaxRef}
              className="w-full max-w-[580px]"
              style={{
                willChange: "transform",
                transform: "perspective(1200px) rotateY(-4deg) rotateX(2deg)",
              }}
            >
              <HeroEditorMockup />
            </div>
          </div>
        </div>
      </div>

      <div
        className="pointer-events-none absolute bottom-6 left-0 right-0 flex justify-center"
        aria-hidden="true"
        style={{ opacity: scrolled ? 0 : 1, transition: "opacity 0.45s ease" }}
      >
        <div className="cc-scroll-bounce flex flex-col items-center gap-1">
          <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground/70">
            Scroll
          </span>
          <ChevronDown size={18} className="text-primary" strokeWidth={2} />
        </div>
      </div>
    </section>
  );
}
