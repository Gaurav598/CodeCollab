"use client";

import { useToastStore } from "@/store/toastStore";
import { AnimatePresence, motion } from "framer-motion";
import { useEffect } from "react";
import { CheckCircle2, XCircle, Info, X } from "lucide-react";

export function ToastProvider() {
  const { toasts, removeToast } = useToastStore();

  return (
    <div className="pointer-events-none fixed bottom-5 right-5 z-[110] flex flex-col gap-2">
      <AnimatePresence mode="popLayout">
        {toasts.map((toast) => (
          <ToastItem key={toast.id} toast={toast} removeToast={removeToast} />
        ))}
      </AnimatePresence>
    </div>
  );
}

function ToastItem({
  toast,
  removeToast,
}: {
  toast: { id: string; message: string; type: "success" | "error" | "info" };
  removeToast: (id: string) => void;
}) {
  useEffect(() => {
    const timer = setTimeout(() => {
      removeToast(toast.id);
    }, 3000);
    return () => clearTimeout(timer);
  }, [toast.id, removeToast]);

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 12, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 6, scale: 0.96, transition: { duration: 0.16 } }}
      className="pointer-events-auto flex min-w-[260px] max-w-sm items-center gap-2.5 rounded-xl border border-border bg-card/95 px-3.5 py-2.5 text-sm shadow-elevated backdrop-blur-md"
    >
      {toast.type === "success" && <CheckCircle2 className="shrink-0 text-success" size={16} />}
      {toast.type === "error" && <XCircle className="shrink-0 text-destructive" size={16} />}
      {toast.type === "info" && <Info className="shrink-0 text-accent" size={16} />}
      <span className="flex-1 text-[13px] font-medium text-card-foreground">{toast.message}</span>
      <button
        type="button"
        onClick={() => removeToast(toast.id)}
        aria-label="Dismiss notification"
        className="rounded p-0.5 text-muted-foreground transition hover:bg-muted hover:text-foreground"
      >
        <X size={13} />
      </button>
    </motion.div>
  );
}
