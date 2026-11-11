// Shared React context so ui5Card components can report local navigation to App.
import { createContext, useContext } from "react";

export interface AgentLogContext {
  navigate: (id: string | null, params: Record<string, unknown>) => void;
}

export const AgentLogCtx = createContext<AgentLogContext>({
  navigate: () => undefined,
});

export function useAgentLog() {
  return useContext(AgentLogCtx);
}
