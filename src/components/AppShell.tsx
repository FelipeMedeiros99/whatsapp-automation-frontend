"use client";

import { useEffect, useState } from "react";
import Sidebar from "./Sidebar";

const STORAGE_KEY = "gree-sidebar-collapsed";

export default function AppShell({ children }: { children: React.ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    try {
      setCollapsed(window.localStorage.getItem(STORAGE_KEY) === "1");
    } catch {
      // localStorage indisponível: mantém expandido.
    }
  }, []);

  function toggleSidebar() {
    setCollapsed((current) => {
      const next = !current;

      try {
        window.localStorage.setItem(STORAGE_KEY, next ? "1" : "0");
      } catch {
        // ignora falha de armazenamento
      }

      return next;
    });
  }

  return (
    <>
      <Sidebar collapsed={collapsed} onToggle={toggleSidebar} />
      <div
        className={`transition-[padding] duration-200 ${
          collapsed ? "md:pl-20" : "md:pl-64"
        }`}
      >
        {children}
      </div>
    </>
  );
}
