"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ClipLoader } from "react-spinners";
import { api } from "@/config";
import type {
  IConnectResponse,
  IConnectionSnapshot,
  IDiagnostics,
} from "@/config";
import ConnectionDiagnosticsPanel from "@/components/ConnectionDiagnosticsPanel";
import { useConfirm } from "@/components/ConfirmProvider";
import {
  buildDiagnosticsReport,
  connectionStateMeta,
  formatDuration,
  formatQrAge,
  mapConnectionError,
  mapSnapshotError,
  validateStatusPayload,
  type ConnectionAction,
  type DiagnosticEvent,
  type DiagnosticLevel,
  type MappedConnectionError,
} from "@/lib/connectionDiagnostics";

const API_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "(NEXT_PUBLIC_API_URL não definida)";
const STATUS_POLL_MS = 4000;

const badgeTone: Record<string, string> = {
  neutral: "border-gray-300 bg-gray-100 text-gray-700",
  info: "border-blue-200 bg-blue-50 text-blue-700",
  success: "border-green-200 bg-green-50 text-green-700",
  warning: "border-amber-200 bg-amber-50 text-amber-700",
  danger: "border-red-200 bg-red-50 text-red-700",
};

const cardTone: Record<string, string> = {
  neutral: "border-gray-200 bg-white",
  info: "border-blue-200 bg-blue-50",
  success: "border-green-200 bg-green-50",
  warning: "border-amber-200 bg-amber-50",
  danger: "border-red-200 bg-red-50",
};

function primaryButtonClasses(disabled: boolean): string {
  return `rounded-md bg-blue-600 px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 ${
    disabled ? "cursor-wait opacity-60" : ""
  }`;
}

function secondaryButtonClasses(disabled: boolean): string {
  return `rounded-md border border-gray-300 bg-white px-5 py-2 text-sm font-semibold text-gray-700 transition-colors hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-gray-400 focus:ring-offset-2 ${
    disabled ? "cursor-wait opacity-60" : ""
  }`;
}

