"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { FiAlertTriangle, FiHelpCircle } from "react-icons/fi";
import { Button, cx } from "./ui";

export interface ConfirmOptions {
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: "danger" | "primary";
}

type ConfirmFn = (options: ConfirmOptions) => Promise<boolean>;

const ConfirmContext = createContext<ConfirmFn | null>(null);

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [request, setRequest] = useState<{
    options: ConfirmOptions;
    resolve: (value: boolean) => void;
  } | null>(null);
  const cancelButtonRef = useRef<HTMLButtonElement>(null);

  const confirm = useCallback<ConfirmFn>((options) => {
    return new Promise<boolean>((resolve) => {
      setRequest((current) => {
        current?.resolve(false);
        return { options, resolve };
      });
    });
  }, []);

  const finish = useCallback((value: boolean) => {
    setRequest((current) => {
      current?.resolve(value);
      return null;
    });
  }, []);

  useEffect(() => {
    if (!request) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") finish(false);
    };

    window.addEventListener("keydown", handleKeyDown);
    const timer = window.setTimeout(() => {
      cancelButtonRef.current?.focus();
    }, 0);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.clearTimeout(timer);
    };
  }, [finish, request]);

  const tone = request?.options.tone ?? "danger";
  const Icon = tone === "danger" ? FiAlertTriangle : FiHelpCircle;

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}

      {request && (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center bg-gray-900/50 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) finish(false);
          }}
        >
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="confirm-title"
            aria-describedby={
              request.options.description ? "confirm-description" : undefined
            }
            className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl"
          >
            <div className="flex gap-4 p-6">
              <div
                className={cx(
                  "flex h-11 w-11 shrink-0 items-center justify-center rounded-full",
                  tone === "danger"
                    ? "bg-red-50 text-red-600"
                    : "bg-blue-50 text-blue-600",
                )}
              >
                <Icon className="h-5 w-5" />
              </div>

              <div className="min-w-0">
                <h2
                  id="confirm-title"
                  className="text-lg font-bold text-gray-900"
                >
                  {request.options.title}
                </h2>
                {request.options.description && (
                  <p
                    id="confirm-description"
                    className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-gray-600"
                  >
                    {request.options.description}
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap justify-end gap-2 border-t border-gray-200 bg-gray-50 px-6 py-4">
              <button
                ref={cancelButtonRef}
                type="button"
                onClick={() => finish(false)}
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-700 transition-colors hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gray-400 focus-visible:ring-offset-2"
              >
                {request.options.cancelLabel ?? "Cancelar"}
              </button>
              <Button
                variant={tone === "danger" ? "dangerSolid" : "primary"}
                onClick={() => finish(true)}
              >
                {request.options.confirmLabel ?? "Confirmar"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </ConfirmContext.Provider>
  );
}

export function useConfirm() {
  const confirm = useContext(ConfirmContext);

  if (!confirm) {
    throw new Error("useConfirm deve ser usado dentro de ConfirmProvider.");
  }

  return confirm;
}
