// Internal host component: mounts <ui-integration-card> and wires action events.
import { createElement, useEffect, useRef } from "react";
import { useAgentLog } from "./agentLogContext";
import { attachHost } from "./ui5Host";

// Declare the SAP UI5 custom element for JSX.
declare module "react" {
  namespace JSX {
    interface IntrinsicElements {
      "ui-integration-card": React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement>, HTMLElement>;
    }
  }
}

/** Mounts the custom element via ref and wires action events. */
export function UiIntegrationCardHost({
  manifest,
  onSubmit,
}: {
  manifest: Record<string, unknown>;
  onSubmit: (parameters: Record<string, unknown>) => void;
}) {
  const ref = useRef<HTMLElement>(null);
  const { navigate } = useAgentLog();

  // Mount manifest as a JS property — avoids stringify/re-parse, supports object manifests.
  // Attach the host first and await it, so a card that requests a destination
  // can resolve it before the manifest assignment kicks off the data request.
  useEffect(() => {
    const el = ref.current as (HTMLElement & { manifest?: unknown }) | null;
    if (!el) return;
    let cancelled = false;
    void attachHost(el).then(() => {
      if (!cancelled) el.manifest = manifest;
    });
    return () => {
      cancelled = true;
    };
  }, [manifest]);

  // Wire the action DOM event: Navigation → local nav toast, Submit → A2UI action channel.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    function handleAction(event: Event) {
      const detail = (event as CustomEvent).detail ?? {};
      // Public shape puts type/parameters on detail directly; this bundle nests under mParameters.
      const mp = (detail.mParameters ?? detail) as Record<string, unknown>;
      const type = mp["type"] as string | undefined;
      const parameters = (mp["parameters"] ?? {}) as Record<string, unknown>;

      if (type === "Navigation") {
        navigate((parameters["artworkId"] as string | null) ?? null, parameters);
        return;
      }
      if (type === "Submit") {
        // Hand the submit to the A2UI action channel; the processor's action
        // handler forwards it to the agent and applies the reply.
        onSubmit(parameters);
      }
    }

    el.addEventListener("action", handleAction);
    return () => el.removeEventListener("action", handleAction);
  }, [navigate, onSubmit]);

  return (
    <div style={{ maxWidth: 600 }}>
      {createElement("ui-integration-card", { ref })}
    </div>
  );
}
