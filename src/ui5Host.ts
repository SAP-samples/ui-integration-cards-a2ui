// Attaches a sap.ui.integration.Host to a card element so the card's own data
// request can resolve a named destination to an absolute URL.
//
// Destinations (e.g. {{destinations.northwind}}) are resolved by the host, not
// the card. This mirrors how the Card Explorer wires its generic host. The host
// is created once and reused for every card element.

// Minimal shape of the wrapped UI5 control we need (setHost).
interface CardControl {
  setHost(host: unknown): void;
}

let hostPromise: Promise<unknown> | null = null;

// Resolve the Host singleton, requiring it from the loaded UI5 bundle.
function getHost(): Promise<unknown> {
  if (hostPromise) return hostPromise;
  hostPromise = new Promise((resolve) => {
    // sap.ui.require is provided by the sap-ui-integration bundle.
    const sapui5 = (window as unknown as { sap?: { ui?: { require: (deps: string[], cb: (H: new (o: unknown) => unknown) => void) => void } } }).sap;
    sapui5?.ui?.require(["sap/ui/integration/Host"], (Host) => {
      const host = new Host({
        resolveDestination: (name: string) =>
          name === "Northwind_V4"
            ? "https://services.odata.org/V4/Northwind/Northwind.svc"
            : null,
      });
      resolve(host);
    });
  });
  return hostPromise;
}

/**
 * Attach the destination-resolving host to a card element. Resolves once the
 * host is set, so callers can await it before assigning the manifest (a card
 * that requests a destination needs the host in place first).
 *
 * @example
 * await attachHost(cardElement);
 * cardElement.manifest = manifest;
 */
export async function attachHost(el: HTMLElement & { _getControl?: () => CardControl }): Promise<void> {
  if (typeof el._getControl !== "function") return;
  const host = await getHost();
  el._getControl?.().setHost(host);
}
