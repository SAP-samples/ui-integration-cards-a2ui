// Full sample: multiple UI5 Integration Cards inside A2UI.
// An agent would send A2UI messages; here the full message stream is a single
// self-contained spec.json with every manifest inline. Shared ids (surface,
// catalog, action name, submission path) are injected from code so the contract
// stays single-sourced.
import { useEffect, useMemo, useRef, useState } from "react";
import { Catalog, MessageProcessor } from "@a2ui/web_core/v0_9";
import { basicCatalog, BASIC_FUNCTIONS } from "@a2ui/web_core/v0_9/basic_catalog";
import { A2uiSurface, type ReactCatalogComponent } from "@a2ui/react/v0_9";
import { ui5CardComponent } from "./ui5Card";
import { CARD_SUBMIT_ACTION, SUBMISSION_PATH } from "./ui5CardApi";
import { AgentLogCtx } from "./agentLogContext";
import { runAgent } from "./simulated-agent";
import rawSpec from "./spec.json";
import type { SurfaceModel } from "@a2ui/web_core/v0_9";

export const SURFACE_ID = "demo-surface";
export const CATALOG_ID = "https://demo.local/catalogs/sap-cards-a2ui.json";

// Substitute the spec's placeholder tokens with the shared code constants.
const MESSAGES = JSON.parse(
  JSON.stringify(rawSpec)
    .replaceAll("__SURFACE_ID__", SURFACE_ID)
    .replaceAll("__CATALOG_ID__", CATALOG_ID)
    .replaceAll("__CARD_SUBMIT_ACTION__", CARD_SUBMIT_ACTION)
    .replaceAll("__SUBMISSION_PATH__", SUBMISSION_PATH),
);

// Catalog has no React deps — built once at module scope.
const demoCatalog = new Catalog<ReactCatalogComponent>(
  CATALOG_ID,
  "0.9",
  [...basicCatalog.components.values(), ui5CardComponent],
  BASIC_FUNCTIONS,
  basicCatalog.themeSchema,
);

/**
 * Create a processor whose action handler closes the A2UI loop: a card Submit
 * arrives on the action channel, the handler forwards it to the agent, then
 * applies the reply to the surface via processMessages. `getProcessor` returns
 * the live processor so the handler can call processMessages on it.
 */
function makeProcessor(
  getProcessor: () => MessageProcessor<ReactCatalogComponent> | null,
  onReply: (line: string) => void,
) {
  return new MessageProcessor<ReactCatalogComponent>([demoCatalog], async (action) => {
    if (action.name !== CARD_SUBMIT_ACTION) return;

    const res = await runAgent({
      type: "Submit",
      parameters: action.context,
      source: "a2ui-card",
    });

    // Close the loop: the agent reply becomes surface state.
    getProcessor()?.processMessages([
      {
        version: "v0.9",
        updateDataModel: { surfaceId: SURFACE_ID, value: { lastAgentReply: res.message } },
      },
    ] as Parameters<MessageProcessor<ReactCatalogComponent>["processMessages"]>[0]);

    onReply(res.message);
  });
}

/** Transient toast: appears on message, auto-dismisses after 3.5s. */
function Toast({ message, onDone }: { message: string; onDone: () => void }) {
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    timerRef.current = setTimeout(onDone, 3500);
    return () => {
      if (timerRef.current !== null) clearTimeout(timerRef.current);
    };
  }, [message, onDone]);

  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        position: "fixed",
        bottom: 32,
        left: "50%",
        transform: "translateX(-50%)",
        background: "#333",
        color: "#fff",
        padding: "10px 20px",
        borderRadius: 6,
        fontSize: 14,
        boxShadow: "0 4px 12px rgba(0,0,0,0.25)",
        zIndex: 9999,
        maxWidth: 480,
        textAlign: "center",
      }}
    >
      {message}
    </div>
  );
}

export default function App() {
  const [toast, setToast] = useState<string | null>(null);

  const agentLogCtx = useMemo(() => ({
    navigate: (id: string | null, params: Record<string, unknown>) => {
      const title = (params["title"] as string) || id || JSON.stringify(params);
      setToast(`Opened artwork: ${title}`);
    },
  }), []);

  const [surface, setSurface] = useState<SurfaceModel<ReactCatalogComponent> | undefined>(undefined);
  const processorRef = useRef<MessageProcessor<ReactCatalogComponent> | null>(null);

  useEffect(() => {
    // Create a fresh processor and process the messages. StrictMode runs this
    // twice (mount → cleanup → remount): the cleanup calls processor.dispose(),
    // so the second pass starts with a clean processor and no existing surface.
    const processor = makeProcessor(() => processorRef.current, setToast);
    processorRef.current = processor;

    processor.processMessages(
      structuredClone(MESSAGES) as Parameters<typeof processor.processMessages>[0],
    );
    setSurface(processor.model.getSurface(SURFACE_ID));

    return () => {
      processor.dispose();
      processorRef.current = null;
    };
  }, []);

  return (
    <AgentLogCtx.Provider value={agentLogCtx}>
      <div style={{ padding: 24, maxWidth: 680, margin: "0 auto" }}>
        <h1 style={{ font: "600 22px/1.3 system-ui", marginBottom: 4 }}>
          UI5 Integration Cards inside A2UI
        </h1>
        <p style={{ fontSize: 13, color: "#666", marginBottom: 24 }}>
          Simulated AI agent: a card Submit travels the A2UI action channel to the
          processor's action handler, which forwards it to the agent and applies the
          reply; responses appear as toasts.
        </p>

        {surface ? <A2uiSurface surface={surface} /> : <em>Loading surface&hellip;</em>}
      </div>
      {toast && <Toast message={toast} onDone={() => setToast(null)} />}
    </AgentLogCtx.Provider>
  );
}
