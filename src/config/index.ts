import axios, { AxiosInstance, AxiosResponse } from "axios";

export interface IContact {
  number: string;
  timestamp: string;
  isBotStoped: boolean;
  name?: string;
  wasWelcome: boolean;
  lastMessageFromBot: boolean;
  timeoutId: string | null;
}

export type RuleCategoryColor = string;

export interface IRuleCategoryRef {
  id: number;
  name: string;
  description: string | null;
  color: RuleCategoryColor;
  position: number;
  isGlobal: boolean;
}

export interface IRuleCategory extends IRuleCategoryRef {
  ruleCount: number;
}

// Adicione a interface no topo do arquivo
export interface IBotRule {
  id: number;
  title: string;
  description: string | null;
  rule: string | null;
  categoryId: number | null;
  category: IRuleCategoryRef | null;
  imageId: number | null;
  image: IMediaAsset | null;
  imageEnabled: boolean;
  imageCooldownHours: number;
}

export type TriggerDirection = "inbound" | "outbound" | "both";
export type TriggerMatchMode = "contains" | "exact";

export interface ITriggerMessage {
  id?: number;
  text: string;
  delaySeconds: number;
  position?: number;
}

export interface IMessageTrigger {
  id: number;
  name: string | null;
  phrase: string;
  matchMode: TriggerMatchMode;
  direction: TriggerDirection;
  enabled: boolean;
  messages: ITriggerMessage[];
}

export interface IMessageTriggerPayload {
  name?: string | null;
  phrase: string;
  matchMode: TriggerMatchMode;
  direction: TriggerDirection;
  enabled: boolean;
  messages: { text: string; delaySeconds: number }[];
}

export interface IDevContact {
  number: string;
  name: string | null;
  timestamp: string;
  isBotStoped: boolean;
}

export interface IDevContactsResponse {
  devMode: boolean;
  contacts: IDevContact[];
  allowedNumbers: string[];
}

export interface IBotRulePayload {
  title: string;
  description?: string | null;
  rule?: string | null;
  categoryId?: number | null;
  imageId?: number | null;
  imageEnabled?: boolean;
  imageCooldownHours?: number;
}

export interface IRuleCategoryPayload {
  name: string;
  description?: string | null;
  color?: RuleCategoryColor;
  position?: number;
  isGlobal?: boolean;
}

export interface IBotRuleSuggestionPayload {
  id?: number;
  title?: string;
  description?: string | null;
  rule?: string | null;
  categoryId?: number | null;
  categoryName?: string | null;
}

export interface IBotRuleSuggestion {
  title: string;
  description: string | null;
  rule: string;
  categoryId: number | null;
  categoryName: string | null;
  notes: string[];
}

export type RuleAuditSeverity = "high" | "medium" | "low";

export interface IRuleAuditIssue {
  title: string;
  description: string;
  severity: RuleAuditSeverity;
  rules: { category: string; title: string }[];
  evidence: string[];
  recommendation: string;
}

export interface IRuleAuditResult {
  analyzedRules: number;
  summary: string;
  conflicts: IRuleAuditIssue[];
  ambiguities: IRuleAuditIssue[];
}

export interface IRuleCorrectionFields {
  title: string;
  description: string | null;
  rule: string | null;
  categoryId: number | null;
  categoryName: string;
}

export interface IRuleCorrectionUpdate {
  ruleId: number;
  current: IRuleCorrectionFields;
  suggested: IRuleCorrectionFields;
}

export interface IRuleCorrectionResult {
  summary: string;
  notes: string[];
  updates: IRuleCorrectionUpdate[];
}

export interface IRuleCorrectionApplyUpdate {
  ruleId: number;
  title: string;
  description: string | null;
  rule: string | null;
  categoryId: number | null;
}

export type ConnectionState =
  | "starting"
  | "waiting_qr"
  | "connected"
  | "error"
  | "disconnected";

export interface IConnectionError {
  code: string;
  message: string;
  hint: string;
  detail: string | null;
  at: string;
}

