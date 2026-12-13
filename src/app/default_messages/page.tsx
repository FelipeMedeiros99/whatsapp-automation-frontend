"use client";

import { useCallback, useEffect, useState } from "react";
import {
  api,
  type IMessageTrigger,
  type TriggerDirection,
  type TriggerMatchMode,
} from "@/config";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  Modal,
  Page,
  Select,
  Switch,
  Textarea,
} from "@/components/ui";
import { useToast } from "@/components/ToastProvider";
import { useConfirm } from "@/components/ConfirmProvider";

interface TriggerForm {
  name: string;
  phrase: string;
  matchMode: TriggerMatchMode;
  direction: TriggerDirection;
  enabled: boolean;
  messages: { text: string; delaySeconds: number }[];
}

const EMPTY_FORM: TriggerForm = {
  name: "",
  phrase: "",
  matchMode: "contains",
  direction: "both",
  enabled: true,
  messages: [{ text: "", delaySeconds: 2 }],
};

const DIRECTION_LABELS: Record<TriggerDirection, string> = {
  inbound: "Cliente envia",
  outbound: "Hotel/IA envia",
  both: "Ambos",
};

const MATCH_LABELS: Record<TriggerMatchMode, string> = {
  contains: "Contém a frase",
  exact: "Igual à frase",
};

