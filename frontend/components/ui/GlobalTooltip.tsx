"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

const TOOLTIP_ATTR = "data-tooltip";
const SHOW_DELAY_MS = 300;
const WARM_DELAY_MS = 80;
const WARM_WINDOW_MS = 350;
const VIEWPORT_PADDING = 8;
const OFFSET_PX = 8;

interface ActiveTooltip {
  text: string;
  anchor: HTMLElement;
}

function promoteTitle(el: Element): string | null {
  if (!(el instanceof HTMLElement)) return null;
  if (!el.hasAttribute("title")) return el.getAttribute(TOOLTIP_ATTR);

  const raw = el.getAttribute("title") ?? "";
  el.removeAttribute("title");

  const text = raw.trim();
  if (!text) {
    el.removeAttribute(TOOLTIP_ATTR);
    return null;
  }

  el.setAttribute(TOOLTIP_ATTR, text);
  // Preserve accessible label if element had none and relied on title.
  if (
    !el.hasAttribute("aria-label") &&
    !el.hasAttribute("aria-labelledby") &&
    (el.tagName === "BUTTON" || el.tagName === "A") &&
    !(el.textContent ?? "").trim()
  ) {
    el.setAttribute("aria-label", text);
  }
  return text;
}

function sweepTitles(root: ParentNode) {
  if (root instanceof HTMLElement && root.hasAttribute("title")) {
    promoteTitle(root);
  }
  root.querySelectorAll("[title]").forEach((el) => {
    promoteTitle(el);
  });
}

function findTooltipAnchor(target: EventTarget | null): HTMLElement | null {
  if (!(target instanceof Element)) return null;
  let node: Element | null = target;
  while (node && node !== document.body) {
    if (node instanceof HTMLElement) {
      if (node.hasAttribute("title")) {
        const promoted = promoteTitle(node);
        if (promoted) return node;
      }
      const existing = node.getAttribute(TOOLTIP_ATTR);
      if (existing && existing.trim()) return node;
    }
    node = node.parentElement;
  }
  return null;
}

