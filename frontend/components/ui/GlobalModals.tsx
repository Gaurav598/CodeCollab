"use client";

import React, { useEffect, useRef, useState } from "react";
import { useModalStore } from "@/store/modalStore";

export function GlobalModals() {
  const { type, title, message, defaultValue, isOpen, close } = useModalStore();
  const [inputValue, setInputValue] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (isOpen && type === "prompt") {
      setInputValue(defaultValue || "");
      setTimeout(() => {
        const el = inputRef.current;
        if (!el) return;
        el.focus();
        const len = el.value.length;
        el.setSelectionRange(len, len);
      }, 40);
    } else if (isOpen && type === "confirm") {
      setTimeout(() => cancelRef.current?.focus(), 40);
    }
  }, [isOpen, type, defaultValue]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        close(type === "prompt" ? null : type === "alert" ? undefined : false);
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, type, close]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    close(type === "prompt" ? inputValue : true);
  };

  const handleCancel = () => {
    close(type === "prompt" ? null : type === "alert" ? undefined : false);
  };

  const handleOk = () => {
    close(type === "prompt" ? inputValue : type === "alert" ? undefined : true);
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget && type !== "alert") handleCancel();
      }}
      role="presentation"
    >
      <div
        className="w-full max-w-md overflow-hidden rounded-xl border border-border bg-card shadow-elevated"
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
        aria-describedby={message ? "modal-desc" : undefined}
      >
        <div className="p-5">
          <h2 id="modal-title" className="text-base font-semibold tracking-tight text-card-foreground">
            {title}
          </h2>
          {message && (
            <p id="modal-desc" className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
              {message}
            </p>
          )}

          {type === "prompt" && (
            <form id="modal-form" onSubmit={handleSubmit} className="mt-4">
              <input
                ref={inputRef}
                type="text"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-ring/25"
                autoComplete="off"
              />
            </form>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-border bg-surface px-5 py-3">
          {type !== "alert" && (
            <button
              ref={cancelRef}
              type="button"
              onClick={handleCancel}
              className="rounded-lg border border-border bg-card px-3.5 py-1.5 text-xs font-medium text-foreground transition hover:bg-muted"
            >
              Cancel
            </button>
          )}
          <button
            type={type === "prompt" ? "submit" : "button"}
            form={type === "prompt" ? "modal-form" : undefined}
            onClick={type === "confirm" || type === "alert" ? handleOk : undefined}
            className="rounded-lg bg-primary px-3.5 py-1.5 text-xs font-semibold text-primary-foreground transition hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            autoFocus={type === "alert"}
          >
            {type === "confirm" ? "Confirm" : type === "alert" ? "OK" : "Continue"}
          </button>
        </div>
      </div>
    </div>
  );
}