export interface IConnectionSnapshot {
  state: ConnectionState;
  status: string;
  statusLabel: string;
  isLoged: boolean;
  qrAvailable: boolean;
  qrGeneratedAt: string | null;
  startedAt: string;
  lastStatusAt: string;
  uptimeSeconds: number;
  attempts: number;
  initializing: boolean;
  session: string;
  lastError: IConnectionError | null;
  environment: {
    docker: boolean;
    chromiumPath: string | null;
    geminiConfigured: boolean;
    deepseekConfigured: boolean;
    nodeVersion: string;
    baseUrl: string | null;
    wppconnectVersion: string | null;
    waJsVersion: string | null;
  };
  profile: {
    profileDir: string;
    lockPresent: boolean;
    tokensPresent: boolean;
  };
}

export interface IConnectResponse extends IConnectionSnapshot {
  qrCode: string | null;
}

export interface IDiagnostics {
  generatedAt: string;
  uptimeSeconds: number;
  nodeVersion: string;
  platform: string;
  pid: number;
  environment: {
    nodeEnv: string | null;
    baseUrl: string | null;
    databaseUrl: string | null;
    docker: boolean;
    chromiumPath: string | null;
    geminiConfigured: boolean;
    deepseekConfigured: boolean;
    wppconnectVersion: string | null;
    waJsVersion: string | null;
  };
  profile: {
    profileDir: string;
    lockPresent: boolean;
    tokensPresent: boolean;
  };
  database: {
    ok: boolean;
    error: string | null;
  };
  connection: IConnectionSnapshot;
}

export interface IMediaAsset {
  id: number;
  key: string | null;
  filename: string;
  url: string;
  mime: string;
  sizeBytes: number;
  originalName: string | null;
  alt: string | null;
  enabled: boolean;
  createdAt: string;
}

function getApiErrorMessage(error: unknown, fallback: string) {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as { message?: string } | undefined;
    if (data?.message) return data.message;
  }

  return error instanceof Error ? error.message : fallback;
}

export class Api {
  api: AxiosInstance; // Tipagem correta para a instância do Axios

  constructor() {
    this.api = axios.create({
      baseURL: process.env.NEXT_PUBLIC_API_URL,
      timeout: 30 * 1000,
      headers: { "X-Custom-Header": "foobar" },
    });
  }

  // --- MÉTODOS DE CONEXÃO ---
  async getQrcode(): Promise<IConnectResponse> {
    const response = await this.api.get<IConnectResponse>("connect", {
      timeout: 20 * 1000,
    });
    return response.data;
  }

  async getStatus(): Promise<IConnectionSnapshot> {
    const response = await this.api.get<IConnectionSnapshot>("status", {
      timeout: 15 * 1000,
    });
    return response.data;
  }

  async getDiagnostics(): Promise<IDiagnostics> {
    const response = await this.api.get<IDiagnostics>("diagnostics", {
      timeout: 20 * 1000,
    });
    return response.data;
  }

  async disconnect(): Promise<IConnectionSnapshot> {
    const response = await this.api.get<IConnectionSnapshot>("disconnect", {
      timeout: 30 * 1000,
    });
    return response.data;
  }

  // --- MÉTODOS DE RESTRIÇÃO ---
  async getAllRestriction() {
    try {
      const restrictionResponse: AxiosResponse =
        await this.api.get("restriction");
      return restrictionResponse.data;
    } catch (e) {
      console.log("Erro ao buscar restrições: ", e);
      return null;
    }
  }

  async updateRestriction(
    id: number,
    data: { restriction?: string; restrictionNumber?: number },
  ) {
    try {
      const response: AxiosResponse = await this.api.put(
        `restriction/${id}`,
        data,
      );
      return response;
    } catch (e) {
      console.log("Erro ao atualizar restrições: ", e);
      return null;
    }
  }

  // --- MODO DESENVOLVIMENTO ---
  async getDevContacts(): Promise<IDevContactsResponse> {
    const response = await this.api.get<IDevContactsResponse>("dev/contacts/");
    return response.data;
  }

  async saveDevContacts(numbers: string[]): Promise<IDevContactsResponse> {
    const response = await this.api.put<IDevContactsResponse>("dev/contacts/", {
      numbers,
    });
    return response.data;
  }

