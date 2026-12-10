"use client";

import type { IConnectionSnapshot, IDiagnostics } from "@/config";
import {
  connectionStateMeta,
  formatDateTime,
  formatDuration,
  formatQrAge,
  type DiagnosticEvent,
  type MappedConnectionError,
} from "@/lib/connectionDiagnostics";

interface Props {
  apiUrl: string;
  snapshot: IConnectionSnapshot | null;
  diagnostics: IDiagnostics | null;
  error: MappedConnectionError | null;
  events: DiagnosticEvent[];
  lastUpdatedAt: string | null;
  isRefreshing: boolean;
  onRefresh: () => void;
  onCopy: () => void;
}

function StatusPill({ ok, label }: { ok: boolean; label?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${
        ok
          ? "border-green-200 bg-green-50 text-green-700"
          : "border-red-200 bg-red-50 text-red-700"
      }`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${ok ? "bg-green-500" : "bg-red-500"}`}
      />
      {label ?? (ok ? "OK" : "Falha")}
    </span>
  );
}

function InfoRow({
  label,
  value,
  mono = false,
  title,
}: {
  label: string;
  value: React.ReactNode;
  mono?: boolean;
  title?: string;
}) {
  return (
    <div className="flex flex-col gap-0.5 border-b border-gray-100 py-2 last:border-b-0 sm:flex-row sm:items-baseline sm:justify-between sm:gap-6">
      <span className="text-xs font-medium uppercase tracking-wide text-gray-500">
        {label}
      </span>
      <span
        title={title}
        className={`text-sm text-gray-800 sm:text-right ${
          mono ? "break-all font-mono text-xs" : ""
        }`}
      >
        {value}
      </span>
    </div>
  );
}

const eventStyles: Record<DiagnosticEvent["level"], string> = {
  info: "bg-blue-500",
  success: "bg-green-500",
  warning: "bg-amber-500",
  error: "bg-red-500",
};

