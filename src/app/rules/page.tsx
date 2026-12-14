"use client";

import {
  useEffect,
  useState,
  useCallback,
  FormEvent,
  useMemo,
  useRef,
  useId,
} from "react";
import {
  FiCheck,
  FiChevronDown,
  FiCpu,
  FiPlus,
  FiRefreshCw,
  FiTag,
  FiX,
} from "react-icons/fi";
import {
  api,
  IBotRule,
  IBotRuleSuggestion,
  IRuleAuditIssue,
  IRuleAuditResult,
  IRuleCategory,
  IRuleCorrectionFields,
  IRuleCorrectionResult,
  IRuleCorrectionUpdate,
  RuleAuditSeverity,
} from "../../config";
import {
  Badge,
  Button,
  Card,
  ColorBadge,
  EmptyState,
  Field,
  Input,
  Modal,
  Page,
  Select,
  Switch,
  Textarea,
  cx,
} from "@/components/ui";
import { MarkdownEditor, MarkdownPreview } from "@/components/MarkdownEditor";
import { useConfirm } from "@/components/ConfirmProvider";
import { useToast } from "@/components/ToastProvider";

const EMPTY_FORM = {
  title: "",
  description: "",
  rule: "",
  categoryId: null as number | null,
  imageId: null as number | null,
  imageEnabled: true,
  imageCooldownHours: 0,
};

const DEFAULT_CATEGORY_COLOR = "#3b82f6";

const EMPTY_CATEGORY_FORM = {
  name: "",
  description: "",
  color: DEFAULT_CATEGORY_COLOR,
  isGlobal: false,
};

function toPickerColor(color: string) {
  const match = /^#?([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.exec(color.trim());
  if (!match) return DEFAULT_CATEGORY_COLOR;

  const hex = match[1].toLowerCase();
  return hex.length === 3
    ? `#${hex
        .split("")
        .map((char) => char + char)
        .join("")}`
    : `#${hex}`;
}

const auditSeverityMeta: Record<
  RuleAuditSeverity,
  { label: string; tone: "red" | "amber" | "blue" }
> = {
  high: { label: "Alta", tone: "red" },
  medium: { label: "Média", tone: "amber" },
  low: { label: "Baixa", tone: "blue" },
};

type AuditIssueStatus = "corrected" | "rejected";

function AuditProgress({
  total,
  corrected,
  rejected,
}: {
  total: number;
  corrected: number;
  rejected: number;
}) {
  const resolved = corrected + rejected;
  const pending = Math.max(0, total - resolved);
  const correctedPercent = total > 0 ? (corrected / total) * 100 : 0;
  const rejectedPercent = total > 0 ? (rejected / total) * 100 : 0;
  const resolvedPercent = total > 0 ? Math.round((resolved / total) * 100) : 0;

  return (
    <div className="rounded-xl border border-gray-200 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-gray-900">
          Progresso das correções
        </h3>
        <span className="text-xs font-medium text-gray-500">
          {resolved} de {total} revisado(s) · {resolvedPercent}%
        </span>
      </div>

      <div className="mt-3 flex h-2.5 w-full overflow-hidden rounded-full bg-gray-200">
        <div
          className="bg-green-500 transition-all duration-300"
          style={{ width: `${correctedPercent}%` }}
          title={`Corrigidas: ${corrected}`}
        />
        <div
          className="bg-red-400 transition-all duration-300"
          style={{ width: `${rejectedPercent}%` }}
          title={`Rejeitadas: ${rejected}`}
        />
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-gray-600">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-green-500" />
          Corrigidas:{" "}
          <strong className="font-semibold text-gray-800">{corrected}</strong>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-red-400" />
          Rejeitadas:{" "}
          <strong className="font-semibold text-gray-800">{rejected}</strong>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-gray-300" />
          Pendentes:{" "}
          <strong className="font-semibold text-gray-800">{pending}</strong>
        </span>
      </div>
    </div>
  );
}

function getCorrectionChanges(update: IRuleCorrectionUpdate) {
  const before = update.current;
  const after = update.suggested;

  return {
    title: before.title !== after.title,
    category: before.categoryId !== after.categoryId,
    description:
      (before.description ?? "") !== (after.description ?? ""),
    rule: (before.rule ?? "") !== (after.rule ?? ""),
  };
}

function correctionHasChanges(correction: IRuleCorrectionResult) {
  return correction.updates.some((update) =>
    Object.values(getCorrectionChanges(update)).some(Boolean),
  );
}