export default function Home() {
  const confirm = useConfirm();
  const [snapshot, setSnapshot] = useState<IConnectionSnapshot | null>(null);
  const [diagnostics, setDiagnostics] = useState<IDiagnostics | null>(null);
  const [qrCodeDataUrl, setQrCodeDataUrl] = useState<string | null>(null);
  const [error, setError] = useState<MappedConnectionError | null>(null);
  const [events, setEvents] = useState<DiagnosticEvent[]>([]);
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isActionLoading, setIsActionLoading] = useState(false);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<string | null>(null);

  const inFlight = useRef(false);
  const lastStateRef = useRef<string | null>(null);
  const lastErrorCodeRef = useRef<string | null>(null);

  const pushEvent = useCallback(
    (level: DiagnosticLevel, message: string, detail?: string | null) => {
      setEvents((previous) =>
        [
          {
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
            at: new Date().toISOString(),
            level,
            message,
            detail,
          },
          ...previous,
        ].slice(0, 25),
      );
    },
    [],
  );

  const applySnapshot = useCallback(
    (next: IConnectionSnapshot) => {
      setSnapshot(next);
      setLastUpdatedAt(new Date().toISOString());

      if (lastStateRef.current !== next.state) {
        const level: DiagnosticLevel =
          next.state === "connected"
            ? "success"
            : next.state === "error"
              ? "error"
              : next.state === "waiting_qr"
                ? "warning"
                : "info";
        pushEvent(
          level,
          `Estado: ${connectionStateMeta[next.state]?.label ?? next.state}`,
          next.statusLabel,
        );
        lastStateRef.current = next.state;
      }

      if (next.lastError && next.lastError.code !== lastErrorCodeRef.current) {
        lastErrorCodeRef.current = next.lastError.code;
        pushEvent(
          "error",
          `${next.lastError.code}: ${next.lastError.message}`,
          next.lastError.detail,
        );
      }
    },
    [pushEvent],
  );

  const loadDiagnostics = useCallback(async () => {
    try {
      setDiagnostics(await api.getDiagnostics());
    } catch (diagnosticsError) {
      pushEvent(
        "warning",
        "Não foi possível carregar o diagnóstico do backend",
        diagnosticsError instanceof Error
          ? diagnosticsError.message
          : String(diagnosticsError),
      );
    }
  }, [pushEvent]);

  const refresh = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    let action: ConnectionAction = "status";

    try {
      const status = await api.getStatus();
      const validation = validateStatusPayload(status);
      if (validation) throw new Error(validation);

      applySnapshot(status);

      if (status.state === "error") {
        setQrCodeDataUrl(null);
        setError(
          mapSnapshotError(status, { action: "status", apiUrl: API_URL }, null),
        );
        return;
      }

      if (status.state === "starting" || status.state === "waiting_qr") {
        action = "connect";
        const connect = await api.getQrcode();
        if (
          typeof connect.state !== "string" ||
          typeof connect.isLoged !== "boolean"
        ) {
          throw new Error(
            "A resposta de /connect não contém os campos state/isLoged.",
          );
        }

        applySnapshot(connect);

        if (connect.qrCode) {
          setQrCodeDataUrl(connect.qrCode);
        }

        const mapped =
          connect.state === "error"
            ? mapSnapshotError(
                connect,
                { action: "connect", apiUrl: API_URL },
                503,
              )
            : null;
        setError(mapped);
        if (!mapped) lastErrorCodeRef.current = null;
      } else {
        setQrCodeDataUrl(null);
        setError(null);
        lastErrorCodeRef.current = null;
      }
    } catch (refreshError) {
      const mapped = mapConnectionError(refreshError, {
        action,
        apiUrl: API_URL,
      });
      setSnapshot(null);
      setQrCodeDataUrl(null);
      setError(mapped);
      if (lastErrorCodeRef.current !== mapped.code) {
        lastErrorCodeRef.current = mapped.code;
        pushEvent("error", `${mapped.code}: ${mapped.title}`, mapped.technical);
      }
    } finally {
      inFlight.current = false;
      setIsInitialLoading(false);
    }
  }, [applySnapshot, pushEvent]);

  useEffect(() => {
    void refresh();
    void loadDiagnostics();

    const timer = setInterval(() => {
      void refresh();
    }, STATUS_POLL_MS);

    return () => clearInterval(timer);
  }, [refresh, loadDiagnostics]);

  const handleManualRefresh = useCallback(async () => {
    setIsRefreshing(true);
    pushEvent("info", "Atualização manual solicitada");
    await Promise.allSettled([refresh(), loadDiagnostics()]);
    setIsRefreshing(false);
  }, [loadDiagnostics, pushEvent, refresh]);

  const handleRetry = useCallback(async () => {
    setIsActionLoading(true);
    pushEvent("info", "Tentativa manual de conexão solicitada");

    try {
      const connect = await api.getQrcode();
      if (
        typeof connect.state !== "string" ||
        typeof connect.isLoged !== "boolean"
      ) {
        throw new Error(
          "A resposta de /connect não contém os campos state/isLoged.",
        );
      }

      applySnapshot(connect);
      if (connect.qrCode) setQrCodeDataUrl(connect.qrCode);

      const mapped =
        connect.state === "error"
          ? mapSnapshotError(connect, { action: "connect", apiUrl: API_URL }, 503)
          : null;
      setError(mapped);
      if (!mapped) lastErrorCodeRef.current = null;

      if (mapped) {
        pushEvent(
          "error",
          `${mapped.code}: ${mapped.title}`,
          mapped.technical,
        );
      }

      await loadDiagnostics();
    } catch (retryError) {
      const mapped = mapConnectionError(retryError, {
        action: "connect",
        apiUrl: API_URL,
      });
      setSnapshot(null);
      setQrCodeDataUrl(null);
      setError(mapped);
      pushEvent("error", `${mapped.code}: ${mapped.title}`, mapped.technical);
    } finally {
      setIsActionLoading(false);
    }
  }, [applySnapshot, loadDiagnostics, pushEvent]);

  const handleReconnect = useCallback(async () => {
    const confirmed = await confirm({
      title: "Reconectar o WhatsApp?",
      description:
        "A sessão atual será encerrada e um novo QR Code será gerado. Você precisará escanear novamente.",
      confirmLabel: "Reconectar",
      cancelLabel: "Cancelar",
      tone: "danger",
    });
    if (!confirmed) return;

    setIsActionLoading(true);
    pushEvent("warning", "Sessão será encerrada para gerar um novo QR Code");

    try {
      const disconnected = await api.disconnect();
      applySnapshot(disconnected);
      setQrCodeDataUrl(null);
      setError(null);
      lastErrorCodeRef.current = null;
      await loadDiagnostics();
      await handleRetry();
    } catch (disconnectError) {
      const mapped = mapConnectionError(disconnectError, {
        action: "disconnect",
        apiUrl: API_URL,
      });
      setSnapshot(null);
      setQrCodeDataUrl(null);
      setError(mapped);
      pushEvent("error", `${mapped.code}: ${mapped.title}`, mapped.technical);
    } finally {
      setIsActionLoading(false);
    }
  }, [applySnapshot, confirm, handleRetry, loadDiagnostics, pushEvent]);

  const handleCopyDiagnostics = useCallback(async () => {
    const report = buildDiagnosticsReport({
      apiUrl: API_URL,
      snapshot,
      diagnostics,
      error,
      events,
    });

    try {
      await navigator.clipboard.writeText(report);
      pushEvent("info", "Diagnóstico copiado para a área de transferência");
    } catch {
      window.prompt("Copie o diagnóstico abaixo:", report);
    }
  }, [diagnostics, error, events, pushEvent, snapshot]);

  const state = error ? "error" : (snapshot?.state ?? "starting");
  const stateMeta = connectionStateMeta[state];
  const stateAgeSeconds = snapshot
    ? Math.max(0, (Date.now() - Date.parse(snapshot.lastStatusAt)) / 1000)
    : 0;
  const isSlowInitialization = state === "starting" && stateAgeSeconds >= 60;

  const renderMainCard = () => {
    if (isInitialLoading && !snapshot && !error) {
      return (
        <div className="flex flex-col items-center justify-center rounded-xl border border-blue-200 bg-white p-10 text-center shadow-sm">
          <ClipLoader size={64} color="#2563EB" />
          <p className="mt-4 text-lg font-semibold text-gray-700">
            Consultando o backend...
          </p>
          <p className="mt-1 max-w-xl break-all text-sm text-gray-500">
            {API_URL}
          </p>
        </div>
      );
    }

    if (error) {
      return (
        <div
          className={`rounded-xl border p-6 shadow-sm ${cardTone.danger}`}
          role="alert"
        >
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded bg-red-600 px-2 py-0.5 font-mono text-xs font-bold text-white">
              {error.code}
            </span>
            <h2 className="text-xl font-bold text-red-800">{error.title}</h2>
          </div>
          <p className="mt-3 text-base text-red-700">{error.message}</p>
          <p className="mt-2 text-sm text-red-700">
            <strong>O que fazer:</strong> {error.hint}
          </p>
          <p className="mt-2 text-xs text-red-600">
            Endpoint <code>{error.endpoint}</code>
            {error.httpStatus !== null && <> · HTTP {error.httpStatus}</>} ·
            API <code className="break-all">{API_URL}</code>
          </p>

          <div className="mt-5 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={handleRetry}
              disabled={isActionLoading}
              className={primaryButtonClasses(isActionLoading)}
            >
              {isActionLoading ? "Tentando..." : "Tentar novamente"}
            </button>
            <button
              type="button"
              onClick={handleManualRefresh}
              disabled={isRefreshing}
              className={secondaryButtonClasses(isRefreshing)}
            >
              {isRefreshing ? "Atualizando..." : "Atualizar status"}
            </button>
          </div>
        </div>
      );
    }

    if (state === "waiting_qr") {
      return (
        <div className="flex flex-col items-center rounded-xl border border-amber-200 bg-white p-8 text-center shadow-sm">
          <h2 className="text-xl font-bold text-gray-800">
            Escaneie o QR Code para conectar
          </h2>
          <p className="mt-1 text-sm text-gray-600">
            WhatsApp do celular → Dispositivos conectados → Conectar um
            dispositivo.
          </p>

          {qrCodeDataUrl ? (
            <img
              src={qrCodeDataUrl}
              alt="QR Code do WhatsApp"
              className="mt-6 h-64 w-64 rounded border border-gray-300 bg-white p-2"
            />
          ) : (
            <div className="mt-6 flex h-64 w-64 items-center justify-center rounded border border-dashed border-gray-300">
              <ClipLoader size={48} color="#D97706" />
            </div>
          )}

          <p className="mt-4 text-xs text-gray-500">
            QR gerado {formatQrAge(snapshot?.qrGeneratedAt ?? null)} · expira
            rapidamente; se falhar, atualize.
          </p>

          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={handleManualRefresh}
              disabled={isRefreshing}
              className={primaryButtonClasses(isRefreshing)}
            >
              {isRefreshing ? "Verificando..." : "Já escaneei, verificar"}
            </button>
            <button
              type="button"
              onClick={handleRetry}
              disabled={isActionLoading}
              className={secondaryButtonClasses(isActionLoading)}
            >
              {isActionLoading ? "Atualizando..." : "Atualizar QR Code"}
            </button>
          </div>
        </div>
      );
    }

    if (state === "connected") {
      return (
        <div className="rounded-xl border border-green-200 bg-green-50 p-8 text-center shadow-sm">
          <p className="text-3xl">✅</p>
          <h2 className="mt-2 text-2xl font-bold text-green-800">Conectado!</h2>
          <p className="mt-1 text-sm text-green-700">
            O bot está autenticado e pode responder às mensagens.
          </p>
          <p className="mt-2 text-xs text-green-700">
            Sessão <code>{snapshot?.session}</code> · backend no ar há{" "}
            {formatDuration(snapshot?.uptimeSeconds)}
          </p>

          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={handleManualRefresh}
              disabled={isRefreshing}
              className={primaryButtonClasses(isRefreshing)}
            >
              {isRefreshing ? "Testando..." : "Testar conexão"}
            </button>
            <button
              type="button"
              onClick={handleReconnect}
              disabled={isActionLoading}
              className={secondaryButtonClasses(isActionLoading)}
            >
              {isActionLoading
                ? "Reconectando..."
                : "Desconectar e gerar novo QR"}
            </button>
          </div>
        </div>
      );
    }

    if (state === "disconnected") {
      return (
        <div className="rounded-xl border border-gray-300 bg-white p-8 text-center shadow-sm">
          <p className="text-3xl">🔌</p>
          <h2 className="mt-2 text-xl font-bold text-gray-800">
            WhatsApp desconectado
          </h2>
          <p className="mt-1 text-sm text-gray-600">
            Gere um novo QR Code para reconectar o bot.
          </p>
          <div className="mt-6 flex justify-center">
            <button
              type="button"
              onClick={handleRetry}
              disabled={isActionLoading}
              className={primaryButtonClasses(isActionLoading)}
            >
              {isActionLoading ? "Conectando..." : "Conectar"}
            </button>
          </div>
        </div>
      );
    }

    return (
      <div className="flex flex-col items-center rounded-xl border border-blue-200 bg-white p-10 text-center shadow-sm">
        <ClipLoader size={64} color="#2563EB" />
        <h2 className="mt-4 text-lg font-semibold text-gray-800">
          Inicializando o WhatsApp Web...
        </h2>
        <p className="mt-1 text-sm text-gray-600">
          {snapshot?.statusLabel ?? "Subindo o navegador"}
        </p>
        <p className="mt-2 text-xs text-gray-500">
          {snapshot?.initializing
            ? `Tentativa ${snapshot.attempts} em andamento`
            : "Aguardando o backend"}
          {snapshot ? ` · neste estado há ${formatDuration(stateAgeSeconds)}` : ""}
        </p>

        {isSlowInitialization && (
          <p className="mt-4 max-w-xl rounded-md bg-amber-50 p-3 text-sm text-amber-800">
            A inicialização está demorando mais de 1 minuto. Verifique a saída de
            rede do container para <code>web.whatsapp.com</code>, a memória
            disponível e os logs do backend. O painel abaixo mostra o estado
            técnico e o último erro.
          </p>
        )}

        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={handleRetry}
            disabled={isActionLoading}
            className={primaryButtonClasses(isActionLoading)}
          >
            {isActionLoading ? "Tentando..." : "Forçar nova tentativa"}
          </button>
          <button
            type="button"
            onClick={handleManualRefresh}
            disabled={isRefreshing}
            className={secondaryButtonClasses(isRefreshing)}
          >
            {isRefreshing ? "Atualizando..." : "Atualizar status"}
          </button>
        </div>
      </div>
    );
  };

  return (
    <main className="min-h-screen bg-gray-100 px-4 py-10">
      <div className="mx-auto flex w-full max-w-4xl flex-col items-center">
        <header className="mb-6 flex w-full flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">
              Conexão do WhatsApp
            </h1>
            <p className="text-sm text-gray-600">
              Estado do bot, QR Code e diagnóstico da API em tempo real.
            </p>
          </div>
          <span
            className={`inline-flex items-center gap-2 self-start rounded-full border px-3 py-1 text-sm font-semibold sm:self-auto ${
              badgeTone[stateMeta.tone]
            }`}
          >
            <span className="h-2 w-2 rounded-full bg-current" />
            {stateMeta.label}
          </span>
        </header>

        {!process.env.NEXT_PUBLIC_API_URL && (
          <div className="mb-4 w-full rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
            <strong>NEXT_PUBLIC_API_URL não definida.</strong> O navegador não
            saberá onde chamar a API. Defina a variável e reinicie/rebuild o
            container do frontend.
          </div>
        )}

        <div className="w-full">{renderMainCard()}</div>

        <ConnectionDiagnosticsPanel
          apiUrl={API_URL}
          snapshot={snapshot}
          diagnostics={diagnostics}
          error={error}
          events={events}
          lastUpdatedAt={lastUpdatedAt}
          isRefreshing={isRefreshing}
          onRefresh={handleManualRefresh}
          onCopy={handleCopyDiagnostics}
        />
      </div>
    </main>
  );
}