export default function ConnectionDiagnosticsPanel({
  apiUrl,
  snapshot,
  diagnostics,
  error,
  events,
  lastUpdatedAt,
  isRefreshing,
  onRefresh,
  onCopy,
}: Props) {
  const serverError = snapshot?.lastError ?? null;
  const highlightedError = error;
  const stateMeta = snapshot ? connectionStateMeta[snapshot.state] : null;

  return (
    <section className="mt-8 w-full max-w-4xl rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-bold text-gray-900">
            Diagnóstico da conexão
          </h2>
          <p className="text-sm text-gray-500">
            Dados atualizados em {formatDateTime(lastUpdatedAt)}
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onRefresh}
            disabled={isRefreshing}
            className="rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50 disabled:cursor-wait disabled:opacity-60"
          >
            {isRefreshing ? "Atualizando..." : "Atualizar"}
          </button>
          <button
            type="button"
            onClick={onCopy}
            className="rounded-md bg-gray-900 px-3 py-1.5 text-sm font-medium text-white transition-colors hover:bg-gray-700"
          >
            Copiar diagnóstico
          </button>
        </div>
      </div>

      {highlightedError && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded bg-red-600 px-2 py-0.5 font-mono text-[11px] font-bold text-white">
              {highlightedError.code}
            </span>
            <h3 className="text-sm font-bold text-red-800">
              {highlightedError.title}
            </h3>
          </div>
          <p className="mt-2 text-sm text-red-700">{highlightedError.message}</p>
          <p className="mt-1 text-sm text-red-700">
            <strong>O que fazer:</strong> {highlightedError.hint}
          </p>
          <p className="mt-2 text-xs text-red-600">
            Endpoint: <code>{highlightedError.endpoint}</code>
            {highlightedError.httpStatus !== null && (
              <> · HTTP {highlightedError.httpStatus}</>
            )}
            {" · "}
            {formatDateTime(highlightedError.at)}
          </p>
          {highlightedError.technical && (
            <details className="mt-2">
              <summary className="cursor-pointer text-xs font-semibold text-red-700">
                Detalhes técnicos
              </summary>
              <pre className="mt-2 max-h-40 overflow-auto whitespace-pre-wrap rounded bg-white/70 p-2 text-xs text-red-800">
                {highlightedError.technical}
              </pre>
            </details>
          )}
        </div>
      )}

      {!highlightedError && serverError && (
        <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded bg-amber-600 px-2 py-0.5 font-mono text-[11px] font-bold text-white">
              {serverError.code}
            </span>
            <h3 className="text-sm font-bold text-amber-800">
              Último erro reportado pelo backend
            </h3>
          </div>
          <p className="mt-2 text-sm text-amber-800">{serverError.message}</p>
          <p className="mt-1 text-sm text-amber-800">
            <strong>O que fazer:</strong> {serverError.hint}
          </p>
          {serverError.detail && (
            <details className="mt-2">
              <summary className="cursor-pointer text-xs font-semibold text-amber-800">
                Detalhes técnicos
              </summary>
              <pre className="mt-2 max-h-40 overflow-auto whitespace-pre-wrap rounded bg-white/70 p-2 text-xs text-amber-900">
                {serverError.detail}
              </pre>
            </details>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 gap-x-8 md:grid-cols-2">
        <div>
          <InfoRow
            label="URL da API"
            value={<code className="break-all">{apiUrl}</code>}
            mono
          />
          <InfoRow
            label="Estado"
            value={
              stateMeta ? (
                <span className="font-semibold">{stateMeta.label}</span>
              ) : (
                "—"
              )
            }
          />
          <InfoRow
            label="Status técnico"
            value={<code>{snapshot?.status ?? "—"}</code>}
            title={snapshot?.statusLabel}
          />
          <InfoRow
            label="WhatsApp autenticado"
            value={<StatusPill ok={Boolean(snapshot?.isLoged)} />}
          />
          <InfoRow label="Sessão" value={snapshot?.session ?? "—"} mono />
          <InfoRow
            label="Uptime do backend"
            value={formatDuration(snapshot?.uptimeSeconds)}
          />
          <InfoRow
            label="Última mudança de status"
            value={formatDateTime(snapshot?.lastStatusAt)}
          />
          <InfoRow
            label="Tentativas de inicialização"
            value={snapshot?.attempts ?? "—"}
          />
        </div>

        <div>
          <InfoRow
            label="QR Code"
            value={
              snapshot?.qrAvailable
                ? `disponível (${formatQrAge(snapshot.qrGeneratedAt)})`
                : "indisponível"
            }
          />
          <InfoRow
            label="Chromium"
            value={
              snapshot?.environment.chromiumPath ?? "não configurado"
            }
            mono
          />
          <InfoRow
            label="wppconnect / WA-JS"
            value={`${snapshot?.environment.wppconnectVersion ?? "—"} / ${
              snapshot?.environment.waJsVersion ?? "—"
            }`}
            mono
          />
          <InfoRow
            label="Modo Docker"
            value={
              snapshot?.environment.docker
                ? "sim (Chromium do sistema)"
                : "não (Chrome local)"
            }
          />
          <InfoRow
            label="Chaves de IA"
            value={
              <span className="flex justify-end gap-2">
                <StatusPill
                  ok={Boolean(snapshot?.environment.geminiConfigured)}
                  label="Gemini"
                />
                <StatusPill
                  ok={Boolean(snapshot?.environment.deepseekConfigured)}
                  label="DeepSeek"
                />
              </span>
            }
          />
          <InfoRow
            label="Tokens da sessão"
            value={snapshot?.profile.tokensPresent ? "presente" : "ausente"}
          />
          <InfoRow
            label="Lock de perfil"
            value={
              snapshot?.profile.lockPresent ? (
                snapshot.lastError?.code === "PROFILE_LOCKED" ? (
                  <StatusPill ok={false} label="travado" />
                ) : (
                  "presente (navegador ativo)"
                )
              ) : (
                "ausente"
              )
            }
          />
          <InfoRow
            label="Banco de dados"
            value={
              diagnostics ? (
                <StatusPill
                  ok={diagnostics.database.ok}
                  label={diagnostics.database.ok ? "conectado" : "erro"}
                />
              ) : (
                "—"
              )
            }
            title={diagnostics?.database.error ?? undefined}
          />
          <InfoRow
            label="Backend"
            value={
              diagnostics
                ? `Node ${diagnostics.nodeVersion} · ${diagnostics.platform} · pid ${diagnostics.pid}`
                : "—"
            }
          />
        </div>
      </div>

      {diagnostics?.database.error && (
        <p className="mt-3 rounded-md bg-red-50 p-3 text-xs text-red-700">
          Erro de banco: {diagnostics.database.error}
        </p>
      )}

      <div className="mt-6">
        <h3 className="mb-2 text-sm font-bold text-gray-800">
          Histórico desta sessão
        </h3>
        {events.length === 0 ? (
          <p className="text-sm text-gray-500">
            Nenhum evento registrado nesta aba.
          </p>
        ) : (
          <ol className="space-y-2">
            {events.slice(0, 12).map((event) => (
              <li key={event.id} className="flex gap-3 text-sm">
                <span
                  className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${eventStyles[event.level]}`}
                />
                <div>
                  <span className="font-mono text-xs text-gray-500">
                    {formatDateTime(event.at)}
                  </span>{" "}
                  <span className="text-gray-800">{event.message}</span>
                  {event.detail && (
                    <details>
                      <summary className="cursor-pointer text-xs text-gray-500">
                        detalhes
                      </summary>
                      <pre className="mt-1 max-h-32 overflow-auto whitespace-pre-wrap rounded bg-gray-50 p-2 text-xs text-gray-700">
                        {event.detail}
                      </pre>
                    </details>
                  )}
                </div>
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}
