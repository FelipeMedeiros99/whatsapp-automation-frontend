"use client";

import { useEffect, useMemo, useState } from "react";
import { api, type IDevContact } from "@/config";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Page,
  Switch,
} from "@/components/ui";
import { useToast } from "@/components/ToastProvider";

function formatTimestamp(value: string) {
  const date = new Date(Number(value) * 1000);
  if (Number.isNaN(date.getTime())) return "—";

  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(date);
}

export default function DevContactsPage() {
  const toast = useToast();
  const [contacts, setContacts] = useState<IDevContact[]>([]);
  const [allowed, setAllowed] = useState<Set<string>>(new Set());
  const [newNumber, setNewNumber] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<Date | null>(null);

  useEffect(() => {
    let active = true;

    api
      .getDevContacts()
      .then((response) => {
        if (!active) return;
        setContacts(response.contacts);
        setAllowed(new Set(response.allowedNumbers));
      })
      .catch((loadError) => {
        if (!active) return;
        setError(
          loadError instanceof Error
            ? loadError.message
            : "Falha ao carregar contatos.",
        );
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const knownNumbers = useMemo(
    () => new Set(contacts.map((contact) => contact.number)),
    [contacts],
  );

  const extraAllowed = useMemo(
    () =>
      [...allowed]
        .filter((number) => !knownNumbers.has(number))
        .map((number) => ({
          number,
          name: null,
          timestamp: "",
          isBotStoped: false,
        })),
    [allowed, knownNumbers],
  );

  const allContacts = useMemo(
    () => [...contacts, ...extraAllowed],
    [contacts, extraAllowed],
  );

  function toggleContact(number: string) {
    setAllowed((current) => {
      const next = new Set(current);
      if (next.has(number)) next.delete(number);
      else next.add(number);
      return next;
    });
    setSavedAt(null);
  }

  function addManualNumber() {
    const number = newNumber.trim();
    if (!number) return;

    setAllowed((current) => new Set(current).add(number));
    setNewNumber("");
    setSavedAt(null);
  }

  function selectAll() {
    setAllowed(new Set(allContacts.map((contact) => contact.number)));
    setSavedAt(null);
  }

  function clearAll() {
    setAllowed(new Set());
    setSavedAt(null);
  }

  async function save() {
    setIsSaving(true);
    setError(null);

    try {
      const response = await api.saveDevContacts([...allowed]);
      setContacts(response.contacts);
      setAllowed(new Set(response.allowedNumbers));
      setSavedAt(new Date());
      toast.success(
        "Contatos permitidos salvos",
        `${response.allowedNumbers.length} contato(s) autorizado(s) no modo dev.`,
      );
    } catch (saveError) {
      const message =
        saveError instanceof Error
          ? saveError.message
          : "Falha ao salvar os contatos.";
      setError(message);
      toast.error("Falha ao salvar os contatos", message);
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <Page
      title="Modo desenvolvimento"
      description="Contatos que o bot pode atender enquanto o ambiente estiver em dev."
      maxWidth="max-w-3xl"
      actions={<Badge tone="amber">DEV</Badge>}
    >
      <Card className="p-5">
        <h2 className="text-lg font-semibold text-gray-900">
          Contatos que o bot pode atender
        </h2>
        <p className="mt-1 text-sm text-gray-600">
          Somente os contatos ativados recebem respostas automáticas. Os demais
          continuam sendo registrados no histórico, mas o bot não responde, não
          digita e não dispara gatilhos.
        </p>

        {allowed.size === 0 && !isLoading && (
          <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
            Nenhum contato selecionado: no modo dev, o bot não responderá a
            ninguém.
          </p>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={selectAll}
            disabled={isLoading}
          >
            Selecionar todos
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={clearAll}
            disabled={isLoading}
          >
            Limpar seleção
          </Button>
          <span className="text-xs text-gray-500">
            {allowed.size} selecionado(s)
          </span>
        </div>

        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <Input
            value={newNumber}
            onChange={(event) => setNewNumber(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                addManualNumber();
              }
            }}
            placeholder="Adicionar por ID: 5511999999999@c.us ou 123...@lid"
            className="flex-1"
          />
          <Button onClick={addManualNumber} disabled={!newNumber.trim()}>
            Adicionar
          </Button>
        </div>

        {error && (
          <div
            className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
            role="alert"
          >
            {error}
          </div>
        )}

        <div className="mt-5 max-h-[50vh] divide-y divide-gray-100 overflow-y-auto rounded-lg border border-gray-200">
          {isLoading ? (
            <p className="p-4 text-sm text-gray-500">Carregando contatos...</p>
          ) : allContacts.length === 0 ? (
            <div className="p-4">
              <EmptyState
                title="Nenhum contato conhecido"
                description="Envie uma mensagem para o WhatsApp ou adicione um ID manualmente."
              />
            </div>
          ) : (
            allContacts.map((contact) => (
              <div
                key={contact.number}
                className="flex items-center justify-between gap-3 bg-white p-3 transition-colors hover:bg-gray-50"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <Switch
                    checked={allowed.has(contact.number)}
                    onCheckedChange={() => toggleContact(contact.number)}
                    label={
                      allowed.has(contact.number)
                        ? "Remover contato da lista"
                        : "Adicionar contato à lista"
                    }
                  />
                  <div className="min-w-0">
                    <span className="block truncate text-sm font-medium text-gray-900">
                      {contact.name || "Sem nome"}
                    </span>
                    <span className="block break-all font-mono text-xs text-gray-500">
                      {contact.number}
                    </span>
                  </div>
                </div>

                <div className="flex shrink-0 flex-col items-end gap-1 text-right text-xs text-gray-400">
                  <span>
                    {contact.timestamp
                      ? formatTimestamp(contact.timestamp)
                      : "adicionado manualmente"}
                  </span>
                  {contact.isBotStoped && <Badge>bot pausado</Badge>}
                </div>
              </div>
            ))
          )}
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-gray-200 pt-4">
          <p className="text-xs text-gray-500">
            {savedAt
              ? `Salvo em ${savedAt.toLocaleTimeString("pt-BR")}`
              : "As alterações só valem depois de salvar."}
          </p>
          <Button onClick={save} disabled={isSaving || isLoading}>
            {isSaving ? "Salvando..." : "Salvar contatos"}
          </Button>
        </div>
      </Card>
    </Page>
  );
}
