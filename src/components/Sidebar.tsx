"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  FiChevronLeft,
  FiChevronRight,
  FiCpu,
  FiLink,
  FiMenu,
  FiPower,
  FiSettings,
  FiTerminal,
  FiUsers,
  FiWifiOff,
  FiX,
  FiZap,
} from "react-icons/fi";
import { api } from "@/config";
import { useConfirm } from "@/components/ConfirmProvider";
import { useToast } from "@/components/ToastProvider";

const links = [
  { to: "/", label: "Conectar", icon: FiLink },
  { to: "/rules", label: "Regras da IA", icon: FiCpu },
  { to: "/contacts", label: "Contatos", icon: FiUsers },
  { to: "/default_messages", label: "Gatilhos", icon: FiZap },
  { to: "/restriction", label: "Configurações", icon: FiSettings },
];

function BotToggle({
  enabled,
  saving,
  onToggle,
  collapsed = false,
}: {
  enabled: boolean | null;
  saving: boolean;
  onToggle: () => void;
  collapsed?: boolean;
}) {
  if (enabled === null) return null;

  const title = enabled
    ? "Pausar respostas automáticas (WhatsApp continua conectado)"
    : "Reativar respostas automáticas";

  if (collapsed) {
    return (
      <button
        type="button"
        onClick={onToggle}
        disabled={saving}
        title={`${title} — ${enabled ? "Bot ativo" : "Bot pausado"}`}
        aria-label={title}
        className={`flex w-full items-center justify-center rounded-lg border p-2 transition-colors disabled:opacity-60 ${
          enabled
            ? "border-green-200 bg-green-50 text-green-700 hover:bg-green-100"
            : "border-red-200 bg-red-50 text-red-700 hover:bg-red-100"
        }`}
      >
        <FiPower />
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={onToggle}
      disabled={saving}
      title={title}
      className={`flex w-full items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm font-semibold transition-colors disabled:opacity-60 ${
        enabled
          ? "border-green-200 bg-green-50 text-green-700 hover:bg-green-100"
          : "border-red-200 bg-red-50 text-red-700 hover:bg-red-100"
      }`}
    >
      <span className="flex items-center gap-2">
        <FiPower />
        Bot
      </span>
      <span className="text-xs">
        {saving ? "Alterando..." : enabled ? "Ativo" : "Pausado"}
      </span>
    </button>
  );
}

function BackendOfflineIndicator({
  collapsed = false,
}: {
  collapsed?: boolean;
}) {
  if (collapsed) {
    return (
      <div
        title="Backend indisponível — sem conexão com a API"
        aria-label="Backend indisponível"
        className="flex items-center justify-center rounded-lg border border-red-200 bg-red-50 p-2 text-red-600"
      >
        <FiWifiOff />
      </div>
    );
  }

  return (
    <div
      role="status"
      className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-red-700"
    >
      <FiWifiOff className="mt-0.5 h-4 w-4 shrink-0" />
      <div className="min-w-0">
        <p className="text-sm font-semibold">Backend indisponível</p>
        <p className="text-xs text-red-600">Sem conexão com a API.</p>
      </div>
    </div>
  );
}

export default function Sidebar({
  collapsed,
  onToggle,
}: {
  collapsed: boolean;
  onToggle: () => void;
}) {
  const toast = useToast();
  const confirm = useConfirm();
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [botEnabled, setBotEnabled] = useState<boolean | null>(null);
  const [isBackendOffline, setIsBackendOffline] = useState(false);
  const [isSavingBot, setIsSavingBot] = useState(false);
  const botStatusInFlight = useRef(false);

  useEffect(() => {
    let cancelled = false;

    async function loadBotStatus() {
      if (botStatusInFlight.current) return;
      botStatusInFlight.current = true;

      try {
        const status = await api.getBotStatus();
        if (cancelled) return;
        setBotEnabled(status.enabled);
        setIsBackendOffline(false);
      } catch {
        if (cancelled) return;
        setBotEnabled(null);
        setIsBackendOffline(true);
      } finally {
        botStatusInFlight.current = false;
      }
    }

    void loadBotStatus();
    const interval = setInterval(() => {
      void loadBotStatus();
    }, 10000);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, []);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  async function toggleBot() {
    if (botEnabled === null || isSavingBot) return;

    if (botEnabled) {
      const confirmed = await confirm({
        title: "Pausar o bot?",
        description:
          "O WhatsApp continuará conectado, mas nenhuma resposta automática será enviada.",
        confirmLabel: "Pausar bot",
        cancelLabel: "Manter ativo",
        tone: "danger",
      });
      if (!confirmed) return;
    }

    const next = !botEnabled;
    setBotEnabled(next);
    setIsSavingBot(true);

    try {
      const status = await api.setBotStatus(next);
      setBotEnabled(status.enabled);
      setIsBackendOffline(false);
      toast.success(
        status.enabled ? "Bot ativado" : "Bot pausado",
        status.enabled
          ? "As respostas automáticas voltaram a funcionar."
          : "O WhatsApp continua conectado, mas o bot não responderá.",
      );
    } catch {
      setBotEnabled(!next);
      toast.error(
        "Falha ao alterar o status global do bot",
        "A alteração foi revertida. Tente novamente.",
      );
    } finally {
      setIsSavingBot(false);
    }
  }

  function isActive(to: string) {
    return to === "/" ? pathname === "/" : pathname.startsWith(to);
  }

  const isDevMode = process.env.NEXT_PUBLIC_DEV_MODE === "true";
  const visibleLinks = isDevMode
    ? [
        ...links,
        { to: "/dev", label: "Modo dev", icon: FiTerminal },
      ]
    : links;

  function renderNavigation(isCollapsed: boolean) {
    return (
      <nav
        className={`flex-1 space-y-1 overflow-y-auto ${
          isCollapsed ? "p-2" : "p-3"
        }`}
      >
        {visibleLinks.map(({ to, label, icon: Icon }) => {
          const active = isActive(to);

          return (
            <Link
              key={to}
              href={to}
              onClick={() => setMobileOpen(false)}
              aria-current={active ? "page" : undefined}
              title={isCollapsed ? label : undefined}
              className={`flex items-center rounded-lg text-sm font-medium transition-colors ${
                isCollapsed
                  ? "justify-center px-0 py-2.5"
                  : "gap-3 px-3 py-2.5"
              } ${
                active
                  ? "bg-blue-50 text-blue-700"
                  : "text-gray-600 hover:bg-gray-100 hover:text-gray-900"
              }`}
            >
              <Icon className="shrink-0 text-lg" />
              {!isCollapsed && <span>{label}</span>}
            </Link>
          );
        })}
      </nav>
    );
  }

  return (
    <>
      {/* Sidebar desktop */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 hidden flex-col border-r border-gray-200 bg-white transition-[width] duration-200 md:flex ${
          collapsed ? "w-20" : "w-64"
        }`}
      >
        <button
          type="button"
          onClick={onToggle}
          aria-label={collapsed ? "Expandir menu" : "Recolher menu"}
          title={collapsed ? "Expandir menu" : "Recolher menu"}
          className="absolute -right-3 top-5 z-50 hidden h-6 w-6 items-center justify-center rounded-full border border-gray-200 bg-white text-gray-600 shadow-sm hover:bg-gray-50 md:flex"
        >
          {collapsed ? <FiChevronRight /> : <FiChevronLeft />}
        </button>

        <div
          className={`flex h-16 items-center border-b border-gray-200 ${
            collapsed ? "justify-center px-0" : "px-5"
          }`}
        >
          <Link
            href="/"
            className={`relative ${collapsed ? "h-8 w-8" : "h-10 w-36"}`}
          >
            <Image
              src={collapsed ? "/images/icone-tema.png" : "/images/logo.png"}
              alt="Gree Hotel"
              fill
              style={{ objectFit: "contain" }}
              priority
            />
          </Link>
        </div>

        {renderNavigation(collapsed)}

        <div
          className={`space-y-3 border-t border-gray-200 ${
            collapsed ? "p-2" : "p-4"
          }`}
        >
          {isBackendOffline ? (
            <BackendOfflineIndicator collapsed={collapsed} />
          ) : (
            <BotToggle
              enabled={botEnabled}
              saving={isSavingBot}
              onToggle={toggleBot}
              collapsed={collapsed}
            />
          )}
          {!collapsed && (
            <p className="text-center text-xs text-gray-400">
              © 2026 Gree Hotel
            </p>
          )}
        </div>
      </aside>

      {/* Topo mobile */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-gray-200 bg-white px-4 md:hidden">
        <Link href="/" className="relative h-8 w-28">
          <Image
            src="/images/logo.png"
            alt="Gree Hotel"
            fill
            style={{ objectFit: "contain" }}
            priority
          />
        </Link>

        <div className="flex items-center gap-3">
          {isBackendOffline ? (
            <span
              title="Backend indisponível"
              aria-label="Backend indisponível"
              className="text-red-600"
            >
              <FiWifiOff className="h-4 w-4" />
            </span>
          ) : (
            botEnabled !== null && (
              <span
                title={botEnabled ? "Bot ativo" : "Bot pausado"}
                className={`h-2.5 w-2.5 rounded-full ${
                  botEnabled ? "bg-green-500" : "bg-red-500"
                }`}
              />
            )
          )}
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Abrir menu"
            className="rounded-md p-1 text-2xl text-gray-700 hover:bg-gray-100"
          >
            <FiMenu />
          </button>
        </div>
      </header>

      {/* Drawer mobile */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <button
            type="button"
            aria-label="Fechar menu"
            onClick={() => setMobileOpen(false)}
            className="absolute inset-0 bg-black/40"
          />

          <aside className="absolute inset-y-0 left-0 flex w-72 flex-col bg-white shadow-xl">
            <div className="flex h-16 items-center justify-between border-b border-gray-200 px-4">
              <div className="relative h-9 w-28">
                <Image
                  src="/images/logo.png"
                  alt="Gree Hotel"
                  fill
                  style={{ objectFit: "contain" }}
                />
              </div>

              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Fechar menu"
                className="rounded-full p-2 text-xl text-gray-500 hover:bg-gray-100 hover:text-gray-800"
              >
                <FiX />
              </button>
            </div>

            {renderNavigation(false)}

            <div className="space-y-3 border-t border-gray-200 p-4">
              {isBackendOffline ? (
                <BackendOfflineIndicator />
              ) : (
                <BotToggle
                  enabled={botEnabled}
                  saving={isSavingBot}
                  onToggle={toggleBot}
                />
              )}
              <p className="text-center text-xs text-gray-400">
                © 2026 Gree Hotel
              </p>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
