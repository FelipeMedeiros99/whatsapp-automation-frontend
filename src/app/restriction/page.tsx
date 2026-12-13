"use client";

import { useEffect, useState } from "react";
import { api } from "@/config";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  Modal,
  Page,
  Textarea,
} from "@/components/ui";
import { MarkdownEditor } from "@/components/MarkdownEditor";
import { useToast } from "@/components/ToastProvider";

interface Restriction {
  id: number;
  title: string;
  restriction: string | null;
  restrictionNumber: number | null;
}

const friendlyNames: Record<string, string> = {
  mainPrompt: "Prompt principal da IA",
  historyLimit: "Limite de histórico (nº de mensagens)",
  transferPhrase: "Frase de transferência padrão",
  dbCleanupDays: "Dias para limpeza do banco",
  responseDelay: "Delay da resposta (segundos)",
  botEnabled: "Bot globalmente ativo (1 = sim, 0 = não)",
  devAllowedContacts: "Contatos permitidos no modo dev (JSON)",
};

export default function RestrictionPage() {
  const toast = useToast();
  const [restrictions, setRestrictions] = useState<Restriction[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isUpdating, setIsUpdating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedRestriction, setSelectedRestriction] =
    useState<Restriction | null>(null);
  const [editedValue, setEditedValue] = useState("");

  useEffect(() => {
    async function fetchRestrictions() {
      setIsLoading(true);
      setError(null);

      try {
        const data = await api.getAllRestriction();
        if (!data) throw new Error("Falha ao buscar restrições.");
        setRestrictions(data);
      } catch (loadError) {
        setError(
          loadError instanceof Error
            ? loadError.message
            : "Ocorreu um erro desconhecido.",
        );
      } finally {
        setIsLoading(false);
      }
    }

    void fetchRestrictions();
  }, []);

  function handleEditClick(item: Restriction) {
    setSelectedRestriction(item);

    if (item.restriction !== null) {
      setEditedValue(item.restriction);
    } else if (item.restrictionNumber !== null) {
      setEditedValue(String(item.restrictionNumber));
    } else {
      setEditedValue("");
    }

    setIsModalOpen(true);
    setError(null);
  }

  function handleCancelClick() {
    setIsModalOpen(false);
    setSelectedRestriction(null);
    setError(null);
  }

  async function handleConfirmClick() {
    if (!selectedRestriction) return;

    setIsUpdating(true);
    setError(null);

    const updateData: {
      restriction?: string;
      restrictionNumber?: number;
    } = {};

    if (selectedRestriction.restriction !== null) {
      updateData.restriction = editedValue;
    } else if (selectedRestriction.restrictionNumber !== null) {
      updateData.restrictionNumber =
        editedValue === "" ? undefined : Number(editedValue);
    }

    try {
      const response = await api.updateRestriction(
        selectedRestriction.id,
        updateData,
      );
      if (!response || !response.data) {
        throw new Error("Falha ao atualizar a restrição.");
      }

      setRestrictions((previous) =>
        previous.map((item) =>
          item.id === selectedRestriction.id
            ? { ...item, ...response.data }
            : item,
        ),
      );

      toast.success(
        `${friendlyNames[selectedRestriction.title] ?? selectedRestriction.title} atualizado`,
        "A nova configuração já está em uso.",
      );
      handleCancelClick();
    } catch (saveError) {
      const message =
        saveError instanceof Error
          ? saveError.message
          : "Ocorreu um erro desconhecido ao salvar.";
      setError(message);
      toast.error("Falha ao salvar a configuração", message);
    } finally {
      setIsUpdating(false);
    }
  }

  const mainPrompt = restrictions.find((item) => item.title === "mainPrompt");
  const otherRestrictions = restrictions.filter(
    (item) => item.title !== "mainPrompt",
  );

  if (isLoading) {
    return (
      <Page title="Configurações do bot">
        <div className="flex h-64 items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-blue-600 border-t-transparent" />
        </div>
      </Page>
    );
  }

  return (
    <Page
      title="Configurações do bot"
      description="Ajuste o comportamento global, limites e integrações do assistente."
    >
      {error && !isModalOpen && (
        <div
          className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
          role="alert"
        >
          {error}
        </div>
      )}

      {mainPrompt && (
        <Card className="mb-8 border-2 border-blue-500 p-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="text-lg font-semibold text-gray-900">
              {friendlyNames[mainPrompt.title] ?? mainPrompt.title}
            </h2>
            <Button
              variant="primary"
              onClick={() => handleEditClick(mainPrompt)}
              disabled={isLoading || isUpdating}
            >
              Editar prompt
            </Button>
          </div>
          <pre className="mt-4 max-h-[400px] min-h-[100px] overflow-y-auto whitespace-pre-wrap rounded-lg border border-gray-200 bg-gray-50 p-4 text-sm text-gray-800">
            {mainPrompt.restriction}
          </pre>
        </Card>
      )}

      <h2 className="mb-4 text-lg font-semibold text-gray-900">
        Outras configurações
      </h2>

      {otherRestrictions.length === 0 ? (
        <EmptyState title="Nenhuma configuração encontrada" />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {otherRestrictions.map((item) => (
            <Card key={item.id} className="flex flex-col justify-between p-5">
              <div>
                <h3 className="text-base font-semibold text-gray-900">
                  {friendlyNames[item.title] ?? item.title}
                </h3>

                <div className="mt-3 text-sm text-gray-700">
                  {item.restriction !== null ? (
                    <p className="max-h-24 overflow-y-auto whitespace-pre-wrap rounded-md bg-gray-50 p-3">
                      {item.restriction}
                    </p>
                  ) : item.title === "botEnabled" ? (
                    <Badge tone={item.restrictionNumber === 1 ? "green" : "red"}>
                      {item.restrictionNumber === 1 ? "Ativo" : "Pausado"}
                    </Badge>
                  ) : (
                    <span className="font-mono text-base">
                      {item.restrictionNumber}
                    </span>
                  )}
                </div>
              </div>

              <Button
                variant="secondary"
                className="mt-4 w-full"
                onClick={() => handleEditClick(item)}
                disabled={isLoading || isUpdating}
              >
                Editar
              </Button>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={isModalOpen && Boolean(selectedRestriction)}
        onClose={handleCancelClick}
        title={
          selectedRestriction
            ? `Editar: ${
                friendlyNames[selectedRestriction.title] ??
                selectedRestriction.title
              }`
            : "Editar configuração"
        }
        size="lg"
      >
        {error && (
          <div
            className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
            role="alert"
          >
            {error}
          </div>
        )}

        {selectedRestriction?.restriction !== null && (
          <Field
            label="Valor"
            hint="Texto usado diretamente pelo bot. Aceita Markdown nos prompts."
            htmlFor="restriction-value"
          >
            {selectedRestriction?.title === "mainPrompt" ? (
              <MarkdownEditor
                id="restriction-value"
                rows={12}
                value={editedValue}
                onChange={setEditedValue}
                disabled={isUpdating}
              />
            ) : (
              <Textarea
                id="restriction-value"
                rows={10}
                value={editedValue}
                onChange={(event) => setEditedValue(event.target.value)}
                disabled={isUpdating}
              />
            )}
          </Field>
        )}

        {selectedRestriction?.restriction === null &&
          selectedRestriction?.restrictionNumber !== null && (
            <Field
              label="Valor numérico"
              hint={
                selectedRestriction.title === "responseDelay"
                  ? "Aceita casas decimais."
                  : undefined
              }
              htmlFor="restriction-number"
            >
              <Input
                id="restriction-number"
                type="number"
                step={
                  selectedRestriction.title === "responseDelay" ? "0.1" : "1"
                }
                value={editedValue}
                onChange={(event) => setEditedValue(event.target.value)}
                disabled={isUpdating}
                className="max-w-xs"
              />
            </Field>
          )}

        <div className="mt-6 flex justify-end gap-3 border-t border-gray-200 pt-5">
          <Button
            variant="secondary"
            onClick={handleCancelClick}
            disabled={isUpdating}
          >
            Cancelar
          </Button>
          <Button
            variant="primary"
            onClick={handleConfirmClick}
            disabled={isUpdating}
          >
            {isUpdating ? "Salvando..." : "Salvar alterações"}
          </Button>
        </div>
      </Modal>
    </Page>
  );
}
