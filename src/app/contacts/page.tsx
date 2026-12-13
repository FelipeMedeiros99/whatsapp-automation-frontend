"use client";

import { useCallback, useEffect, useState } from "react";
import { FiTrash2 } from "react-icons/fi";
import { api, type IContact } from "@/config";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Page,
  Switch,
} from "@/components/ui";
import { useToast } from "@/components/ToastProvider";
import { useConfirm } from "@/components/ConfirmProvider";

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

export default function ContactsPage() {
  const toast = useToast();
  const confirm = useConfirm();
  const [contacts, setContacts] = useState<IContact[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const fetchContacts = useCallback(async (isInitialLoad = false) => {
    if (isInitialLoad) setIsLoading(true);

    const data = await api.getContacts();
    setContacts(data);

    if (isInitialLoad) setIsLoading(false);
  }, []);

  useEffect(() => {
    void fetchContacts(true);

    const pollingInterval = setInterval(() => {
      void fetchContacts(false);
    }, 5000);

    return () => clearInterval(pollingInterval);
  }, [fetchContacts]);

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

  return (
    <Page
      title="Contatos"
      description="Monitore as conversas e ative ou pause o bot por contato."
      actions={<Badge tone="blue">Atualização automática a cada 5s</Badge>}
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
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200 text-left text-sm">
              <thead className="bg-gray-50">
                <tr>
                  {[
                    "Nome / Contato",
                    "ID de Roteamento (LID)",
                    "Última Interação",
                    "Status do Bot",
                    "Ações",
                  ].map((label) => (
                    <th
                      key={label}
                      className={`px-6 py-3 text-xs font-semibold uppercase tracking-wide text-gray-500 ${
                        label === "Ações" ? "text-center" : ""
                      }`}
                    >
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {contacts.map((contact) => {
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
