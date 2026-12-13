"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  FiAlertCircle,
  FiCheckCircle,
  FiInfo,
  FiX,
} from "react-icons/fi";
import { cx } from "./ui";

type ToastTone = "success" | "error" | "info";

interface ToastItem {
  id: number;
  tone: ToastTone;
  title: string;
  description?: string;
}

interface ToastApi {
  success: (title: string, description?: string) => void;
  error: (title: string, description?: string) => void;
  info: (title: string, description?: string) => void;
  dismiss: (id: number) => void;
}

const ToastContext = createContext<ToastApi | null>(null);

const TOAST_DURATION = 4500;

const toneStyles: Record<
  ToastTone,
  {
    icon: typeof FiCheckCircle;
    iconClass: string;
    borderClass: string;
  }
> = {
  success: {
    icon: FiCheckCircle,
    iconClass: "text-green-600",
    borderClass: "border-l-green-500",
  },
  error: {
    icon: FiAlertCircle,
    iconClass: "text-red-600",
    borderClass: "border-l-red-500",
  },
  info: {
    icon: FiInfo,
    iconClass: "text-blue-600",
    borderClass: "border-l-blue-500",
  },
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const nextIdRef = useRef(0);
  const timersRef = useRef(new Map<number, number>());

  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));

    const timer = timersRef.current.get(id);
    if (timer) {
      window.clearTimeout(timer);
      timersRef.current.delete(id);
    }
  }, []);

  const push = useCallback(
    (tone: ToastTone, title: string, description?: string) => {
      const id = ++nextIdRef.current;

      setToasts((current) => [
        ...current.slice(-4),
        { id, tone, title, description },
      ]);

      const timer = window.setTimeout(() => dismiss(id), TOAST_DURATION);
      timersRef.current.set(id, timer);
    },
    [dismiss],
  );

  useEffect(() => {
    return () => {
      for (const timer of timersRef.current.values()) {
        window.clearTimeout(timer);
      }
      timersRef.current.clear();
    };
  }, []);

  const api = useMemo<ToastApi>(
    () => ({
      success: (title, description) => push("success", title, description),
      error: (title, description) => push("error", title, description),
      info: (title, description) => push("info", title, description),
      dismiss,
    }),
    [dismiss, push],
  );

  return (
    <ToastContext.Provider value={api}>
      {children}

      <div className="pointer-events-none fixed inset-x-0 top-4 z-[100] flex flex-col items-center gap-2 px-4 sm:items-end sm:px-6">
        {toasts.map((toast) => {
          const tone = toneStyles[toast.tone];
          const Icon = tone.icon;

          return (
            <div
              key={toast.id}
              role="status"
              aria-live="polite"
              className={cx(
                "toast-enter pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-xl border border-l-4 border-gray-200 bg-white p-4 shadow-xl",
                tone.borderClass,
              )}
            >
              <Icon
                className={cx("mt-0.5 h-5 w-5 shrink-0", tone.iconClass)}
              />

              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-gray-900">
                  {toast.title}
                </p>
                {toast.description && (
                  <p className="mt-0.5 whitespace-pre-wrap text-xs leading-relaxed text-gray-600">
                    {toast.description}
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={() => dismiss(toast.id)}
                className="rounded-full p-1 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-700"
                aria-label="Fechar notificação"
              >
                <FiX className="h-4 w-4" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);

  if (!context) {
    throw new Error("useToast deve ser usado dentro de ToastProvider.");
  }

  return context;
}
