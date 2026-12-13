"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FiArrowDown, FiArrowUp, FiTrash2 } from "react-icons/fi";
import { api, type IContact } from "@/config";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  Page,
  Switch,
} from "@/components/ui";
import { useToast } from "@/components/ToastProvider";
import { useConfirm } from "@/components/ConfirmProvider";

type SortKey = "date" | "name" | "number";
type SortDirection = "asc" | "desc";

const collator = new Intl.Collator("pt-BR", {
  sensitivity: "base",
  numeric: true,
});

function formatTimestamp(unixString: string) {
  const date = new Date(Number(unixString) * 1000);

  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(date);
}

function normalizeText(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("pt-BR");
}

export default function ContactsPage() {
  const toast = useToast();
  const confirm = useConfirm();
  const [contacts, setContacts] = useState<IContact[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("date");
  const [sortDirection, setSortDirection] = useState<SortDirection>("desc");
  const [isBulkUpdating, setIsBulkUpdating] = useState(false);
  const isBulkUpdatingRef = useRef(false);

  const fetchContacts = useCallback(async (isInitialLoad = false) => {
    if (isInitialLoad) setIsLoading(true);

    const data = await api.getContacts();
    setContacts(data);

    if (isInitialLoad) setIsLoading(false);
  }, []);

  useEffect(() => {
    void fetchContacts(true);

    const pollingInterval = setInterval(() => {
      if (!isBulkUpdatingRef.current) {
        void fetchContacts(false);
      }
    }, 5000);

    return () => clearInterval(pollingInterval);
  }, [fetchContacts]);

  const filteredContacts = useMemo(() => {
    const term = normalizeText(searchTerm.trim());
    const digits = searchTerm.replace(/\D/g, "");

    const filtered =
      term || digits
        ? contacts.filter((contact) => {
            const name = normalizeText(contact.name ?? "");
            const number = contact.number.toLowerCase();

            return (
              name.includes(term) ||
              number.includes(term) ||
              (digits.length > 0 && number.includes(digits))
            );
          })
        : contacts;

    return [...filtered].sort((a, b) => {
      let result = 0;

      if (sortKey === "date") {
        result = Number(a.timestamp) - Number(b.timestamp);
      } else if (sortKey === "name") {
        result = collator.compare(a.name ?? "", b.name ?? "");
      } else {
        result = collator.compare(a.number, b.number);
      }

      return sortDirection === "asc" ? result : -result;
    });
  }, [contacts, searchTerm, sortDirection, sortKey]);

  function handleSort(key: SortKey) {
    if (sortKey === key) {
      setSortDirection((current) => (current === "asc" ? "desc" : "asc"));
      return;
    }

    setSortKey(key);
    setSortDirection(key === "date" ? "desc" : "asc");
  }

  function renderSortIcon(key: SortKey) {
    if (sortKey !== key) {
      return <span className="text-gray-300">↕</span>;
    }

    return sortDirection === "asc" ? (
      <FiArrowUp className="h-3.5 w-3.5" />
    ) : (
      <FiArrowDown className="h-3.5 w-3.5" />
    );
  }

  async function handleToggleBotStatus(
    contactNumber: string,
    currentStatus: boolean,
  ) {
    const newStatus = !currentStatus;

    setContacts((previous) =>
      previous.map((contact) =>
        contact.number === contactNumber
          ? { ...contact, isBotStoped: newStatus }
          : contact,
      ),
    );

    const success = await api.updateContactBotStatus(
      contactNumber,
      newStatus,
    );

    if (!success) {
      toast.error(
        "Falha ao atualizar o status",
        "A alteração foi revertida. Tente novamente.",
      );
      setContacts((previous) =>
        previous.map((contact) =>
          contact.number === contactNumber
            ? { ...contact, isBotStoped: currentStatus }
            : contact,
        ),
      );
      return;
    }

    toast.success(
      newStatus ? "Bot pausado para o contato" : "Bot ativado para o contato",
      newStatus
        ? "O contato não receberá respostas automáticas."
        : "O contato voltará a receber respostas automáticas.",
    );
  }

  async function handleBulkBotStatus(isBotStoped: boolean) {
    if (contacts.length === 0 || isBulkUpdating) return;

    const confirmed = await confirm({
      title: isBotStoped
        ? "Desativar bot para todos?"
        : "Ativar bot para todos?",
      description: `Isso vai ${
        isBotStoped ? "desativar" : "ativar"
      } o bot para ${contacts.length} contato(s) cadastrado(s), inclusive os que não estão visíveis na busca.`,
      confirmLabel: isBotStoped ? "Desativar todos" : "Ativar todos",
      cancelLabel: "Cancelar",
      tone: isBotStoped ? "danger" : "primary",
    });

    if (!confirmed) return;

    const previousContacts = contacts;
    isBulkUpdatingRef.current = true;
    setIsBulkUpdating(true);
    setContacts((current) =>
      current.map((contact) => ({ ...contact, isBotStoped })),
    );

    const updated = await api.updateAllContactsBotStatus(isBotStoped);

    if (updated === null) {
      setContacts(previousContacts);
      isBulkUpdatingRef.current = false;
      setIsBulkUpdating(false);
      toast.error(
        "Falha ao atualizar todos os contatos",
        "A alteração foi revertida. Tente novamente.",
      );
      return;
    }

    toast.success(
      isBotStoped ? "Bot desativado para todos" : "Bot ativado para todos",
      `${updated} contato(s) atualizado(s).`,
    );

    isBulkUpdatingRef.current = false;
    setIsBulkUpdating(false);
  }

  async function handleDeleteContact(contactNumber: string) {
    const confirmed = await confirm({
      title: "Remover contato?",
      description:
        "O contato e seu histórico serão removidos. Essa ação não pode ser desfeita.",
      confirmLabel: "Remover contato",
      cancelLabel: "Cancelar",
      tone: "danger",
    });
    if (!confirmed) return;

    const previousContacts = [...contacts];
    setContacts((current) =>
      current.filter((contact) => contact.number !== contactNumber),
    );

    const success = await api.deleteUser(contactNumber);

    if (!success) {
      toast.error(
        "Falha ao remover o contato",
        "Os dados foram restaurados. Tente novamente.",
      );
      setContacts(previousContacts);
      return;
    }

    toast.success(
      "Contato removido",
      "O contato foi excluído da lista.",
    );
  }

  const columns: {
    key: SortKey | null;
    label: string;
    align?: string;
  }[] = [
    { key: "name", label: "Nome / Contato" },
    { key: "number", label: "ID de Roteamento (LID)" },
    { key: "date", label: "Última Interação" },
    { key: null, label: "Status do Bot" },
    { key: null, label: "Ações", align: "text-center" },
  ];

  return (
    <Page
      title="Contatos"
      description="Monitore as conversas e ative ou pause o bot por contato."
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="blue">Atualização automática a cada 5s</Badge>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => handleBulkBotStatus(false)}
            disabled={isBulkUpdating || contacts.length === 0}
          >
            Ativar todos
          </Button>
          <Button
            variant="danger"
            size="sm"
            onClick={() => handleBulkBotStatus(true)}
            disabled={isBulkUpdating || contacts.length === 0}
          >
            Desativar todos
          </Button>
        </div>
      }
    >
      {isLoading ? (
        <div className="flex h-64 items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-blue-600 border-t-transparent" />
        </div>
      ) : contacts.length === 0 ? (
        <EmptyState
          title="Nenhum contato registrado"
          description="Os contatos aparecem aqui quando enviam ou recebem mensagens."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="flex flex-col gap-3 border-b border-gray-200 p-4 sm:flex-row sm:items-end sm:justify-between">
            <Field
              label="Buscar contato"
              htmlFor="contact-search"
              className="w-full sm:max-w-sm"
            >
              <Input
                id="contact-search"
                type="search"
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
                placeholder="Nome ou número..."
              />
            </Field>

            <p className="text-xs text-gray-500">
              {filteredContacts.length} de {contacts.length} contato(s)
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200 text-left text-sm">
              <thead className="bg-gray-50">
                <tr>
                  {columns.map((column) => (
                    <th
                      key={column.label}
                      aria-sort={
                        column.key && sortKey === column.key
                          ? sortDirection === "asc"
                            ? "ascending"
                            : "descending"
                          : column.key
                            ? "none"
                            : undefined
                      }
                      className={`px-6 py-3 text-xs font-semibold uppercase tracking-wide text-gray-500 ${
                        column.align ?? ""
                      }`}
                    >
                      {column.key ? (
                        <button
                          type="button"
                          onClick={() => handleSort(column.key as SortKey)}
                          className="inline-flex items-center gap-1.5 transition-colors hover:text-gray-800"
                        >
                          {column.label}
                          {renderSortIcon(column.key)}
                        </button>
                      ) : (
                        column.label
                      )}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredContacts.length === 0 && (
                  <tr>
                    <td
                      colSpan={columns.length}
                      className="px-6 py-10 text-center text-sm text-gray-500"
                    >
                      Nenhum contato encontrado para a busca.
                    </td>
                  </tr>
                )}

                {filteredContacts.map((contact) => {
                  const isBotActive = !contact.isBotStoped;

                  return (
                    <tr
                      key={contact.number}
                      className="transition-colors hover:bg-gray-50/60"
                    >
                      <td className="whitespace-nowrap px-6 py-4 font-medium text-gray-900">
                        {contact.name || (
                          <span className="italic text-gray-400">
                            Desconhecido
                          </span>
                        )}
                      </td>

                      <td className="whitespace-nowrap px-6 py-4 font-mono text-xs text-gray-600">
                        {contact.number}
                      </td>

                      <td className="whitespace-nowrap px-6 py-4 text-gray-600">
                        {formatTimestamp(contact.timestamp)}
                      </td>

                      <td className="whitespace-nowrap px-6 py-4">
                        <div className="flex items-center gap-3">
                          <Switch
                            checked={isBotActive}
                            onCheckedChange={() =>
                              handleToggleBotStatus(
                                contact.number,
                                contact.isBotStoped,
                              )
                            }
                            label={
                              isBotActive
                                ? "Desativar bot para este contato"
                                : "Ativar bot para este contato"
                            }
                          />
                          <span className="text-xs font-medium text-gray-600">
                            {isBotActive ? "Bot ativado" : "Bot desativado"}
                          </span>
                        </div>
                      </td>

                      <td className="whitespace-nowrap px-6 py-4 text-center">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDeleteContact(contact.number)}
                          title="Excluir contato"
                          aria-label="Excluir contato"
                          className="text-gray-400 hover:bg-red-50 hover:text-red-600"
                        >
                          <FiTrash2 />
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </Page>
  );
}