function CorrectionRulePreview({
  update,
  categories,
  disabled,
  onChange,
}: {
  update: IRuleCorrectionUpdate;
  categories: IRuleCategory[];
  disabled?: boolean;
  onChange: (patch: Partial<IRuleCorrectionFields>) => void;
}) {
  const before = update.current;
  const after = update.suggested;
  const changes = getCorrectionChanges(update);
  const changedCount = Object.values(changes).filter(Boolean).length;
  const categoryExists = categories.some(
    (category) => category.id === after.categoryId,
  );

  return (
    <div className="rounded-lg border border-gray-200 bg-white p-3">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Badge>
          {before.categoryName} / {before.title}
        </Badge>
        {changes.title && <Badge tone="amber">Título alterado</Badge>}
        {changes.category && (
          <Badge tone="amber">Categoria alterada</Badge>
        )}
        {changes.description && (
          <Badge tone="amber">Descrição alterada</Badge>
        )}
        {changes.rule && <Badge tone="amber">Conteúdo alterado</Badge>}
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        <div className="rounded-lg border border-gray-200 bg-gray-50 p-3">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">
            Antes
          </p>

          <div className="mt-3 space-y-3">
            {changes.title && (
              <div>
                <p className="text-sm font-medium text-gray-700">Título</p>
                <p className="mt-1.5 rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs text-gray-700">
                  {before.title}
                </p>
              </div>
            )}

            {changes.category && (
              <div>
                <p className="text-sm font-medium text-gray-700">
                  Categoria
                </p>
                <p className="mt-1.5 rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs text-gray-700">
                  {before.categoryName}
                </p>
              </div>
            )}

            {changes.description && (
              <div>
                <p className="text-sm font-medium text-gray-700">
                  Descrição
                </p>
                <p className="mt-1.5 whitespace-pre-wrap rounded-lg border border-gray-200 bg-white p-3 text-xs leading-relaxed text-gray-700">
                  {before.description || "—"}
                </p>
              </div>
            )}

            {changes.rule && (
              <div>
                <p className="text-sm font-medium text-gray-700">
                  Conteúdo da regra
                </p>
                <div className="mt-1.5 rounded-lg border border-gray-200 bg-white p-3">
                  <MarkdownPreview value={before.rule ?? ""} />
                </div>
              </div>
            )}

            {changedCount === 0 && (
              <p className="rounded-lg border border-gray-200 bg-white p-3 text-xs text-gray-600">
                Nenhum campo diferente do texto original.
              </p>
            )}
          </div>
        </div>

        <div className="rounded-lg border border-green-200 bg-green-50/40 p-3">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-green-700">
            Depois
          </p>
          <p className="mt-1 text-xs text-green-800">
            {changedCount > 0
              ? `Ajuste ${
                  changedCount > 1 ? "os campos abaixo" : "o campo abaixo"
                } antes de aceitar.`
              : "Nenhum campo diferente do texto original."}
          </p>

          <div className="mt-3 space-y-3">
            {changes.title && (
              <Field
                label="Título"
                htmlFor={`correction-title-${update.ruleId}`}
              >
                <Input
                  id={`correction-title-${update.ruleId}`}
                  value={after.title}
                  onChange={(event) =>
                    onChange({ title: event.target.value })
                  }
                  disabled={disabled}
                />
              </Field>
            )}

            {changes.category && (
              <Field
                label="Categoria"
                htmlFor={`correction-category-${update.ruleId}`}
              >
                <Select
                  id={`correction-category-${update.ruleId}`}
                  value={after.categoryId ?? ""}
                  onChange={(event) => {
                    const value = event.target.value;
                    if (!value) {
                      onChange({
                        categoryId: null,
                        categoryName: "Sem categoria",
                      });
                      return;
                    }

                    const categoryId = Number(value);
                    const category = categories.find(
                      (item) => item.id === categoryId,
                    );
                    onChange({
                      categoryId,
                      categoryName: category?.name ?? after.categoryName,
                    });
                  }}
                  disabled={disabled}
                >
                  <option value="">Sem categoria</option>
                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                  {after.categoryId !== null && !categoryExists && (
                    <option value={after.categoryId}>
                      {after.categoryName}
                    </option>
                  )}
                </Select>
              </Field>
            )}

            {changes.description && (
              <Field
                label="Descrição"
                htmlFor={`correction-description-${update.ruleId}`}
              >
                <Textarea
                  id={`correction-description-${update.ruleId}`}
                  rows={2}
                  value={after.description ?? ""}
                  onChange={(event) =>
                    onChange({
                      description: event.target.value || null,
                    })
                  }
                  disabled={disabled}
                />
              </Field>
            )}

            {changes.rule && (
              <Field
                label="Conteúdo da regra"
                htmlFor={`correction-rule-${update.ruleId}`}
              >
                <MarkdownEditor
                  id={`correction-rule-${update.ruleId}`}
                  value={after.rule ?? ""}
                  onChange={(value) => onChange({ rule: value })}
                  initialMode="preview"
                  rows={8}
                  disabled={disabled}
                />
              </Field>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function AuditIssueCard({
  issue,
  auditSummary,
  categories,
  status,
  onStatusChange,
  onRulesUpdated,
}: {
  issue: IRuleAuditIssue;
  auditSummary: string;
  categories: IRuleCategory[];
  status?: AuditIssueStatus;
  onStatusChange: (status: AuditIssueStatus | null) => void;
  onRulesUpdated: () => Promise<void>;
}) {
  const toast = useToast();
  const severity = auditSeverityMeta[issue.severity] ?? auditSeverityMeta.medium;
  const guidanceId = useId();
  const [isGenerating, setIsGenerating] = useState(false);
  const [isGeneratingWithGuidance, setIsGeneratingWithGuidance] =
    useState(false);
  const [guidance, setGuidance] = useState("");
  const [correction, setCorrection] =
    useState<IRuleCorrectionResult | null>(null);
  const [isApplying, setIsApplying] = useState(false);
  const isApplied = status === "corrected";
  const isRejected = status === "rejected";

  useEffect(() => {
    setCorrection(null);
    setGuidance("");
  }, [issue]);

  function updateSuggested(
    ruleId: number,
    patch: Partial<IRuleCorrectionFields>,
  ) {
    setCorrection((current) => {
      if (!current) return current;

      return {
        ...current,
        updates: current.updates.map((update) =>
          update.ruleId === ruleId
            ? { ...update, suggested: { ...update.suggested, ...patch } }
            : update,
        ),
      };
    });
  }

  function handleRejectRecommendation() {
    setCorrection(null);
    setGuidance("");
    onStatusChange("rejected");
    toast.info(
      "Recomendação rejeitada",
      "O problema foi marcado como revisado e não precisa de correção.",
    );
  }

  function handleDiscardCorrection() {
    setCorrection(null);
    setGuidance("");
  }

  async function handleGenerateCorrection() {
    if (issue.rules.length === 0) return;

    setIsGenerating(true);

    try {
      const result = await api.generateRuleCorrection(issue, auditSummary);
      setCorrection(result);
      setGuidance("");

      if (result.updates.length === 0) {
        toast.info("Nenhuma alteração sugerida", result.summary);
      }
    } catch (error) {
      toast.error(
        "Falha ao gerar a correção",
        error instanceof Error
          ? error.message
          : "Não foi possível gerar a correção.",
      );
    } finally {
      setIsGenerating(false);
    }
  }

  async function handleGenerateWithGuidance() {
    const instruction = guidance.trim();
    if (!instruction) return;

    setIsGeneratingWithGuidance(true);

    try {
      const result = await api.generateRuleCorrection(
        issue,
        auditSummary,
        instruction,
      );
      setCorrection(result);

      if (result.updates.length === 0) {
        toast.info(
          "Ainda sem sugestão automática",
          "A IA não conseguiu gerar alterações com essa explicação. Tente detalhar mais a regra.",
        );
      } else {
        setGuidance("");
        toast.success(
          "Sugestão atualizada",
          "Confira o Antes/Depois e ajuste se necessário.",
        );
      }
    } catch (error) {
      toast.error(
        "Falha ao gerar a sugestão",
        error instanceof Error
          ? error.message
          : "Não foi possível gerar a sugestão com a explicação.",
      );
    } finally {
      setIsGeneratingWithGuidance(false);
    }
  }

  async function handleApplyCorrection() {
    if (!correction || correction.updates.length === 0) return;

    if (
      correction.updates.some((update) => !update.suggested.title.trim())
    ) {
      toast.error(
        "Título obrigatório",
        "Todas as regras precisam de um título antes de aceitar a correção.",
      );
      return;
    }

    if (!correctionHasChanges(correction)) {
      toast.info(
        "Nenhuma alteração",
        "Ajuste a sugestão antes de aceitar ou descarte a correção.",
      );
      return;
    }

    setIsApplying(true);

    try {
      const updated = await api.applyRuleCorrection(
        correction.updates.map((update) => ({
          ruleId: update.ruleId,
          title: update.suggested.title,
          description: update.suggested.description,
          rule: update.suggested.rule,
          categoryId: update.suggested.categoryId,
        })),
      );

      await onRulesUpdated();
      setCorrection(null);
      setGuidance("");
      onStatusChange("corrected");
      toast.success(
        "Correção aplicada",
        `${updated} regra(s) atualizada(s). Reanalise para confirmar.`,
      );
    } catch (error) {
      toast.error(
        "Falha ao aplicar a correção",
        error instanceof Error
          ? error.message
          : "Não foi possível aplicar a correção.",
      );
    } finally {
      setIsApplying(false);
    }
  }

  const canApplyCorrection = correction
    ? correctionHasChanges(correction)
    : false;

  return (
    <div className="rounded-xl border border-gray-200 bg-white p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h4 className="text-sm font-semibold text-gray-900">{issue.title}</h4>
        <div className="flex flex-wrap items-center gap-2">
          {isApplied && <Badge tone="green">Correção aplicada</Badge>}
          {isRejected && (
            <Badge tone="green" className="gap-1">
              <FiCheck className="h-3 w-3" />
              Recomendação rejeitada
            </Badge>
          )}
          <Badge tone={severity.tone}>{severity.label}</Badge>
        </div>
      </div>

      {issue.description && (
        <p className="mt-2 whitespace-pre-wrap text-sm text-gray-700">
          {issue.description}
        </p>
      )}

      {issue.rules.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {issue.rules.map((rule) => (
            <Badge key={`${rule.category}-${rule.title}`}>
              {rule.category} / {rule.title}
            </Badge>
          ))}
        </div>
      )}

      {issue.evidence.length > 0 && (
        <div className="mt-3 space-y-1.5">
          <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
            Evidências
          </p>
          {issue.evidence.map((item, index) => (
            <p
              key={index}
              className="whitespace-pre-wrap rounded-lg bg-gray-50 px-3 py-2 font-mono text-xs text-gray-700"
            >
              {item}
            </p>
          ))}
        </div>
      )}

      {issue.recommendation && (
        <div className="mt-3 rounded-lg border border-blue-100 bg-blue-50 p-3 text-sm text-blue-900">
          <span className="font-semibold">Recomendação: </span>
          {issue.recommendation}
        </div>
      )}

      {!correction && !isApplied && !isRejected && (
        <div className="mt-4 flex flex-wrap items-center justify-end gap-2 border-t border-gray-100 pt-3">
          {issue.rules.length === 0 && (
            <span className="mr-auto text-xs text-gray-500">
              Sem regras vinculadas para gerar correção.
            </span>
          )}

          <Button
            variant="danger"
            size="sm"
            onClick={handleRejectRecommendation}
            disabled={isGenerating || isApplying}
          >
            <FiX className="h-4 w-4" />
            Rejeitar
          </Button>

          {issue.rules.length > 0 && (
            <Button
              variant="secondary"
              size="sm"
              onClick={handleGenerateCorrection}
              disabled={isGenerating || isApplying}
            >
              <FiCpu className="h-4 w-4" />
              {isGenerating ? "Gerando correção..." : "Gerar correção"}
            </Button>
          )}
        </div>
      )}

      {isApplied && (
        <p className="mt-4 rounded-lg border border-green-200 bg-green-50 p-3 text-xs text-green-800">
          Correção aplicada. Use “Reanalisar regras” para verificar se o
          problema foi resolvido.
        </p>
      )}

      {isRejected && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-green-200 bg-green-50 p-3">
          <p className="flex items-center gap-2 text-xs text-green-800">
            <FiCheck className="h-4 w-4 shrink-0" />
            Recomendação marcada como revisada. Nenhuma correção será aplicada.
          </p>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onStatusChange(null)}
          >
            Desfazer
          </Button>
        </div>
      )}

      {correction && (
        <div className="mt-4 rounded-xl border border-green-200 bg-green-50/40 p-4">
          <div>
            <h5 className="text-sm font-semibold text-gray-900">
              Sugestão de correção
            </h5>
            <p className="mt-1 whitespace-pre-wrap text-sm text-gray-700">
              {correction.summary}
            </p>
          </div>

          {correction.notes.length > 0 && (
            <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-gray-600">
              {correction.notes.map((note, index) => (
                <li key={index}>{note}</li>
              ))}
            </ul>
          )}

          {correction.updates.length === 0 ? (
            <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3">
              <p className="text-sm font-medium text-amber-900">
                A IA não sugeriu alterações automáticas para este problema.
              </p>
              <p className="mt-1 text-xs text-amber-800">
                Explique abaixo qual regra deve prevalecer ou como o hotel
                quer tratar o caso.
              </p>

              <Field
                label="Explicação para a IA"
                htmlFor={guidanceId}
                hint="A IA usará essa explicação como decisão oficial para gerar a correção."
                className="mt-3"
              >
                <Textarea
                  id={guidanceId}
                  rows={3}
                  value={guidance}
                  onChange={(event) => setGuidance(event.target.value)}
                  placeholder="Ex: Em saídas antecipadas, o hóspede tem direito a reembolso de 70%, retendo multa de 30%."
                  disabled={
                    isGeneratingWithGuidance ||
                    isGenerating ||
                    isApplying
                  }
                />
              </Field>

              <div className="mt-2 flex justify-end">
                <Button
                  size="sm"
                  onClick={handleGenerateWithGuidance}
                  disabled={
                    !guidance.trim() ||
                    isGeneratingWithGuidance ||
                    isGenerating ||
                    isApplying
                  }
                >
                  <FiCpu className="h-4 w-4" />
                  {isGeneratingWithGuidance
                    ? "Gerando sugestão..."
                    : "Gerar sugestão com explicação"}
                </Button>
              </div>
            </div>
          ) : (
            <div className="mt-3 space-y-3">
              {correction.updates.map((update) => (
                <CorrectionRulePreview
                  key={update.ruleId}
                  update={update}
                  categories={categories}
                  disabled={
                    isApplying || isGenerating || isGeneratingWithGuidance
                  }
                  onChange={(patch) =>
                    updateSuggested(update.ruleId, patch)
                  }
                />
              ))}
            </div>
          )}

          <div className="mt-4 flex flex-wrap justify-end gap-2 border-t border-green-200/70 pt-3">
            {correction.updates.length > 0 && (
              <Button
                variant="secondary"
                size="sm"
                onClick={handleGenerateCorrection}
                disabled={
                  isGenerating || isApplying || isGeneratingWithGuidance
                }
              >
                <FiRefreshCw
                  className={cx(
                    "h-4 w-4",
                    isGenerating && "animate-spin",
                  )}
                />
                {isGenerating
                  ? "Gerando sugestão..."
                  : "Gerar sugestão novamente"}
              </Button>
            )}
            <Button
              variant="secondary"
              size="sm"
              onClick={handleDiscardCorrection}
              disabled={
                isApplying || isGenerating || isGeneratingWithGuidance
              }
            >
              Descartar
            </Button>
            <Button
              size="sm"
              onClick={handleApplyCorrection}
              disabled={
                isApplying ||
                isGenerating ||
                isGeneratingWithGuidance ||
                !canApplyCorrection
              }
            >
              {isApplying ? "Aplicando..." : "Aceitar correção"}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

function AuditSection({
  sectionKey,
  title,
  issues,
  tone,
  emptyMessage,
  auditSummary,
  categories,
  statuses,
  onIssueStatusChange,
  onRulesUpdated,
}: {
  sectionKey: "conflicts" | "ambiguities";
  title: string;
  issues: IRuleAuditIssue[];
  tone: "red" | "amber";
  emptyMessage: string;
  auditSummary: string;
  categories: IRuleCategory[];
  statuses: Record<string, AuditIssueStatus>;
  onIssueStatusChange: (
    issueKey: string,
    status: AuditIssueStatus | null,
  ) => void;
  onRulesUpdated: () => Promise<void>;
}) {
  return (
    <section>
      <div className="mb-2 flex items-center gap-2">
        <h3 className="text-base font-semibold text-gray-900">{title}</h3>
        <Badge tone={issues.length > 0 ? tone : "green"}>
          {issues.length}
        </Badge>
      </div>

      {issues.length === 0 ? (
        <p className="rounded-lg border border-gray-200 bg-gray-50 p-3 text-sm text-gray-600">
          {emptyMessage}
        </p>
      ) : (
        <div className="space-y-3">
          {issues.map((issue, index) => {
            const issueKey = `${sectionKey}-${index}`;

            return (
              <AuditIssueCard
                key={issueKey}
                issue={issue}
                auditSummary={auditSummary}
                categories={categories}
                status={statuses[issueKey]}
                onStatusChange={(status) =>
                  onIssueStatusChange(issueKey, status)
                }
                onRulesUpdated={onRulesUpdated}
              />
            );
          })}
        </div>
      )}
    </section>
  );
}

export default function BotRulesPage() {
  const toast = useToast();
  const confirm = useConfirm();
  const [rules, setRules] = useState<IBotRule[]>([]);
  const [categories, setCategories] = useState<IRuleCategory[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [selectedCategoryId, setSelectedCategoryId] = useState<
    number | "all"
  >("all");
  const [expandedCategoryIds, setExpandedCategoryIds] = useState<
    Set<number>
  >(new Set());

  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [editingRuleId, setEditingRuleId] = useState<number | null>(null);
  const [isAnalyzingRules, setIsAnalyzingRules] = useState(false);
  const [auditResult, setAuditResult] = useState<IRuleAuditResult | null>(null);
  const [auditIssueStatuses, setAuditIssueStatuses] = useState<
    Record<string, AuditIssueStatus>
  >({});

  const [formData, setFormData] = useState(EMPTY_FORM);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [mediaPreview, setMediaPreview] = useState<string | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const previewObjectUrlRef = useRef<string | null>(null);

  const [isSuggesting, setIsSuggesting] = useState(false);
  const [suggestionError, setSuggestionError] = useState<string | null>(null);
  const [suggestion, setSuggestion] = useState<IBotRuleSuggestion | null>(null);
  const [suggestionSource, setSuggestionSource] = useState({
    title: "",
    description: "",
    rule: "",
    categoryId: null as number | null,
  });
  const suggestionRequestId = useRef(0);

  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [editingCategoryId, setEditingCategoryId] = useState<number | null>(
    null,
  );
  const [categoryForm, setCategoryForm] = useState(EMPTY_CATEGORY_FORM);
  const [categoryError, setCategoryError] = useState<string | null>(null);
  const [isSavingCategory, setIsSavingCategory] = useState(false);
  const [deletingCategory, setDeletingCategory] =
    useState<IRuleCategory | null>(null);
  const [reassignCategoryId, setReassignCategoryId] = useState<number | null>(
    null,
  );

  const refreshData = useCallback(async () => {
    const [nextRules, nextCategories] = await Promise.all([
      api.getBotRules(),
      api.getRuleCategories(),
    ]);
    setRules(nextRules);
    setCategories(nextCategories);
  }, []);

  const fetchData = useCallback(async () => {
    setIsLoading(true);
    await refreshData();
    setIsLoading(false);
  }, [refreshData]);

  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  useEffect(() => {
    if (
      selectedCategoryId !== "all" &&
      !categories.some((category) => category.id === selectedCategoryId)
    ) {
      setSelectedCategoryId("all");
    }
  }, [categories, selectedCategoryId]);

  useEffect(() => {
    return () => {
      if (previewObjectUrlRef.current) {
        URL.revokeObjectURL(previewObjectUrlRef.current);
      }
    };
  }, []);

  function revokePreview() {
    if (previewObjectUrlRef.current) {
      URL.revokeObjectURL(previewObjectUrlRef.current);
      previewObjectUrlRef.current = null;
    }
  }

  const defaultCategoryId = useMemo(
    () =>
      selectedCategoryId !== "all"
        ? selectedCategoryId
        : (categories[0]?.id ?? null),
    [categories, selectedCategoryId],
  );

  function toggleCategory(categoryId: number) {
    setExpandedCategoryIds((current) => {
      const next = new Set(current);
      if (next.has(categoryId)) next.delete(categoryId);
      else next.add(categoryId);
      return next;
    });
  }

  function handleCategoryFilterChange(value: string) {
    const next = value === "all" ? "all" : Number(value);
    setSelectedCategoryId(next);

    if (next !== "all") {
      setExpandedCategoryIds((current) => new Set(current).add(next));
    }
  }

  const openModalForCreate = (categoryId?: number) => {
    if (categories.length === 0) {
      setCategoryError(
        "Crie pelo menos uma categoria antes de cadastrar regras.",
      );
      setIsCategoryModalOpen(true);
      return;
    }

    setFormData({
      ...EMPTY_FORM,
      categoryId: categoryId ?? defaultCategoryId,
    });
    revokePreview();
    setSelectedFile(null);
    setMediaPreview(null);
    setImageError(null);
    setSuggestion(null);
    setSuggestionError(null);
    setSuggestionSource({ title: "", description: "", rule: "", categoryId: null });
    setEditingRuleId(null);
    setIsModalOpen(true);
  };

  const openModalForEdit = (rule: IBotRule) => {
    setFormData({
      title: rule.title,
      description: rule.description || "",
      rule: rule.rule || "",
      categoryId: rule.categoryId ?? defaultCategoryId,
      imageId: rule.imageId,
      imageEnabled: rule.imageEnabled,
      imageCooldownHours: rule.imageCooldownHours,
    });
    revokePreview();
    setSelectedFile(null);
    setMediaPreview(rule.image?.url ?? null);
    setImageError(null);
    setSuggestion(null);
    setSuggestionError(null);
    setSuggestionSource({ title: "", description: "", rule: "", categoryId: null });
    setEditingRuleId(rule.id);
    setIsModalOpen(true);
  };

  const closeModal = () => {
    suggestionRequestId.current += 1;
    setIsModalOpen(false);
    setFormData(EMPTY_FORM);
    revokePreview();
    setSelectedFile(null);
    setMediaPreview(null);
    setImageError(null);
    setIsSuggesting(false);
    setSuggestion(null);
    setSuggestionError(null);
    setSuggestionSource({ title: "", description: "", rule: "", categoryId: null });
    setEditingRuleId(null);
  };

  function handleImageUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    revokePreview();
    const previewUrl = URL.createObjectURL(file);
    previewObjectUrlRef.current = previewUrl;
    setMediaPreview(previewUrl);
    setSelectedFile(file);
    setFormData((current) => ({
      ...current,
      imageId: null,
      imageCooldownHours: current.imageId
        ? current.imageCooldownHours
        : 0,
    }));
    setImageError(null);

    if (imageInputRef.current) imageInputRef.current.value = "";
  }

  function handleRemoveImage() {
    revokePreview();
    setSelectedFile(null);
    setMediaPreview(null);
    setFormData((current) => ({ ...current, imageId: null }));
  }

  async function requestSuggestion() {
    if (
      !formData.title.trim() &&
      !formData.description.trim() &&
      !formData.rule.trim()
    ) {
      setSuggestionError(
        "Preencha ao menos o título ou o conteúdo da regra antes de pedir uma recomendação.",
      );
      return;
    }

    const requestId = ++suggestionRequestId.current;
    const source = {
      title: formData.title,
      description: formData.description,
      rule: formData.rule,
      categoryId: formData.categoryId,
    };
    setSuggestionSource(source);
    setIsSuggesting(true);
    setSuggestionError(null);

    try {
      const result = await api.suggestBotRule({
        id: editingRuleId ?? undefined,
        title: source.title,
        description: source.description || null,
        rule: source.rule || null,
        categoryId: source.categoryId,
      });

      if (requestId !== suggestionRequestId.current) return;
      setSuggestion(result);
    } catch (error) {
      if (requestId !== suggestionRequestId.current) return;
      const message =
        error instanceof Error
          ? error.message
          : "Falha ao gerar a recomendação da IA.";
      setSuggestionError(message);
      toast.error("Falha ao gerar a recomendação", message);
    } finally {
      if (requestId === suggestionRequestId.current) {
        setIsSuggesting(false);
      }
    }
  }

  function acceptSuggestion() {
    if (!suggestion) return;

    setFormData((current) => ({
      ...current,
      title: suggestion.title,
      description: suggestion.description ?? "",
      rule: suggestion.rule,
      categoryId: suggestion.categoryId ?? current.categoryId,
    }));
    setSuggestion(null);
    setSuggestionError(null);
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();

    if (!formData.title.trim()) {
      toast.error("Título obrigatório", "Informe um título para a regra.");
      return;
    }

    if (!formData.categoryId) {
      toast.error(
        "Categoria obrigatória",
        "Escolha uma categoria para a regra.",
      );
      return;
    }

    setIsSubmitting(true);
    let uploadedMediaId: number | null = null;

    try {
      let imageId = formData.imageId;

      if (selectedFile) {
        setIsUploadingImage(true);
        const uploaded = await api.uploadMedia(selectedFile);
        uploadedMediaId = uploaded.id;
        imageId = uploaded.id;
      }

      const payload = {
        title: formData.title,
        description: formData.description || null,
        rule: formData.rule || null,
        categoryId: formData.categoryId,
        imageId,
        imageEnabled: formData.imageEnabled,
        imageCooldownHours: Number(formData.imageCooldownHours) || 0,
      };

      if (editingRuleId) {
        const updated = await api.updateBotRule(editingRuleId, payload);
        if (updated) {
          await refreshData();
          closeModal();
          toast.success(
            "Regra atualizada",
            "As alterações foram salvas com sucesso.",
          );
        } else {
          if (uploadedMediaId) {
            await api.deleteMedia(uploadedMediaId).catch(() => undefined);
          }
          toast.error(
            "Falha ao atualizar a regra",
            "Verifique se o título já existe e tente novamente.",
          );
        }
      } else {
        const created = await api.createBotRule(payload);
        if (created) {
          await refreshData();
          closeModal();
          toast.success(
            "Regra criada",
            "A nova regra já está disponível para a IA.",
          );
        } else {
          if (uploadedMediaId) {
            await api.deleteMedia(uploadedMediaId).catch(() => undefined);
          }
          toast.error(
            "Falha ao criar a regra",
            "O título pode já estar em uso. Revise os dados e tente novamente.",
          );
        }
      }
    } catch (error) {
      if (uploadedMediaId) {
        await api.deleteMedia(uploadedMediaId).catch(() => undefined);
      }
      const message =
        error instanceof Error ? error.message : "Falha ao enviar a imagem.";
      setImageError(message);
      toast.error("Falha ao salvar a regra", message);
    } finally {
      setIsUploadingImage(false);
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id: number) => {
    const isConfirmed = await confirm({
      title: "Excluir regra?",
      description:
        "A IA deixará de utilizar esta regra imediatamente. Essa ação não pode ser desfeita.",
      confirmLabel: "Excluir regra",
      cancelLabel: "Manter regra",
      tone: "danger",
    });
    if (!isConfirmed) return;

    const success = await api.deleteBotRule(id);
    if (!success) {
      toast.error(
        "Falha ao excluir a regra",
        "A regra foi mantida. Tente novamente.",
      );
      return;
    }

    await refreshData();
    toast.success(
      "Regra excluída",
      "A IA deixará de usar esta regra imediatamente.",
    );
  };

  async function handleAnalyzeRules() {
    if (rules.length === 0) {
      toast.info(
        "Nenhuma regra para analisar",
        "Cadastre pelo menos uma regra antes de pedir a análise.",
      );
      return;
    }

    setIsAnalyzingRules(true);

    try {
      const result = await api.analyzeBotRules();
      setAuditResult(result);
      setAuditIssueStatuses({});
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Falha ao analisar as regras da IA.";
      toast.error("Falha ao analisar as regras", message);
    } finally {
      setIsAnalyzingRules(false);
    }
  }

  function updateAuditIssueStatus(
    issueKey: string,
    status: AuditIssueStatus | null,
  ) {
    setAuditIssueStatuses((current) => {
      const next = { ...current };
      if (status) next[issueKey] = status;
      else delete next[issueKey];
      return next;
    });
  }

  function closeAuditModal() {
    setAuditResult(null);
    setAuditIssueStatuses({});
  }

  function openCategoryManager() {
    setCategoryError(null);
    setEditingCategoryId(null);
    setCategoryForm(EMPTY_CATEGORY_FORM);
    setIsCategoryModalOpen(true);
  }

  function closeCategoryManager() {
    setIsCategoryModalOpen(false);
    setEditingCategoryId(null);
    setCategoryForm(EMPTY_CATEGORY_FORM);
    setCategoryError(null);
    setDeletingCategory(null);
  }

  function startEditCategory(category: IRuleCategory) {
    setEditingCategoryId(category.id);
    setCategoryForm({
      name: category.name,
      description: category.description ?? "",
      color: category.color,
      isGlobal: category.isGlobal,
    });
    setCategoryError(null);
  }

  function cancelEditCategory() {
    setEditingCategoryId(null);
    setCategoryForm(EMPTY_CATEGORY_FORM);
    setCategoryError(null);
  }

  async function saveCategory() {
    if (!categoryForm.name.trim()) {
      setCategoryError("O nome da categoria é obrigatório.");
      toast.error(
        "Nome da categoria obrigatório",
        "Informe um nome para salvar a categoria.",
      );
      return;
    }

    setIsSavingCategory(true);
    setCategoryError(null);

    try {
      if (editingCategoryId) {
        await api.updateRuleCategory(editingCategoryId, {
          name: categoryForm.name,
          description: categoryForm.description || null,
          color: categoryForm.color,
          isGlobal: categoryForm.isGlobal,
        });
        toast.success(
          "Categoria atualizada",
          "As alterações foram salvas com sucesso.",
        );
      } else {
        await api.createRuleCategory({
          name: categoryForm.name,
          description: categoryForm.description || null,
          color: categoryForm.color,
          isGlobal: categoryForm.isGlobal,
        });
        toast.success(
          "Categoria criada",
          "A nova categoria já está disponível.",
        );
      }

      await refreshData();
      cancelEditCategory();
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Falha ao salvar a categoria.";
      setCategoryError(message);
      toast.error("Falha ao salvar a categoria", message);
    } finally {
      setIsSavingCategory(false);
    }
  }

  async function moveCategory(
    category: IRuleCategory,
    direction: -1 | 1,
  ) {
    const sorted = [...categories].sort(
      (a, b) => a.position - b.position,
    );
    const index = sorted.findIndex((item) => item.id === category.id);
    const target = sorted[index + direction];
    if (!target) return;

    setCategoryError(null);

    try {
      await Promise.all([
        api.updateRuleCategory(category.id, { position: target.position }),
        api.updateRuleCategory(target.id, { position: category.position }),
      ]);
      await refreshData();
      toast.success(
        "Categorias reordenadas",
        "A nova ordem foi salva.",
      );
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Falha ao reordenar as categorias.";
      setCategoryError(message);
      toast.error("Falha ao reordenar as categorias", message);
    }
  }

  async function requestDeleteCategory(category: IRuleCategory) {
    if (category.ruleCount === 0) {
      const isConfirmed = await confirm({
        title: "Excluir categoria?",
        description: `A categoria "${category.name}" não possui regras e será removida.`,
        confirmLabel: "Excluir categoria",
        cancelLabel: "Cancelar",
        tone: "danger",
      });

      if (isConfirmed) {
        await performDeleteCategory(category.id);
      }
      return;
    }

    const fallback = categories.find((item) => item.id !== category.id);
    if (!fallback) {
      const message =
        "Não é possível excluir a única categoria enquanto houver regras nela.";
      setCategoryError(message);
      toast.error("Falha ao excluir a categoria", message);
      return;
    }

    setReassignCategoryId(fallback.id);
    setDeletingCategory(category);
  }

  async function performDeleteCategory(
    id: number,
    reassignToId?: number,
  ) {
    const previousCategories = categories;
    const categoryName =
      categories.find((category) => category.id === id)?.name ?? "Categoria";
    setCategoryError(null);

    try {
      await api.deleteRuleCategory(id, reassignToId);
      setDeletingCategory(null);
      if (editingCategoryId === id) cancelEditCategory();
      await refreshData();
      toast.success(
        "Categoria excluída",
        `"${categoryName}" foi removida com sucesso.`,
      );
    } catch (error) {
      setCategories(previousCategories);
      const message =
        error instanceof Error
          ? error.message
          : "Falha ao excluir a categoria.";
      setCategoryError(message);
      toast.error("Falha ao excluir a categoria", message);
    }
  }

  const uncategorizedRules = rules.filter((rule) => !rule.categoryId);

  const visibleGroups = categories
    .filter(
      (category) =>
        selectedCategoryId === "all" || category.id === selectedCategoryId,
    )
    .map((category) => ({
      category,
      rules: rules.filter((rule) => rule.categoryId === category.id),
    }));

  if (selectedCategoryId === "all" && uncategorizedRules.length > 0) {
    visibleGroups.push({
      category: {
        id: 0,
        name: "Sem categoria",
        description: "Regras que ainda não foram classificadas.",
        color: "#6b7280",
        position: 9999,
        ruleCount: uncategorizedRules.length,
        isGlobal: false,
      },
      rules: uncategorizedRules,
    });
  }

  const auditTotalIssues = auditResult
    ? auditResult.conflicts.length + auditResult.ambiguities.length
    : 0;
  const auditCorrectedIssues = Object.values(auditIssueStatuses).filter(
    (status) => status === "corrected",
  ).length;
  const auditRejectedIssues = Object.values(auditIssueStatuses).filter(
    (status) => status === "rejected",
  ).length;

  if (isLoading) {
    return (
      <Page title="Regras da IA">
        <div className="flex h-64 items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-blue-600 border-t-transparent" />
        </div>
      </Page>
    );
  }

  return (
    <Page
      title="Regras da IA"
      description="Organize o conhecimento do assistente por tema e mantenha as diretrizes de comportamento."
      actions={
        <>
          <Button
            variant="secondary"
            onClick={handleAnalyzeRules}
            disabled={isAnalyzingRules || isLoading}
          >
            <FiCpu className="h-4 w-4" />
            {isAnalyzingRules
              ? "Analisando regras..."
              : "Analisar regras com IA"}
          </Button>
          <Button variant="secondary" onClick={openCategoryManager}>
            <FiTag className="h-4 w-4" />
            Gerenciar categorias
          </Button>
          <Button onClick={() => openModalForCreate()}>
            <FiPlus className="h-4 w-4" />
            Nova regra
          </Button>
        </>
      }
    >
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <Field
          label="Filtrar por categoria"
          htmlFor="category-filter"
          className="w-full sm:w-72"
        >
          <Select
            id="category-filter"
            value={selectedCategoryId}
            onChange={(event) =>
              handleCategoryFilterChange(event.target.value)
            }
          >
            <option value="all">Todas as categorias</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name} ({category.ruleCount})
              </option>
            ))}
          </Select>
        </Field>

        <p className="pb-2 text-xs text-gray-500">
          {visibleGroups.reduce(
            (total, group) => total + group.rules.length,
            0,
          )}{" "}
          regra(s) exibida(s)
        </p>
      </div>

      {rules.length === 0 && categories.length === 0 ? (
        <EmptyState
          title="Nenhuma regra cadastrada"
          description='Crie uma categoria e clique em "Nova regra" para iniciar.'
        />
      ) : visibleGroups.length === 0 ? (
        <EmptyState
          title="Nenhuma regra nesta categoria"
          description="Use o botão Nova regra para adicionar conhecimento a este tema."
        />
      ) : (
        <div className="space-y-6">
          {visibleGroups.map(({ category, rules: categoryRules }) => {
            const isExpanded = expandedCategoryIds.has(category.id);

            return (
              <Card key={category.id} className="overflow-hidden">
              <div
                className={cx(
                  "flex flex-col gap-3 bg-white px-5 py-4 transition-colors hover:bg-gray-50/80 sm:flex-row sm:items-start sm:justify-between",
                  isExpanded && "border-b border-gray-200",
                )}
              >
                <button
                  type="button"
                  onClick={() => toggleCategory(category.id)}
                  aria-expanded={isExpanded}
                  aria-controls={`category-panel-${category.id}`}
                  title={
                    isExpanded ? "Recolher categoria" : "Expandir categoria"
                  }
                  className="flex min-w-0 flex-1 items-start gap-3 rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2"
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-gray-200 bg-white text-gray-600 shadow-sm">
                    <FiChevronDown
                      className={cx(
                        "h-4 w-4 transition-transform",
                        isExpanded && "rotate-180",
                      )}
                    />
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full border border-black/10"
                        style={{ backgroundColor: category.color }}
                        aria-hidden
                      />
                      <span className="text-base font-semibold text-gray-900">
                        {category.name}
                      </span>
                      <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-600">
                        {categoryRules.length} regra(s)
                      </span>
                      {category.isGlobal && (
                        <Badge tone="blue">Sempre incluir</Badge>
                      )}
                    </div>
                    {category.description && (
                      <p
                        className={cx(
                          "mt-1.5 max-w-3xl text-sm text-gray-600",
                          !isExpanded && "line-clamp-2",
                        )}
                      >
                        {category.description}
                      </p>
                    )}
                  </div>
                </button>

                {category.id !== 0 && (
                  <div className="flex shrink-0 items-center gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        setSelectedCategoryId(category.id);
                        setExpandedCategoryIds((current) =>
                          new Set(current).add(category.id),
                        );
                        openModalForCreate(category.id);
                      }}
                    >
                      + Regra neste tema
                    </Button>
                  </div>
                )}
              </div>

              {isExpanded && (
                <div id={`category-panel-${category.id}`}>
                  {categoryRules.length === 0 ? (
                    <p className="px-5 py-8 text-center text-sm text-gray-500">
                      Nenhuma regra cadastrada nesta categoria.
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-200 text-left text-sm">
                    <thead className="bg-white">
                      <tr>
                        {["Título / Gatilho", "Descrição (uso da IA)", "Ações"].map(
                          (label) => (
                            <th
                              key={label}
                              className={`px-6 py-3 text-xs font-semibold uppercase tracking-wide text-gray-500 ${
                                label === "Ações" ? "text-right" : ""
                              }`}
                            >
                              {label}
                            </th>
                          ),
                        )}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {categoryRules.map((rule) => (
                        <tr
                          key={rule.id}
                          className="align-top transition-colors hover:bg-gray-50/60"
                        >
                          <td className="max-w-[250px] px-6 py-5 font-medium text-gray-900">
                            {rule.title}
                            {rule.image && (
                              <img
                                src={rule.image.url}
                                alt="Imagem da regra"
                                className="mt-2 h-12 w-20 rounded border border-gray-200 object-cover"
                              />
                            )}
                          </td>
                          <td className="max-w-2xl px-6 py-5 leading-relaxed text-gray-700">
                            <span className="whitespace-pre-wrap">
                              {rule.description || (
                                <span className="italic text-gray-400">
                                  Sem descrição
                                </span>
                              )}
                            </span>
                          </td>
                          <td className="whitespace-nowrap px-6 py-5 text-right">
                            <div className="flex justify-end gap-2">
                              <Button
                                variant="secondary"
                                size="sm"
                                onClick={() => openModalForEdit(rule)}
                              >
                                Editar
                              </Button>
                              <Button
                                variant="danger"
                                size="sm"
                                disabled={Boolean(rule.category?.isGlobal)}
                                title={
                                  rule.category?.isGlobal
                                    ? "Regras da categoria global não podem ser excluídas."
                                    : undefined
                                }
                                onClick={() => handleDelete(rule.id)}
                              >
                                Excluir
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                  )}
                </div>
              )}
            </Card>
          );
        })}
        </div>
      )}

      <Modal
        open={isModalOpen}
        onClose={closeModal}
        title={editingRuleId ? "Editar regra" : "Criar nova regra"}
        size="xl"
      >
        <form onSubmit={handleSubmit} className="flex flex-col gap-5">
          <div className="flex flex-col gap-3 rounded-xl border border-blue-200 bg-blue-50 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-semibold text-blue-900">
                Auxílio da IA
              </p>
              <p className="mt-0.5 text-xs text-blue-700">
                Peça uma revisão do título, da descrição e do conteúdo. Você
                decide se aceita ou mantém o texto atual.
              </p>
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={requestSuggestion}
              disabled={
                isSuggesting ||
                isSubmitting ||
                (!formData.title.trim() &&
                  !formData.description.trim() &&
                  !formData.rule.trim())
              }
              className="shrink-0"
            >
              {isSuggesting ? "Gerando recomendação..." : "Gerar recomendação da IA"}
            </Button>
          </div>

          {suggestionError && (
            <div
              className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
              role="alert"
            >
              {suggestionError}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Título" required htmlFor="title">
              <Input
                id="title"
                type="text"
                required
                placeholder="Ex: Políticas importantes"
                value={formData.title}
                onChange={(e) =>
                  setFormData({ ...formData, title: e.target.value })
                }
              />
            </Field>

            <Field
              label="Categoria"
              required
              htmlFor="category"
              hint="A categoria organiza a regra e serve de contexto para a IA."
            >
              <Select
                id="category"
                value={formData.categoryId ?? ""}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    categoryId: e.target.value
                      ? Number(e.target.value)
                      : null,
                  })
                }
              >
                <option value="">Selecione uma categoria</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </Select>
            </Field>
          </div>

          <Field
            label="Descrição / gatilho (o que a IA deve saber para usar esta regra)"
            htmlFor="description"
          >
            <Textarea
              id="description"
              rows={2}
              placeholder="Ex: Utilize para responder sobre horários de entrada e saída..."
              value={formData.description}
              onChange={(e) =>
                setFormData({ ...formData, description: e.target.value })
              }
            />
          </Field>

          <Field
            label="Conteúdo da regra (conhecimento e mensagem da imagem)"
            htmlFor="rule"
            hint="Aceita Markdown. Quando a regra tiver imagem, este conteúdo é a base da legenda. Se houver link, escreva-o aqui."
          >
            <MarkdownEditor
              id="rule"
              rows={12}
              value={formData.rule}
              onChange={(value) =>
                setFormData((current) => ({ ...current, rule: value }))
              }
              placeholder={
                "Ex: - Check-in: A partir das 14h\n- Check-out: Até as 12h..."
              }
            />
          </Field>

          <div className="rounded-xl border border-gray-200 p-5">
            <h3 className="text-base font-semibold text-gray-900">
              Imagem da regra (opcional)
            </h3>
            <p className="mt-1 text-sm text-gray-500">
              Adicione uma imagem para a IA enviar quando usar esta regra.
            </p>

            <div className="mt-4 flex flex-wrap items-center gap-3">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => imageInputRef.current?.click()}
                disabled={isUploadingImage}
              >
                {isUploadingImage
                  ? "Enviando imagem..."
                  : mediaPreview
                    ? "Trocar imagem"
                    : "Escolher imagem"}
              </Button>
              <input
                ref={imageInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleImageUpload}
                disabled={isUploadingImage}
                className="hidden"
              />

              {mediaPreview && (
                <>
                  <img
                    src={mediaPreview}
                    alt="Pré-visualização da imagem"
                    className="h-16 w-24 rounded border border-gray-200 object-cover"
                  />
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleRemoveImage}
                    className="text-red-600 hover:bg-red-50 hover:text-red-700"
                  >
                    Remover imagem
                  </Button>
                </>
              )}
            </div>

            {imageError && (
              <p className="mt-2 text-xs text-red-600">{imageError}</p>
            )}

            {mediaPreview ? (
              <>
                <p className="mt-2 text-xs text-gray-500">
                  A imagem é enviada ao salvar. Trocar/remover a imagem ou
                  excluir a regra apaga o arquivo do servidor.
                </p>

                <p className="mt-3 rounded-lg bg-blue-50 p-3 text-xs text-blue-800">
                  A legenda da imagem usa o{" "}
                  <strong>conteúdo da regra</strong> como base. A IA pode
                  adaptar o texto com o contexto da conversa.
                </p>

                <div className="mt-4 flex flex-wrap items-end gap-6">
                  <Field
                    label="Intervalo entre envios da imagem (horas)"
                    htmlFor="image-cooldown"
                    hint="Tempo mínimo para enviar a mesma imagem novamente. 0 permite enviar sempre."
                    className="w-full sm:w-80"
                  >
                    <Input
                      id="image-cooldown"
                      type="number"
                      min={0}
                      value={formData.imageCooldownHours}
                      onChange={(event) =>
                        setFormData((current) => ({
                          ...current,
                          imageCooldownHours:
                            Number(event.target.value) || 0,
                        }))
                      }
                    />
                  </Field>

                  <div className="flex items-center gap-3 pb-5">
                    <Switch
                      checked={formData.imageEnabled}
                      onCheckedChange={(checked) =>
                        setFormData((current) => ({
                          ...current,
                          imageEnabled: checked,
                        }))
                      }
                      label={
                        formData.imageEnabled
                          ? "Desativar envio de imagem"
                          : "Ativar envio de imagem"
                      }
                    />
                    <span className="text-sm font-medium text-gray-700">
                      Enviar imagem quando esta regra for usada
                    </span>
                  </div>
                </div>
              </>
            ) : (
              <p className="mt-3 text-xs text-gray-500">
                Nenhuma imagem adicionada. As opções de envio aparecem depois
                que você escolher um arquivo.
              </p>
            )}
          </div>

          <div className="flex justify-end gap-3 border-t border-gray-200 pt-4">
            <Button
              variant="secondary"
              onClick={closeModal}
              disabled={isSubmitting}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={isSubmitting || isUploadingImage}>
              {isUploadingImage
                ? "Enviando imagem..."
                : isSubmitting
                  ? "Salvando..."
                  : "Salvar regra"}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(suggestion)}
        onClose={() => setSuggestion(null)}
        title="Recomendação da IA"
        description="Compare o texto atual com a sugestão. Nada é alterado até você aceitar."
        size="xl"
      >
        {suggestion && (
          <div className="space-y-5">
            {suggestion.notes.length > 0 && (
              <div className="rounded-xl border border-blue-200 bg-blue-50 p-4">
                <h3 className="text-sm font-semibold text-blue-900">
                  O que a IA melhorou
                </h3>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-blue-800">
                  {suggestion.notes.map((note, index) => (
                    <li key={index}>{note}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="grid gap-4 lg:grid-cols-2">
              <div className="rounded-xl border border-gray-200 p-4">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                  Antes
                </h3>
                <div className="mt-3 space-y-3">
                  <Field label="Título">
                    <p className="rounded-lg bg-gray-50 p-3 text-sm text-gray-800">
                      {suggestionSource.title || "—"}
                    </p>
                  </Field>
                  <Field label="Categoria">
                    <p className="rounded-lg bg-gray-50 p-3 text-sm text-gray-800">
                      {categories.find(
                        (category) =>
                          category.id === suggestionSource.categoryId,
                      )?.name ?? "Sem categoria"}
                    </p>
                  </Field>
                  <Field label="Descrição">
                    <p className="whitespace-pre-wrap rounded-lg bg-gray-50 p-3 text-sm text-gray-800">
                      {suggestionSource.description || "—"}
                    </p>
                  </Field>
                  <Field label="Conteúdo">
                    <MarkdownPreview
                      value={suggestionSource.rule}
                      className="max-h-64 overflow-y-auto rounded-lg border border-gray-200 bg-gray-50 p-3"
                    />
                  </Field>
                </div>
              </div>

              <div className="rounded-xl border border-green-200 bg-green-50/40 p-4">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-green-700">
                  Depois
                </h3>
                <div className="mt-3 space-y-3">
                  <Field label="Título">
                    <p className="rounded-lg bg-white p-3 text-sm text-gray-800 shadow-sm">
                      {suggestion.title}
                    </p>
                  </Field>
                  <Field label="Categoria">
                    <p className="rounded-lg bg-white p-3 text-sm text-gray-800 shadow-sm">
                      {suggestion.categoryName ??
                        categories.find(
                          (category) =>
                            category.id === suggestion.categoryId,
                        )?.name ??
                        "Sem categoria"}
                    </p>
                  </Field>
                  <Field label="Descrição">
                    <p className="whitespace-pre-wrap rounded-lg bg-white p-3 text-sm text-gray-800 shadow-sm">
                      {suggestion.description || "—"}
                    </p>
                  </Field>
                  <Field label="Conteúdo">
                    <MarkdownPreview
                      value={suggestion.rule}
                      className="max-h-64 overflow-y-auto rounded-lg border border-green-200 bg-white p-3"
                    />
                  </Field>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap justify-end gap-2 border-t border-gray-200 pt-4">
              <Button
                variant="secondary"
                onClick={() => setSuggestion(null)}
              >
                Manter meu texto
              </Button>
              <Button onClick={acceptSuggestion}>Aceitar sugestão</Button>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        open={isCategoryModalOpen}
        onClose={closeCategoryManager}
        title="Categorias de regras"
        description="Organize as regras por tema. A IA recebe o nome da categoria apenas como contexto."
        size="lg"
      >
        <div className="space-y-6">
          <div className="rounded-xl border border-gray-200 bg-gray-50 p-4">
            <h3 className="text-sm font-semibold text-gray-900">
              {editingCategoryId ? "Editar categoria" : "Nova categoria"}
            </h3>

            <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_220px]">
              <Field label="Nome" required htmlFor="category-name">
                <Input
                  id="category-name"
                  value={categoryForm.name}
                  onChange={(event) =>
                    setCategoryForm((current) => ({
                      ...current,
                      name: event.target.value,
                    }))
                  }
                  placeholder="Ex: Reservas e disponibilidade"
                />
              </Field>

              <Field
                label="Cor"
                htmlFor="category-color"
                hint="Hexadecimal, ex: #3b82f6."
              >
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={toPickerColor(categoryForm.color)}
                    onChange={(event) =>
                      setCategoryForm((current) => ({
                        ...current,
                        color: event.target.value,
                      }))
                    }
                    aria-label="Selecionar cor da categoria"
                    className="h-10 w-14 shrink-0 cursor-pointer rounded-lg border border-gray-300 bg-white p-1"
                  />
                  <Input
                    id="category-color"
                    value={categoryForm.color}
                    maxLength={7}
                    onChange={(event) =>
                      setCategoryForm((current) => ({
                        ...current,
                        color: event.target.value,
                      }))
                    }
                    placeholder="#3b82f6"
                    className="font-mono"
                  />
                </div>
              </Field>
            </div>

            <Field
              label="Descrição"
              htmlFor="category-description"
              className="mt-3"
              hint="Ajuda o usuário a entender o tema. A IA recebe apenas o nome."
            >
              <Textarea
                id="category-description"
                rows={2}
                value={categoryForm.description}
                onChange={(event) =>
                  setCategoryForm((current) => ({
                    ...current,
                    description: event.target.value,
                  }))
                }
                placeholder="Ex: Disponibilidade de datas, lotação e passos para fechar a reserva."
              />
            </Field>

            <div className="mt-3 flex items-start gap-3 rounded-lg border border-gray-200 bg-white px-3 py-2">
              <Switch
                checked={categoryForm.isGlobal}
                onCheckedChange={(checked) =>
                  setCategoryForm((current) => ({
                    ...current,
                    isGlobal: checked,
                  }))
                }
                label="Sempre incluir na IA"
              />
              <div>
                <p className="text-sm font-medium text-gray-700">
                  Sempre incluir na IA
                </p>
                <p className="text-xs text-gray-500">
                  As regras desta categoria entram em todas as respostas. Só
                  uma categoria pode ter essa opção.
                </p>
              </div>
            </div>

            {categoryError && (
              <p className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                {categoryError}
              </p>
            )}

            <div className="mt-3 flex flex-wrap justify-end gap-2">
              {editingCategoryId && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={cancelEditCategory}
                  disabled={isSavingCategory}
                >
                  Cancelar edição
                </Button>
              )}
              <Button
                size="sm"
                onClick={saveCategory}
                disabled={isSavingCategory}
              >
                {isSavingCategory
                  ? "Salvando..."
                  : editingCategoryId
                    ? "Salvar alterações"
                    : "Criar categoria"}
              </Button>
            </div>
          </div>

          <div className="space-y-2">
            {categories.length === 0 ? (
              <p className="rounded-lg border border-dashed border-gray-300 p-6 text-center text-sm text-gray-500">
                Nenhuma categoria cadastrada.
              </p>
            ) : (
              categories.map((category, index) => (
                <div
                  key={category.id}
                  className="flex flex-col gap-3 rounded-lg border border-gray-200 p-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <ColorBadge color={category.color}>
                      {category.name}
                    </ColorBadge>
                    {category.isGlobal && (
                      <Badge tone="blue">Sempre incluir</Badge>
                    )}
                    <div className="min-w-0">
                      <p className="text-xs text-gray-500">
                        {category.ruleCount} regra(s)
                      </p>
                      {category.description && (
                        <p className="mt-0.5 line-clamp-2 text-xs text-gray-600">
                          {category.description}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => moveCategory(category, -1)}
                      disabled={index === 0}
                      aria-label="Mover categoria para cima"
                    >
                      ↑
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => moveCategory(category, 1)}
                      disabled={index === categories.length - 1}
                      aria-label="Mover categoria para baixo"
                    >
                      ↓
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => startEditCategory(category)}
                    >
                      Editar
                    </Button>
                    <Button
                      variant="danger"
                      size="sm"
                      onClick={() => requestDeleteCategory(category)}
                      disabled={category.isGlobal}
                      title={
                        category.isGlobal
                          ? "Marque outra categoria como global antes de excluir."
                          : undefined
                      }
                    >
                      Excluir
                    </Button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </Modal>

      <Modal
        open={Boolean(deletingCategory)}
        onClose={() => setDeletingCategory(null)}
        title="Excluir categoria"
        size="md"
      >
        {deletingCategory && (
          <div className="space-y-4">
            <p className="text-sm text-gray-700">
              A categoria <strong>{deletingCategory.name}</strong> possui{" "}
              {deletingCategory.ruleCount} regra(s). Escolha para qual categoria
              elas devem ser movidas antes de excluir.
            </p>

            <Field label="Mover regras para" htmlFor="reassign-category">
              <Select
                id="reassign-category"
                value={reassignCategoryId ?? ""}
                onChange={(event) =>
                  setReassignCategoryId(Number(event.target.value))
                }
              >
                {categories
                  .filter((category) => category.id !== deletingCategory.id)
                  .map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
              </Select>
            </Field>

            <div className="flex justify-end gap-2">
              <Button
                variant="secondary"
                onClick={() => setDeletingCategory(null)}
              >
                Cancelar
              </Button>
              <Button
                variant="danger"
                disabled={!reassignCategoryId}
                onClick={() =>
                  performDeleteCategory(
                    deletingCategory.id,
                    reassignCategoryId ?? undefined,
                  )
                }
              >
                Mover regras e excluir
              </Button>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        open={Boolean(auditResult)}
        onClose={closeAuditModal}
        title="Análise das regras pela IA"
        description="Conflitos e pontos de melhoria encontrados nas regras cadastradas."
        size="xl"
      >
        {auditResult && (
          <div className="space-y-6">
            <div className="rounded-xl border border-blue-200 bg-blue-50 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-blue-900">
                  Resumo
                </h3>
                <Badge tone="blue">
                  {auditResult.analyzedRules} regra(s) analisada(s)
                </Badge>
              </div>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-blue-900">
                {auditResult.summary}
              </p>
            </div>

            <AuditProgress
              total={auditTotalIssues}
              corrected={auditCorrectedIssues}
              rejected={auditRejectedIssues}
            />

            <AuditSection
              sectionKey="conflicts"
              title="Conflitos encontrados"
              issues={auditResult.conflicts}
              tone="red"
              emptyMessage="Nenhum conflito encontrado."
              auditSummary={auditResult.summary}
              categories={categories}
              statuses={auditIssueStatuses}
              onIssueStatusChange={updateAuditIssueStatus}
              onRulesUpdated={refreshData}
            />

            <AuditSection
              sectionKey="ambiguities"
              title="Pontos que precisam de mais clareza"
              issues={auditResult.ambiguities}
              tone="amber"
              emptyMessage="Nenhum ponto ambíguo encontrado."
              auditSummary={auditResult.summary}
              categories={categories}
              statuses={auditIssueStatuses}
              onIssueStatusChange={updateAuditIssueStatus}
              onRulesUpdated={refreshData}
            />

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-gray-200 pt-4">
              <Button
                variant="secondary"
                onClick={handleAnalyzeRules}
                disabled={isAnalyzingRules}
              >
                <FiRefreshCw
                  className={cx(
                    "h-4 w-4",
                    isAnalyzingRules && "animate-spin",
                  )}
                />
                {isAnalyzingRules ? "Reanalisando..." : "Reanalisar regras"}
              </Button>

              <Button
                variant="secondary"
                onClick={closeAuditModal}
              >
                Fechar
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </Page>
  );
}
