import axios from "axios";
import type {
  ConnectionState,
  IConnectionError,
  IConnectionSnapshot,
  IDiagnostics,
} from "@/config";

export type ConnectionAction = "status" | "connect" | "disconnect" | "diagnostics";

export interface MappedConnectionError extends IConnectionError {
  title: string;
  technical: string;
  httpStatus: number | null;
  endpoint: string;
  retryable: boolean;
}

export type DiagnosticLevel = "info" | "success" | "warning" | "error";

export interface DiagnosticEvent {
  id: string;
  at: string;
  level: DiagnosticLevel;
  message: string;
  detail?: string | null;
}

interface MapErrorContext {
  action: ConnectionAction;
  apiUrl: string;
}

export const connectionStateMeta: Record<
  ConnectionState,
  { label: string; description: string; tone: "neutral" | "info" | "success" | "warning" | "danger" }
> = {
  starting: {
    label: "Iniciando",
    description: "O backend está subindo o navegador e carregando o WhatsApp Web.",
    tone: "info",
  },
  waiting_qr: {
    label: "Aguardando leitura",
    description: "Escaneie o QR Code abaixo com o WhatsApp do celular.",
    tone: "warning",
  },
  connected: {
    label: "Conectado",
    description: "O WhatsApp está autenticado e o bot pode responder.",
    tone: "success",
  },
  error: {
    label: "Erro",
    description: "A conexão falhou. Veja os detalhes abaixo para diagnosticar.",
    tone: "danger",
  },
  disconnected: {
    label: "Desconectado",
    description: "A sessão foi encerrada. Gere uma nova conexão.",
    tone: "neutral",
  },
};

const SERVER_ERROR_HINTS: Record<string, string> = {
  PROFILE_LOCKED:
    "O perfil do Chromium ficou travado por uma execução anterior. Reinicie o backend (o lock obsoleto é removido automaticamente) ou recrie o volume de tokens.",
  BROWSER_LAUNCH_FAILED:
    "O Chromium não iniciou. Verifique os logs do backend, memória, /dev/shm e PUPPETEER_EXECUTABLE_PATH.",
  DISPLAY_UNAVAILABLE:
    "O Chromium tentou abrir interface gráfica. Confirme o modo headless e a imagem com Chromium.",
  QR_READ_ERROR: "Gere um novo QR Code e escaneie novamente.",
  BROWSER_CLOSED: "O navegador foi encerrado. Clique em \"Tentar novamente\".",
  DISCONNECTED_MOBILE:
    "A sessão foi encerrada pelo celular. Reconecte lendo um novo QR Code.",
  AUTO_CLOSE: "A sessão foi encerrada automaticamente. Reconecte.",
};

function makeError(
  base: Omit<MappedConnectionError, "at"> & { at?: string },
): MappedConnectionError {
  return { ...base, at: base.at ?? new Date().toISOString() };
}

function fromServerError(
  serverError: IConnectionError,
  context: MapErrorContext,
  httpStatus: number | null,
): MappedConnectionError {
  return makeError({
    code: serverError.code,
    title: "Falha na conexão com o WhatsApp",
    message: serverError.message,
    hint: SERVER_ERROR_HINTS[serverError.code] ?? serverError.hint,
    detail: serverError.detail,
    at: serverError.at,
    technical: serverError.detail ?? serverError.message,
    httpStatus,
    endpoint: context.action,
    retryable: true,
  });
}

export function mapSnapshotError(
  snapshot: IConnectionSnapshot,
  context: MapErrorContext,
  httpStatus: number | null,
): MappedConnectionError | null {
  if (!snapshot.lastError) return null;
  return fromServerError(snapshot.lastError, context, httpStatus);
}

function extractServerError(data: unknown): IConnectionError | null {
  if (!data || typeof data !== "object") return null;

  const candidate = data as {
    lastError?: IConnectionError | null;
    code?: unknown;
    message?: unknown;
    hint?: unknown;
    detail?: unknown;
    at?: unknown;
  };

  if (candidate.lastError && typeof candidate.lastError === "object") {
    return candidate.lastError;
  }

  if (typeof candidate.code === "string" && typeof candidate.message === "string") {
    return {
      code: candidate.code,
      message: candidate.message,
      hint: typeof candidate.hint === "string" ? candidate.hint : "",
      detail: typeof candidate.detail === "string" ? candidate.detail : null,
      at: typeof candidate.at === "string" ? candidate.at : new Date().toISOString(),
    };
  }

  return null;
}