  // --- GATILHOS / CADÊNCIAS ---
  async getTriggers(): Promise<IMessageTrigger[]> {
    try {
      const response = await this.api.get<IMessageTrigger[]>("triggers/");
      return response.data;
    } catch (e) {
      console.error("Erro ao buscar gatilhos: ", e);
      return [];
    }
  }

  async createTrigger(
    data: IMessageTriggerPayload,
  ): Promise<IMessageTrigger | null> {
    try {
      const response = await this.api.post<IMessageTrigger>("triggers/", data);
      return response.data;
    } catch (e) {
      console.error("Erro ao criar gatilho: ", e);
      return null;
    }
  }

  async updateTrigger(
    id: number,
    data: IMessageTriggerPayload,
  ): Promise<IMessageTrigger | null> {
    try {
      const response = await this.api.put<IMessageTrigger>(
        `triggers/${id}`,
        data,
      );
      return response.data;
    } catch (e) {
      console.error(`Erro ao atualizar gatilho ${id}: `, e);
      return null;
    }
  }

  async deleteTrigger(id: number): Promise<boolean> {
    try {
      await this.api.delete(`triggers/${id}`);
      return true;
    } catch (e) {
      console.error(`Erro ao deletar gatilho ${id}: `, e);
      return false;
    }
  }

  async getContacts(): Promise<IContact[]> {
    try {
      const response: AxiosResponse = await this.api.get("users");
      return response.data;
    } catch (e) {
      console.error("Erro ao buscar contatos: ", e);
      // Retornar array vazio em caso de erro previne quebras no frontend (map of undefined)cd
      return [];
    }
  }

  async updateContactBotStatus(
    number: string,
    isBotStoped: boolean,
  ): Promise<boolean> {
    try {
      // O encodeURIComponent é crítico aqui para que o "@lid" não quebre a rota da API
      const safeNumber = encodeURIComponent(number);
      await this.api.put(`users/${safeNumber}`, { isBotStoped });
      return true;
    } catch (e) {
      console.error(`Erro ao atualizar contato ${number}: `, e);
      return false;
    }
  }

  async updateAllContactsBotStatus(
    isBotStoped: boolean,
  ): Promise<number | null> {
    try {
      const response = await this.api.put<{ updated: number }>(
        "users/bulk/bot-status",
        { isBotStoped },
      );
      return response.data.updated;
    } catch (e) {
      console.error("Erro ao atualizar todos os contatos: ", e);
      return null;
    }
  }

  async deleteUser(number: string) {
    try {
      const safeNumber = encodeURIComponent(number);
      await this.api.delete(`users/${safeNumber}`);
      return true;
    } catch (e) {
      console.error(`Erro ao deletar contato ${number}: `, e);
      return false;
    }
  }

  // --- BOT GLOBAL ---
  async getBotStatus(): Promise<{ enabled: boolean }> {
    const response = await this.api.get<{ enabled: boolean }>("bot-status/", {
      timeout: 8 * 1000,
    });
    return response.data;
  }

  async setBotStatus(enabled: boolean): Promise<{ enabled: boolean }> {
    const response = await this.api.put<{ enabled: boolean }>("bot-status/", {
      enabled,
    });
    return response.data;
  }

  async getBotRules(): Promise<IBotRule[]> {
    try {
      const response = await this.api.get("bot-rules/");
      return response.data;
    } catch (e) {
      console.error("Erro ao buscar regras: ", e);
      return [];
    }
  }

  async createBotRule(data: IBotRulePayload): Promise<IBotRule | null> {
    try {
      const response = await this.api.post("bot-rules/", data);
      return response.data;
    } catch (e) {
      console.error("Erro ao criar regra: ", e);
      return null;
    }
  }

  async updateBotRule(
    id: number,
    data: Partial<IBotRulePayload>,
  ): Promise<IBotRule | null> {
    try {
      const response = await this.api.put(`bot-rules/${id}`, data);
      return response.data;
    } catch (e) {
      console.error(`Erro ao atualizar regra ${id}: `, e);
      return null;
    }
  }

  async deleteBotRule(id: number): Promise<boolean> {
    try {
      await this.api.delete(`bot-rules/${id}`);
      return true;
    } catch (e) {
      console.error(`Erro ao deletar regra ${id}: `, e);
      return false;
    }
  }

