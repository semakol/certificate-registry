"use client";

import { useState } from "react";
import { WagmiProvider } from "wagmi";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { config } from "../scaffold";
import "./globals.css";

export default function Layout({ children }) {
  const [client] = useState(() => new QueryClient());

  return (
    <html lang="ru">
      <body>
        <title>Проверка сертификатов</title>
        <WagmiProvider config={config}>
          <QueryClientProvider client={client}>
            <main className="main">{children}</main>
          </QueryClientProvider>
        </WagmiProvider>
      </body>
    </html>
  );
}
