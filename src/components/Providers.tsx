"use client";

import type { ReactNode } from "react";
import { CloudProvider } from "@/hooks/useCloud";
import { ExpensesProvider } from "@/hooks/useExpenses";
import { ToastProvider } from "@/hooks/useToast";
import { CloudLayer } from "./cloud/CloudLayer";
import { ExpenseModalProvider } from "./ExpenseModalProvider";

export function Providers({ children }: { children: ReactNode }) {
  return (
    <ToastProvider>
      <ExpensesProvider>
        <CloudProvider>
          <ExpenseModalProvider>
            {children}
            <CloudLayer />
          </ExpenseModalProvider>
        </CloudProvider>
      </ExpensesProvider>
    </ToastProvider>
  );
}