  async suggestBotRule(
    data: IBotRuleSuggestionPayload,
  ): Promise<IBotRuleSuggestion> {
    try {
      const response = await this.api.post<IBotRuleSuggestion>(
        "bot-rules/ai-suggestion",
        data,
        { timeout: 60 * 1000 },
      );
      return response.data;
    } catch (e) {
      throw new Error(
        getApiErrorMessage(e, "Falha ao gerar a recomendação da IA."),
      );
    }
  }

  async analyzeBotRules(): Promise<IRuleAuditResult> {
    try {
      const response = await this.api.post<IRuleAuditResult>(
        "bot-rules/ai-analysis",
        {},
        { timeout: 120 * 1000 },
      );
      return response.data;
    } catch (e) {
      throw new Error(
        getApiErrorMessage(e, "Falha ao analisar as regras da IA."),
      );
    }
  }

  async generateRuleCorrection(
    issue: IRuleAuditIssue,
    summary: string,
    userInstruction?: string,
  ): Promise<IRuleCorrectionResult> {
    try {
      const response = await this.api.post<IRuleCorrectionResult>(
        "bot-rules/ai-correction",
        { issue, summary, userInstruction },
        { timeout: 120 * 1000 },
      );
      return response.data;
    } catch (e) {
      throw new Error(
        getApiErrorMessage(e, "Falha ao gerar a correção da regra."),
      );
    }
  }

  async applyRuleCorrection(
    updates: IRuleCorrectionApplyUpdate[],
  ): Promise<number> {
    try {
      const response = await this.api.post<{ updated: number }>(
        "bot-rules/ai-correction/apply",
        { updates },
        { timeout: 60 * 1000 },
      );
      return response.data.updated;
    } catch (e) {
      throw new Error(
        getApiErrorMessage(e, "Falha ao aplicar a correção."),
      );
    }
  }

  // --- CATEGORIAS DE REGRAS ---
  async getRuleCategories(): Promise<IRuleCategory[]> {
    try {
      const response = await this.api.get<IRuleCategory[]>("rule-categories/");
      return response.data;
    } catch (e) {
      console.error("Erro ao buscar categorias: ", e);
      return [];
    }
  }

  async createRuleCategory(
    data: IRuleCategoryPayload,
  ): Promise<IRuleCategory> {
    try {
      const response = await this.api.post<IRuleCategory>(
        "rule-categories/",
        data,
      );
      return response.data;
    } catch (e) {
      throw new Error(
        getApiErrorMessage(e, "Falha ao criar a categoria."),
      );
    }
  }

  async updateRuleCategory(
    id: number,
    data: Partial<IRuleCategoryPayload>,
  ): Promise<IRuleCategory> {
    try {
      const response = await this.api.put<IRuleCategory>(
        `rule-categories/${id}`,
        data,
      );
      return response.data;
    } catch (e) {
      throw new Error(
        getApiErrorMessage(e, "Falha ao atualizar a categoria."),
      );
    }
  }

  async deleteRuleCategory(
    id: number,
    reassignToId?: number,
  ): Promise<void> {
    try {
      await this.api.delete(`rule-categories/${id}`, {
        params: reassignToId ? { reassignToId } : undefined,
      });
    } catch (e) {
      throw new Error(
        getApiErrorMessage(e, "Falha ao excluir a categoria."),
      );
    }
  }

  // --- MÍDIA ---
  async uploadMedia(
    file: File,
    data?: { key?: string; alt?: string },
  ): Promise<IMediaAsset> {
    const formData = new FormData();
    formData.append("file", file);
    if (data?.key) formData.append("key", data.key);
    if (data?.alt) formData.append("alt", data.alt);

    const response = await this.api.post<IMediaAsset>("media/", formData);
    return response.data;
  }

  async updateMedia(
    id: number,
    data: { key?: string | null; alt?: string | null; enabled?: boolean },
  ): Promise<IMediaAsset> {
    const response = await this.api.put<IMediaAsset>(`media/${id}`, data);
    return response.data;
  }

  async deleteMedia(id: number): Promise<void> {
    await this.api.delete(`media/${id}`);
  }
}

export const api = new Api();
