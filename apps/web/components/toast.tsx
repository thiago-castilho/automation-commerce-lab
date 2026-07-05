"use client";

import { useCallback, useEffect, useState } from "react";

export type ToastTone = "success" | "error";
export type ToastState = { text: string; tone: ToastTone };

const TOAST_DURATION_MS = 5000;

export function useToast() {
  const [toast, setToast] = useState<ToastState | null>(null);
  const showToast = useCallback((text: string, tone: ToastTone = "success") => {
    setToast({ text, tone });
  }, []);
  const clearToast = useCallback(() => setToast(null), []);
  return { toast, showToast, clearToast };
}

export function Toast({ toast, onClose, testId }: { toast: ToastState; onClose: () => void; testId?: string }) {
  useEffect(() => {
    const timer = setTimeout(onClose, TOAST_DURATION_MS);
    return () => clearTimeout(timer);
  }, [toast, onClose]);

  return (
    <output role="status" className={`toast-popup ${toast.tone}`} data-testid={testId}>
      <span>{toast.text}</span>
      <button type="button" className="toast-close" aria-label="Dismiss notification" onClick={onClose}>
        ×
      </button>
    </output>
  );
}
