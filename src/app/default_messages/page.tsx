"use client";

import { useCallback, useEffect, useState } from "react";
import {
  api,
  type IMessageTrigger,
  type TriggerDirection,
  type TriggerMatchMode,
} from "@/config";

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
          return;
        }
        setTriggers((current) =>
          current.map((trigger) =>
            trigger.id === editingId ? updated : trigger,
          ),
        );
      } else {
        const created = await api.createTrigger(payload);
        if (!created) {
          setError("Falha ao criar o gatilho.");
          return;
        }
        setTriggers((current) => [...current, created]);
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
        item.id === trigger.id
          ? { ...item, enabled: nextEnabled }
          : item,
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
        window.alert("Falha ao alterar o status do gatilho.");
        return;
      }

      setTriggers((current) =>
        current.map((item) => (item.id === trigger.id ? updated : item)),
      );
    } catch {
      setTriggers(previous);
      window.alert("Falha ao alterar o status do gatilho.");
    } finally {
      setTogglingId(null);
    }
  }

  async function handleDelete(trigger: IMessageTrigger) {
    if (
      !window.confirm(
        `Excluir o gatilho "${trigger.name ?? trigger.phrase}"? A cadência deixará de ser enviada.`,
      )
    ) {
      return;
    }

    const previous = triggers;
    setTriggers((current) =>
      current.filter((item) => item.id !== trigger.id),
    );

    const success = await api.deleteTrigger(trigger.id);
    if (!success) {
      setTriggers(previous);
      window.alert("Falha ao excluir o gatilho.");
    }
  }

  return (
    <main className="min-h-screen bg-gray-50 p-6 md:p-8">
      <div className="mx-auto max-w-6xl">
        <header className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">
              Gatilhos de mensagens
            </h1>
            <p className="mt-1 text-sm text-gray-600">
              Defina uma frase chave e a cadência de mensagens enviada quando
              ela for detectada.
            </p>
          </div>
          <button
            type="button"
            onClick={openCreate}
            className="self-start rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
          >
            + Novo gatilho
          </button>
        </header>

        {error && !isModalOpen && (
          <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {isLoading ? (
          <p className="text-sm text-gray-500">Carregando gatilhos...</p>
        ) : triggers.length === 0 ? (
          <p className="rounded-lg border border-dashed border-gray-300 p-8 text-center text-sm text-gray-500">
            Nenhum gatilho cadastrado.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {triggers.map((trigger) => (
              <article
                key={trigger.id}
                className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-lg font-semibold text-gray-900">
                      {trigger.name || trigger.phrase}
                    </p>
                    <p className="mt-1 rounded bg-gray-100 px-2 py-1 font-mono text-xs text-gray-700">
                      “{trigger.phrase}”
                    </p>
                  </div>
                  <label className="flex shrink-0 cursor-pointer items-center gap-2 text-xs font-medium text-gray-600">
                    <input
                      type="checkbox"
                      checked={trigger.enabled}
                      onChange={() => handleToggle(trigger)}
                      disabled={togglingId !== null}
                      className="h-4 w-4 accent-green-600"
                    />
                    {togglingId === trigger.id
                      ? "Alterando..."
                      : trigger.enabled
                        ? "Ativo"
                        : "Inativo"}
                  </label>
                </div>

                <p className="mt-3 text-xs text-gray-500">
                  {DIRECTION_LABELS[trigger.direction]} ·{" "}
                  {MATCH_LABELS[trigger.matchMode]} ·{" "}
                  {trigger.messages.length} mensagem(ns)
                </p>

                <div className="mt-4 flex flex-wrap gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => openEdit(trigger)}
                    className="rounded border border-gray-300 px-2 py-1 font-medium text-gray-700 hover:bg-gray-50"
                  >
                    Editar
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(trigger)}
                    className="rounded border border-red-200 px-2 py-1 font-medium text-red-600 hover:bg-red-50"
                  >
                    Excluir
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="max-h-[95vh] w-full max-w-4xl overflow-y-auto rounded-xl bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-xl font-bold text-gray-900">
                {editingId ? "Editar gatilho" : "Novo gatilho"}
              </h2>
              <button
                type="button"
                onClick={closeModal}
                className="rounded-full bg-gray-100 px-3 py-1 text-gray-600 hover:bg-gray-200"
              >
                Fechar
              </button>
            </div>

            {error && (
              <div className="mb-4 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <label className="flex flex-col gap-1 text-sm font-medium text-gray-700">
                Nome do gatilho (opcional)
                <input
                  value={form.name}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      name: event.target.value,
                    }))
                  }
                  placeholder="Ex: Confirmação de reserva"
                  className="rounded-md border border-gray-300 px-3 py-2 text-sm"
                />
              </label>

              <label className="flex flex-col gap-1 text-sm font-medium text-gray-700">
                Frase chave *
                <input
                  value={form.phrase}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      phrase: event.target.value,
                    }))
                  }
                  placeholder="Ex: Reserva realizada com sucesso!"
                  className="rounded-md border border-gray-300 px-3 py-2 text-sm"
                />
                <span className="text-xs font-normal text-gray-500">
                  A comparação ignora maiúsculas/minúsculas e acentos.
                </span>
              </label>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="flex flex-col gap-1 text-sm font-medium text-gray-700">
                  Quando a frase for enviada por
                  <select
                    value={form.direction}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        direction: event.target.value as TriggerDirection,
                      }))
                    }
                    className="rounded-md border border-gray-300 px-3 py-2 text-sm"
                  >
                    <option value="inbound">Cliente</option>
                    <option value="outbound">Hotel/IA</option>
                    <option value="both">Ambos</option>
                  </select>
                </label>

                <label className="flex flex-col gap-1 text-sm font-medium text-gray-700">
                  Comparação
                  <select
                    value={form.matchMode}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        matchMode: event.target.value as TriggerMatchMode,
                      }))
                    }
                    className="rounded-md border border-gray-300 px-3 py-2 text-sm"
                  >
                    <option value="contains">Contém a frase</option>
                    <option value="exact">Igual à frase</option>
                  </select>
                </label>
              </div>

              <label className="flex items-center gap-2 text-sm font-medium text-gray-700">
                <input
                  type="checkbox"
                  checked={form.enabled}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      enabled: event.target.checked,
                    }))
                  }
                />
                Gatilho ativo
              </label>

              <div className="rounded-lg border border-gray-200 p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-base font-bold text-gray-800">
                      Cadência de mensagens
                    </h3>
                    <p className="text-xs text-gray-500">
                      O atraso é o tempo de espera antes de enviar cada
                      mensagem.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={addMessage}
                    className="rounded-md bg-gray-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-gray-700"
                  >
                    + Adicionar mensagem
                  </button>
                </div>

                <div className="mt-4 space-y-3">
                  {form.messages.map((message, index) => (
                    <div
                      key={index}
                      className="rounded-md border border-gray-200 bg-gray-50 p-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-gray-600">
                          Mensagem {index + 1}
                        </span>
                        <div className="flex gap-1 text-xs">
                          <button
                            type="button"
                            onClick={() => moveMessage(index, -1)}
                            disabled={index === 0}
                            className="rounded border border-gray-300 bg-white px-2 py-1 disabled:opacity-40"
                          >
                            ↑
                          </button>
                          <button
                            type="button"
                            onClick={() => moveMessage(index, 1)}
                            disabled={index === form.messages.length - 1}
                            className="rounded border border-gray-300 bg-white px-2 py-1 disabled:opacity-40"
                          >
                            ↓
                          </button>
                          <button
                            type="button"
                            onClick={() => removeMessage(index)}
                            className="rounded border border-red-200 bg-white px-2 py-1 text-red-600"
                          >
                            remover
                          </button>
                        </div>
                      </div>

                      <textarea
                        rows={2}
                        value={message.text}
                        onChange={(event) =>
                          updateMessage(index, { text: event.target.value })
                        }
                        placeholder="Texto que será enviado..."
                        className="mt-2 w-full rounded-md border border-gray-300 px-3 py-2 text-sm leading-relaxed"
                      />

                      <label className="mt-2 flex items-center gap-2 text-xs font-medium text-gray-600">
                        Aguardar
                        <input
                          type="number"
                          min={0}
                          value={message.delaySeconds}
                          onChange={(event) =>
                            updateMessage(index, {
                              delaySeconds: Number(event.target.value) || 0,
                            })
                          }
                          className="w-20 rounded-md border border-gray-300 px-2 py-1 text-sm"
                        />
                        segundo(s) antes de enviar
                      </label>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={closeModal}
                  className="rounded-md border border-gray-300 px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="rounded-md bg-blue-600 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                >
                  {isSaving ? "Salvando..." : "Salvar gatilho"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}
