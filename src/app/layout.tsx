import type { Metadata } from "next";
import "../styles/index.css";
import AppShell from "@/components/AppShell";
import { ToastProvider } from "@/components/ToastProvider";

export const metadata: Metadata = {
  title: "Automação whatsapp",
  description: "Bot para automatizar respostas no whatsapp",
  icons: {
    icon: "/images/icone-tema.png"
  },
  manifest: "/manifest.json"
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR">
      <body>
        <ToastProvider>
          <AppShell>{children}</AppShell>
        </ToastProvider>
      </body>
    </html>
  );
}