export function mapConnectionError(
  error: unknown,
  context: MapErrorContext,
): MappedConnectionError {
  if (axios.isAxiosError(error)) {
    const httpStatus = error.response?.status ?? null;
    const endpoint = error.config?.url ?? context.action;
    const serverError = extractServerError(error.response?.data);

    if (serverError) {
      return fromServerError(serverError, context, httpStatus);
    }

    if (error.code === "ERR_NETWORK" || error.code === "ECONNREFUSED" || error.code === "ENOTFOUND" || error.code === "EAI_AGAIN") {
      return makeError({
        code: "BACKEND_UNREACHABLE",
        title: "Backend inacessível",
        message: `Não foi possível falar com a API em ${context.apiUrl}.`,
        hint:
          "Confirme que o container do backend está rodando (docker compose ps), que a porta está publicada e que NEXT_PUBLIC_API_URL aponta para o endereço correto a partir deste navegador.",
        detail: error.message,
        technical: `${error.code}: ${error.message}`,
        httpStatus,
        endpoint,
        retryable: true,
      });
    }

    if (error.code === "ECONNABORTED" || error.code === "ETIMEDOUT") {
      return makeError({
        code: "BACKEND_TIMEOUT",
        title: "Backend não respondeu a tempo",
        message: "A requisição excedeu o tempo limite.",
        hint:
          "O backend pode estar inicializando o Chromium ou sobrecarregado. Verifique os logs e tente novamente.",
        detail: error.message,
        technical: `${error.code}: ${error.message}`,
        httpStatus,
        endpoint,
        retryable: true,
      });
    }

    if (httpStatus === 404) {
      return makeError({
        code: "ENDPOINT_NOT_FOUND",
        title: "Endpoint da API não encontrado",
        message: `A rota "${endpoint}" não existe em ${context.apiUrl}.`,
        hint:
          "NEXT_PUBLIC_API_URL deve terminar com / e incluir o prefixo /whatsapp/. Ex.: http://localhost:5002/whatsapp/",
        detail: error.message,
        technical: `${error.code}: ${error.message}`,
        httpStatus,
        endpoint,
        retryable: false,
      });
    }

    if (httpStatus === 401 || httpStatus === 403) {
      return makeError({
        code: "BACKEND_FORBIDDEN",
        title: "Acesso negado pela API",
        message: "O backend recusou a requisição.",
        hint: "Verifique proxy, autenticação ou CORS entre o frontend e a API.",
        detail: error.message,
        technical: `${error.code}: ${error.message}`,
        httpStatus,
        endpoint,
        retryable: false,
      });
    }

    if (httpStatus && httpStatus >= 500) {
      return makeError({
        code: "BACKEND_ERROR",
        title: "Erro interno no backend",
        message: `A API respondeu ${httpStatus}.`,
        hint:
          "Consulte os logs do backend (docker compose logs backend). O erro pode ser de banco, Chromium ou IA.",
        detail: error.message,
        technical: `${error.code}: ${error.message}`,
        httpStatus,
        endpoint,
        retryable: true,
      });
    }

    if (error.response) {
      return makeError({
        code: "REQUEST_REJECTED",
        title: "Requisição rejeitada",
        message: `A API respondeu ${httpStatus}.`,
        hint: "Confira a URL, os parâmetros e o payload enviados.",
        detail: error.message,
        technical: `${error.code}: ${error.message}`,
        httpStatus,
        endpoint,
        retryable: false,
      });
    }

    return makeError({
      code: "REQUEST_FAILED",
      title: "Falha na requisição",
      message: "A requisição não pôde ser concluída.",
      hint: "Verifique a conexão de rede do navegador e a URL da API.",
      detail: error.message,
      technical: `${error.code}: ${error.message}`,
      httpStatus,
      endpoint,
      retryable: true,
    });
  }

  const detail = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
  return makeError({
    code: "INVALID_RESPONSE",
    title: "Resposta inválida da API",
    message: "A API respondeu em um formato inesperado.",
    hint:
      "Confirme se NEXT_PUBLIC_API_URL aponta para o backend novo e se a versão do backend está atualizada (endpoint /status com metadados).",
    detail,
    technical: detail,
    httpStatus: null,
    endpoint: context.action,
    retryable: true,
  });
}

export function validateStatusPayload(payload: unknown): string | null {
  if (!payload || typeof payload !== "object") {
    return "A resposta de /status não é um objeto.";
  }

  const candidate = payload as Partial<IConnectionSnapshot>;
  if (typeof candidate.isLoged !== "boolean") {
    return "A resposta de /status não contém o campo booleano isLoged.";
  }
  if (typeof candidate.state !== "string") {
    return "A resposta de /status não contém o campo state.";
  }
  return null;
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "medium",
  }).format(date);
}

export function formatDuration(totalSeconds: number | null | undefined): string {
  if (totalSeconds === null || totalSeconds === undefined) return "—";
  const seconds = Math.max(0, Math.floor(totalSeconds));
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}min ${seconds % 60}s`;
  const hours = Math.floor(minutes / 60);
  return `${hours}h ${minutes % 60}min`;
}

export function formatQrAge(generatedAt: string | null): string {
  if (!generatedAt) return "—";
  const seconds = Math.floor((Date.now() - new Date(generatedAt).getTime()) / 1000);
  if (!Number.isFinite(seconds) || seconds < 0) return "—";
  return `${formatDuration(seconds)} atrás`;
}

export function buildDiagnosticsReport(input: {
  apiUrl: string;
  snapshot: IConnectionSnapshot | null;
  diagnostics: IDiagnostics | null;
  error: MappedConnectionError | null;
  events: DiagnosticEvent[];
}): string {
  const report = {
    geradoEm: new Date().toISOString(),
    urlDaApi: input.apiUrl,
    navegador: typeof navigator !== "undefined" ? navigator.userAgent : "desconhecido",
    erroMapeado: input.error,
    status: input.snapshot,
    diagnosticoBackend: input.diagnostics,
    eventos: input.events,
  };

  return JSON.stringify(report, null, 2);
}