export function GlobalTooltip() {
  const [mounted, setMounted] = useState(false);
  const [active, setActive] = useState<ActiveTooltip | null>(null);
  const [coords, setCoords] = useState<{ top: number; left: number; placement: "top" | "bottom" } | null>(null);
  const tipRef = useRef<HTMLDivElement | null>(null);
  const showTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const activeAnchorRef = useRef<HTMLElement | null>(null);
  const lastHideAtRef = useRef<number>(0);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) return;

    const clearTimer = () => {
      if (showTimerRef.current !== null) {
        clearTimeout(showTimerRef.current);
        showTimerRef.current = null;
      }
    };

    const hide = (recordWarm = true) => {
      clearTimer();
      if (activeAnchorRef.current) {
        if (recordWarm) lastHideAtRef.current = Date.now();
        activeAnchorRef.current = null;
      }
      setActive(null);
      setCoords(null);
    };

    const scheduleShow = (anchor: HTMLElement) => {
      const text = anchor.getAttribute(TOOLTIP_ATTR)?.trim();
      if (!text) return;

      clearTimer();
      if (activeAnchorRef.current === anchor) {
        setActive({ text, anchor });
        return;
      }

      activeAnchorRef.current = anchor;
      const isWarm = Date.now() - lastHideAtRef.current < WARM_WINDOW_MS;
      showTimerRef.current = setTimeout(() => {
        showTimerRef.current = null;
        if (!anchor.isConnected) {
          hide(false);
          return;
        }
        const latest = anchor.getAttribute(TOOLTIP_ATTR)?.trim();
        if (!latest) {
          hide(false);
          return;
        }
        setActive({ text: latest, anchor });
      }, isWarm ? WARM_DELAY_MS : SHOW_DELAY_MS);
    };

    // Initial pass converts every existing HTML title so OS tooltips never pop up.
    sweepTitles(document.body);

    const observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        if (mutation.type === "attributes" && mutation.attributeName === "title") {
          const el = mutation.target;
          if (el instanceof HTMLElement && el.hasAttribute("title")) {
            const nextText = promoteTitle(el);
            if (activeAnchorRef.current === el) {
              if (nextText) {
                setActive((prev) => (prev && prev.anchor === el ? { text: nextText, anchor: el } : prev));
              } else {
                hide(false);
              }
            }
          }
        } else if (mutation.type === "childList") {
          mutation.addedNodes.forEach((node) => {
            if (node instanceof HTMLElement) {
              sweepTitles(node);
            }
          });
          if (activeAnchorRef.current && !activeAnchorRef.current.isConnected) {
            hide(false);
          }
        }
      }
    });

    observer.observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["title"],
    });

    const onPointerOver = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      const anchor = findTooltipAnchor(e.target);
      if (!anchor) {
        if (activeAnchorRef.current) hide();
        return;
      }
      if (activeAnchorRef.current === anchor) return;
      scheduleShow(anchor);
    };

    const onPointerOut = (e: PointerEvent) => {
      const current = activeAnchorRef.current;
      if (!current) return;
      const related = e.relatedTarget;
      if (related instanceof Node && current.contains(related)) return;
      hide();
    };

    const onPointerDown = () => hide(false);
    const onScroll = (e: Event) => {
      const current = activeAnchorRef.current;
      if (!current) return;
      const target = e.target;
      if (target === document || target === window || (target instanceof Node && target.contains(current))) {
        hide(false);
      }
    };
    const onResize = () => hide(false);

    const onFocusIn = (e: FocusEvent) => {
      const anchor = findTooltipAnchor(e.target);
      if (!anchor) return;
      try {
        if (!anchor.matches(":focus-visible")) return;
      } catch {
        return;
      }
      scheduleShow(anchor);
    };

    const onFocusOut = () => hide();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") hide(false);
    };

    document.addEventListener("pointerover", onPointerOver, true);
    document.addEventListener("pointerout", onPointerOut, true);
    document.addEventListener("pointerdown", onPointerDown, true);
    document.addEventListener("focusin", onFocusIn, true);
    document.addEventListener("focusout", onFocusOut, true);
    document.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", onResize);

    return () => {
      clearTimer();
      observer.disconnect();
      document.removeEventListener("pointerover", onPointerOver, true);
      document.removeEventListener("pointerout", onPointerOut, true);
      document.removeEventListener("pointerdown", onPointerDown, true);
      document.removeEventListener("focusin", onFocusIn, true);
      document.removeEventListener("focusout", onFocusOut, true);
      document.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", onResize);
    };
  }, [mounted]);

  useLayoutEffect(() => {
    if (!active || !tipRef.current) return;

    const anchorRect = active.anchor.getBoundingClientRect();
    const tipRect = tipRef.current.getBoundingClientRect();

    const spaceBelow = window.innerHeight - anchorRect.bottom;
    const spaceAbove = anchorRect.top;
    const placement: "top" | "bottom" =
      spaceBelow >= tipRect.height + OFFSET_PX + VIEWPORT_PADDING || spaceBelow >= spaceAbove
        ? "bottom"
        : "top";

    const rawTop =
      placement === "bottom"
        ? anchorRect.bottom + OFFSET_PX
        : anchorRect.top - tipRect.height - OFFSET_PX;

    const top = Math.max(
      VIEWPORT_PADDING,
      Math.min(rawTop, window.innerHeight - tipRect.height - VIEWPORT_PADDING)
    );

    const rawLeft = anchorRect.left + anchorRect.width / 2 - tipRect.width / 2;
    const left = Math.max(
      VIEWPORT_PADDING,
      Math.min(rawLeft, window.innerWidth - tipRect.width - VIEWPORT_PADDING)
    );

    setCoords({ top, left, placement });
  }, [active]);

  if (!mounted || !active) return null;

  return createPortal(
    <div
      ref={tipRef}
      role="tooltip"
      style={{
        top: coords?.top ?? -9999,
        left: coords?.left ?? -9999,
        visibility: coords ? "visible" : "hidden",
      }}
      className="cc-tooltip pointer-events-none fixed z-[10000] max-w-[260px] break-words rounded-lg border border-border bg-popover/95 px-2.5 py-1.5 text-[11.5px] font-medium leading-snug tracking-[-0.01em] text-popover-foreground shadow-[0_10px_28px_-8px_rgba(0,0,0,0.55)] backdrop-blur-md"
    >
      {active.text}
    </div>,
    document.body
  );
}