export default function TriggersPage() {
  const toast = useToast();
  const confirm = useConfirm();
  const [triggers, setTriggers] = useState<IMessageTrigger[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<TriggerForm>(EMPTY_FORM);
  const [isSaving, setIsSaving] = useState(false);
  const [togglingId, setTogglingId] = useState<number | null>(null);

  const loadTriggers = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      setTriggers(await api.getTriggers());
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Falha ao carregar gatilhos.",
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTriggers();
  }, [loadTriggers]);

  function openCreate() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setError(null);
    setIsModalOpen(true);
  }

  function openEdit(trigger: IMessageTrigger) {
    setEditingId(trigger.id);
    setForm({
      name: trigger.name ?? "",
      phrase: trigger.phrase,
      matchMode: trigger.matchMode,
      direction: trigger.direction,
      enabled: trigger.enabled,
      messages:
        trigger.messages.length > 0
          ? trigger.messages.map((message) => ({
              text: message.text,
              delaySeconds: message.delaySeconds,
            }))
          : [{ text: "", delaySeconds: 2 }],
    });
    setError(null);
    setIsModalOpen(true);
  }

  function closeModal() {
    setIsModalOpen(false);
    setEditingId(null);
    setForm(EMPTY_FORM);
    setError(null);
  }

  function updateMessage(
    index: number,
    data: Partial<{ text: string; delaySeconds: number }>,
  ) {
    setForm((current) => ({
      ...current,
      messages: current.messages.map((message, messageIndex) =>
        messageIndex === index ? { ...message, ...data } : message,
      ),
    }));
  }

  function addMessage() {
    setForm((current) => ({
      ...current,
      messages: [...current.messages, { text: "", delaySeconds: 2 }],
    }));
  }

  function removeMessage(index: number) {
    setForm((current) => ({
      ...current,
      messages: current.messages.filter(
        (_message, messageIndex) => messageIndex !== index,
      ),
    }));
  }

  function moveMessage(index: number, direction: -1 | 1) {
    setForm((current) => {
      const target = index + direction;
      if (target < 0 || target >= current.messages.length) return current;

      const messages = [...current.messages];
      [messages[index], messages[target]] = [messages[target], messages[index]];
      return { ...current, messages };
    });
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);

    const phrase = form.phrase.trim();
    const messages = form.messages
      .map((message) => ({
        text: message.text.trim(),
        delaySeconds: Math.max(0, Number(message.delaySeconds) || 0),
      }))
      .filter((message) => message.text);

    if (!phrase) {
      setError("Informe a frase chave do gatilho.");
      return;
    }

    if (messages.length === 0) {
      setError("Adicione pelo menos uma mensagem à cadência.");
      return;
    }

    setIsSaving(true);

    const payload = {
      name: form.name.trim() || null,
      phrase,
      matchMode: form.matchMode,
      direction: form.direction,
      enabled: form.enabled,
      messages,
    };

    try {
      if (editingId) {
        const updated = await api.updateTrigger(editingId, payload);
        if (!updated) {
          setError("Falha ao atualizar o gatilho.");
          toast.error(
            "Falha ao atualizar o gatilho",
            "Verifique os dados e tente novamente.",
          );
          return;
        }
        setTriggers((current) =>
          current.map((trigger) =>
            trigger.id === editingId ? updated : trigger,
          ),
        );
        toast.success(
          "Gatilho atualizado",
          "As alterações já estão valendo.",
        );
      } else {
        const created = await api.createTrigger(payload);
        if (!created) {
          setError("Falha ao criar o gatilho.");
          toast.error(
            "Falha ao criar o gatilho",
            "Verifique os dados e tente novamente.",
          );
          return;
        }
        setTriggers((current) => [...current, created]);
        toast.success("Gatilho criado", "O novo gatilho já está disponível.");
      }

      closeModal();
    } finally {
      setIsSaving(false);
    }
  }

  async function handleToggle(trigger: IMessageTrigger) {
    if (togglingId !== null) return;

    const nextEnabled = !trigger.enabled;
    const previous = triggers;

    setTogglingId(trigger.id);
    setTriggers((current) =>
      current.map((item) =>
        item.id === trigger.id ? { ...item, enabled: nextEnabled } : item,
      ),
    );

    try {
      const updated = await api.updateTrigger(trigger.id, {
        name: trigger.name,
        phrase: trigger.phrase,
        matchMode: trigger.matchMode,
        direction: trigger.direction,
        enabled: nextEnabled,
        messages: trigger.messages.map((message) => ({
          text: message.text,
          delaySeconds: message.delaySeconds,
        })),
      });

      if (!updated) {
        setTriggers(previous);
        toast.error(
          "Falha ao alterar o status do gatilho",
          "A alteração foi revertida. Tente novamente.",
        );
        return;
      }

      setTriggers((current) =>
        current.map((item) => (item.id === trigger.id ? updated : item)),
      );
      toast.success(
        nextEnabled ? "Gatilho ativado" : "Gatilho desativado",
        nextEnabled
          ? "A cadência voltará a ser enviada."
          : "A cadência não será mais enviada.",
      );
    } catch {
      setTriggers(previous);
      toast.error(
        "Falha ao alterar o status do gatilho",
        "A alteração foi revertida. Tente novamente.",
      );
    } finally {
      setTogglingId(null);
    }
  }

  async function handleDelete(trigger: IMessageTrigger) {
    const confirmed = await confirm({
      title: "Excluir gatilho?",
      description: `O gatilho "${trigger.name ?? trigger.phrase}" será removido e a cadência deixará de ser enviada.`,
      confirmLabel: "Excluir gatilho",
      cancelLabel: "Cancelar",
      tone: "danger",
    });
    if (!confirmed) {
      return;
    }

    const previous = triggers;
    setTriggers((current) =>
      current.filter((item) => item.id !== trigger.id),
    );

    const success = await api.deleteTrigger(trigger.id);
    if (!success) {
      setTriggers(previous);
      toast.error(
        "Falha ao excluir o gatilho",
        "O gatilho foi restaurado. Tente novamente.",
      );
      return;
    }

    toast.success(
      "Gatilho excluído",
      "A cadência deixará de ser enviada.",
    );
  }

  return (
    <Page
      title="Gatilhos de mensagens"
      description="Defina uma frase chave e a cadência de mensagens enviada quando ela for detectada."
      actions={
        <Button onClick={openCreate}>
          + Novo gatilho
        </Button>
      }
    >
      {error && !isModalOpen && (
        <div
          className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
          role="alert"
        >
          {error}
        </div>
      )}

      {isLoading ? (
        <div className="flex h-64 items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-blue-600 border-t-transparent" />
        </div>
      ) : triggers.length === 0 ? (
        <EmptyState
          title="Nenhum gatilho cadastrado"
          description="Crie um gatilho para enviar uma cadência de mensagens automaticamente."
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {triggers.map((trigger) => (
            <Card key={trigger.id} className="flex flex-col p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-lg font-semibold text-gray-900">
                    {trigger.name || trigger.phrase}
                  </p>
                  <p className="mt-1 inline-block rounded bg-gray-100 px-2 py-1 font-mono text-xs text-gray-700">
                    “{trigger.phrase}”
                  </p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1.5">
                  <Switch
                    checked={trigger.enabled}
                    onCheckedChange={() => handleToggle(trigger)}
                    disabled={togglingId !== null}
                    label={
                      trigger.enabled
                        ? "Desativar gatilho"
                        : "Ativar gatilho"
                    }
                  />
                  <span className="text-xs font-medium text-gray-600">
                    {togglingId === trigger.id
                      ? "Alterando..."
                      : trigger.enabled
                        ? "Ativo"
                        : "Inativo"}
                  </span>
                </div>
              </div>

              <p className="mt-3 text-xs text-gray-500">
                {DIRECTION_LABELS[trigger.direction]} ·{" "}
                {MATCH_LABELS[trigger.matchMode]} ·{" "}
                {trigger.messages.length} mensagem(ns)
              </p>

              <div className="mt-4 flex flex-wrap gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => openEdit(trigger)}
                >
                  Editar
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() => handleDelete(trigger)}
                >
                  Excluir
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={isModalOpen}
        onClose={closeModal}
        title={editingId ? "Editar gatilho" : "Novo gatilho"}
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

        <form onSubmit={handleSubmit} className="space-y-5">
          <Field label="Nome do gatilho (opcional)" htmlFor="trigger-name">
            <Input
              id="trigger-name"
              value={form.name}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  name: event.target.value,
                }))
              }
              placeholder="Ex: Confirmação de reserva"
            />
          </Field>

          <Field
            label="Frase chave"
            required
            htmlFor="trigger-phrase"
            hint="A comparação ignora maiúsculas/minúsculas e acentos."
          >
            <Input
              id="trigger-phrase"
              value={form.phrase}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  phrase: event.target.value,
                }))
              }
              placeholder="Ex: Reserva realizada com sucesso!"
            />
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Quando a frase for enviada por"
              htmlFor="trigger-direction"
            >
              <Select
                id="trigger-direction"
                value={form.direction}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    direction: event.target.value as TriggerDirection,
                  }))
                }
              >
                <option value="inbound">Cliente</option>
                <option value="outbound">Hotel/IA</option>
                <option value="both">Ambos</option>
              </Select>
            </Field>

            <Field label="Comparação" htmlFor="trigger-match">
              <Select
                id="trigger-match"
                value={form.matchMode}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    matchMode: event.target.value as TriggerMatchMode,
                  }))
                }
              >
                <option value="contains">Contém a frase</option>
                <option value="exact">Igual à frase</option>
              </Select>
            </Field>
          </div>

          <div className="flex items-center gap-3 rounded-lg border border-gray-200 bg-gray-50 px-4 py-3">
            <Switch
              checked={form.enabled}
              onCheckedChange={(checked) =>
                setForm((current) => ({ ...current, enabled: checked }))
              }
              label={form.enabled ? "Desativar gatilho" : "Ativar gatilho"}
            />
            <span className="text-sm font-medium text-gray-700">
              {form.enabled ? "Gatilho ativo" : "Gatilho inativo"}
            </span>
          </div>

          <div className="rounded-xl border border-gray-200 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-semibold text-gray-900">
                  Cadência de mensagens
                </h3>
                <p className="text-xs text-gray-500">
                  O atraso é o tempo de espera antes de enviar cada mensagem.
                </p>
              </div>
              <Button variant="secondary" size="sm" onClick={addMessage}>
                + Adicionar mensagem
              </Button>
            </div>

            <div className="mt-4 space-y-3">
              {form.messages.map((message, index) => (
                <div
                  key={index}
                  className="rounded-lg border border-gray-200 bg-gray-50 p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <Badge>Mensagem {index + 1}</Badge>
                    <div className="flex gap-1">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => moveMessage(index, -1)}
                        disabled={index === 0}
                        aria-label="Mover mensagem para cima"
                      >
                        ↑
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => moveMessage(index, 1)}
                        disabled={index === form.messages.length - 1}
                        aria-label="Mover mensagem para baixo"
                      >
                        ↓
                      </Button>
                      <Button
                        variant="danger"
                        size="sm"
                        onClick={() => removeMessage(index)}
                      >
                        Remover
                      </Button>
                    </div>
                  </div>

                  <Textarea
                    rows={2}
                    value={message.text}
                    onChange={(event) =>
                      updateMessage(index, { text: event.target.value })
                    }
                    placeholder="Texto que será enviado..."
                    className="mt-2"
                  />

                  <label className="mt-2 flex items-center gap-2 text-xs font-medium text-gray-600">
                    Aguardar
                    <Input
                      type="number"
                      min={0}
                      value={message.delaySeconds}
                      onChange={(event) =>
                        updateMessage(index, {
                          delaySeconds: Number(event.target.value) || 0,
                        })
                      }
                      className="w-20 px-2 py-1"
                    />
                    segundo(s) antes de enviar
                  </label>
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-3 border-t border-gray-200 pt-4">
            <Button variant="secondary" onClick={closeModal} disabled={isSaving}>
              Cancelar
            </Button>
            <Button type="submit" disabled={isSaving}>
              {isSaving ? "Salvando..." : "Salvar gatilho"}
            </Button>
          </div>
        </form>
      </Modal>
    </Page>
  );
}
