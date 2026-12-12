import axios from "axios";

export interface ApiErrorInfo {
  message: string;
  code?: string;
  status?: number;
}

export function extractApiError(error: unknown): ApiErrorInfo {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as
      | { message?: unknown; error?: { code?: unknown } }
      | undefined;

    return {
      message:
        typeof data?.message === "string"
          ? data.message
          : error.message || "Falha na requisição.",
      code:
        typeof data?.error?.code === "string" ? data.error.code : undefined,
      status: error.response?.status,
    };
  }

  if (error instanceof Error) {
    return { message: error.message };
  }

  return { message: String(error) };
}
