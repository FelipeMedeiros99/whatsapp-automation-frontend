"use client";

import { useEffect, useMemo, useState } from "react";
import { api, type IDevContact } from "@/config";

function formatTimestamp(value: string) {
  const date = new Date(Number(value) * 1000);
  if (Number.isNaN(date.getTime())) return "—";

  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(date);
}

export default function DevContactsPage() {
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
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "Falha ao salvar os contatos.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <main className="min-h-screen bg-gray-50 p-6 md:p-8">
      <div className="mx-auto max-w-3xl">
        <header className="mb-6">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold text-gray-900">
              Modo desenvolvimento
            </h1>
            <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-700">
              DEV
            </span>
          </div>
          <p className="mt-1 text-sm text-gray-600">
            Esta tela só existe quando o ambiente está com{" "}
            <code>NEXT_PUBLIC_DEV_MODE=true</code>.
          </p>
        </header>

        <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <h2 className="text-lg font-semibold text-gray-900">
            Contatos que o bot pode atender
          </h2>
          <p className="mt-1 text-sm text-gray-600">
            Somente os contatos marcados recebem respostas automáticas. Os
            demais continuam sendo registrados no histórico, mas o bot não
            responde, não digita e não dispara gatilhos.
          </p>

          {allowed.size === 0 && !isLoading && (
            <p className="mt-3 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
              Nenhum contato selecionado: no modo dev, o bot não responderá a
              ninguém.
            </p>
          )}

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={selectAll}
              disabled={isLoading}
              className="rounded-md border border-gray-300 px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-60"
            >
              Selecionar todos
            </button>
            <button
              type="button"
              onClick={clearAll}
              disabled={isLoading}
              className="rounded-md border border-gray-300 px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-60"
            >
              Limpar seleção
            </button>
            <span className="text-xs text-gray-500">
              {allowed.size} selecionado(s)
            </span>
          </div>

          <div className="mt-4 flex flex-col gap-2 sm:flex-row">
            <input
              value={newNumber}
              onChange={(event) => setNewNumber(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  addManualNumber();
                }
              }}
              placeholder="Adicionar por ID: 5511999999999@c.us ou 123...@lid"
              className="flex-1 rounded-md border border-gray-300 px-3 py-2 text-sm"
            />
            <button
              type="button"
              onClick={addManualNumber}
              disabled={!newNumber.trim()}
              className="rounded-md bg-gray-900 px-4 py-2 text-sm font-semibold text-white hover:bg-gray-700 disabled:opacity-50"
            >
              Adicionar
            </button>
          </div>

          {error && (
            <div className="mt-4 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              {error}
            </div>
          )}

          <div className="mt-5 max-h-[50vh] divide-y divide-gray-100 overflow-y-auto rounded-lg border border-gray-200">
            {isLoading ? (
              <p className="p-4 text-sm text-gray-500">
                Carregando contatos...
              </p>
            ) : allContacts.length === 0 ? (
              <p className="p-4 text-sm text-gray-500">
                Nenhum contato conhecido. Envie uma mensagem para o WhatsApp ou
                adicione um ID manualmente.
              </p>
            ) : (
              allContacts.map((contact) => (
                <label
                  key={contact.number}
                  className="flex cursor-pointer items-center justify-between gap-3 bg-white p-3 hover:bg-gray-50"
                >
                  <span className="flex items-center gap-3">
                    <input
                      type="checkbox"
                      checked={allowed.has(contact.number)}
                      onChange={() => toggleContact(contact.number)}
                      className="h-4 w-4 accent-blue-600"
                    />
                    <span>
                      <span className="block text-sm font-medium text-gray-900">
                        {contact.name || "Sem nome"}
                      </span>
                      <span className="block break-all font-mono text-xs text-gray-500">
                        {contact.number}
                      </span>
                    </span>
                  </span>

                  <span className="shrink-0 text-right text-xs text-gray-400">
                    {contact.timestamp
                      ? formatTimestamp(contact.timestamp)
                      : "adicionado manualmente"}
                    {contact.isBotStoped && (
                      <span className="ml-2 rounded bg-gray-100 px-1.5 py-0.5 text-gray-600">
                        bot pausado
                      </span>
                    )}
                  </span>
                </label>
              ))
            )}
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-gray-500">
              {savedAt
                ? `Salvo em ${savedAt.toLocaleTimeString("pt-BR")}`
                : "As alterações só valem depois de salvar."}
            </p>
            <button
              type="button"
              onClick={save}
              disabled={isSaving || isLoading}
              className="rounded-md bg-blue-600 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
            >
              {isSaving ? "Salvando..." : "Salvar contatos"}
            </button>
          </div>
        </section>
      </div>
    </main>
  );
}
