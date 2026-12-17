# UI Integration Cards — A2UI sample

Demonstrates SAP UI Integration Cards rendered inside **@a2ui/react** as a custom catalog component, composed alongside A2UI's built-in layout components (Column, Text).

## Install and run

```sh
npm install
npm run dev
```

Vite picks the first free port starting at 5173. Open the URL it prints to the console (e.g. `http://localhost:5173` or whichever port it selects).

> **Note:** pin `zod@3` (the `^3.x` range in `package.json`). A2UI's `ComponentApi` type relies on Zod 3 internals and is not compatible with Zod 4.

## How it works

A2UI uses three roles to compose a surface:

| Role | This sample |
|---|---|
| `createComponentImplementation` | `ui5CardComponent` in `src/ui5Card.tsx` — wraps `<ui-integration-card>` as an A2UI component |
| `new Catalog(...)` | `demoCatalog` in `src/App.tsx` — registers `ui5CardComponent` alongside `basicCatalog` components |
| `MessageProcessor.processMessages` | `processor.processMessages(MESSAGES)` — drives surface state via three messages |

The surface renders via `<A2uiSurface surface={surface} />`. An agent drives the surface by sending A2UI messages; this sample holds the full message stream as a single self-contained document, `src/spec.json`, with every card's manifest inline. Shared ids (surface, catalog, action name, submission path) are injected from code at load so that contract stays single-sourced.

### Message sequence

```
createSurface   → creates the surface
updateDataModel → seeds { artworks } into the surface data model
updateComponents → declares the component tree (Column + Text labels + UiIntegrationCard nodes)
```

### Defining the card in the catalog

A component is a name paired with a Zod schema. The `manifest` property uses `z.record()` so the manifest object passes through unchanged. It can instead be declared precisely from the card's [json-schema](https://github.com/UI5/manifest/blob/9bebbefd3280e95ed69e652d507c6cae4d6b8994/schema.json#L2090) when the use case needs validation. A2UI also offers a `fromSchema` method that maps the top level of a json-schema, so it is one more option rather than a full replacement for the loose `z.record()`.

`UiIntegrationCardHost` in `src/UiIntegrationCardHost.tsx` mounts `<ui-integration-card>` and sets its `.manifest` JS property via a ref. Navigation and Submit actions are forwarded via the card's `action` DOM event.

## Data handling

There are three options for how the card gets its data:

- The card uses its own data request mechanism, for example a request to a destination.
- The data is inlined in the card definition as static JSON.
- The A2UI data model is used inside the card.

A2UI does **not** walk state references inside an opaque `manifest` prop. State data is seeded with an `updateDataModel` message and placed into the manifest by the host before the card mounts. The `injectStateKeys` helper in `src/injectStateKeys.ts` walks the manifest and substitutes any `{ __a2uiState: "/path" }` sentinel with the value from the surface data model.

```ts
// spec.json — sentinel inside the state card's manifest:
"data": { "json": { "artworks": { "__a2uiState": "/artworks" } }, "path": "/artworks" }

// ui5Card.tsx — resolved before mounting:
const manifest = injectStateKeys(rawManifest, context.dataContext.dataModel);
```

The card can also use its own request. The Products card requests live data from a Northwind destination; a `sap.ui.integration.Host` resolves the destination name to an absolute URL (see `src/ui5Host.ts`), mirroring how a host application provides destinations. This is the card's own data mechanism, fully integrated into the protocol.

```json
"sap.card": {
	"type": "Table",
	"configuration": { "destinations": { "northwind": { "name": "Northwind_V4" } } },
	"data": { "request": { "url": "{{destinations.northwind}}/Products" }, "path": "/value" }
}
```

## Action handling

A2UI is an agent↔UI protocol with a built-in action channel, so a card Submit travels that channel rather than being handled inline. Like A2UI's built-in `Button`, the component **declares an `action` property in its catalog schema** (`ActionSchema`); the message that places the card binds it to a concrete `{ event: { name } }`:

1. The card component declares `action: ActionSchema` in `src/ui5CardApi.ts`, and the `updateComponents` message in `src/spec.json` binds it to `action: { event: { name: "cardSubmit", context: { ... } } }` on the submit card, with the context bound to data-model paths.
2. The card fires its UI5 `Submit` action. The host (`UiIntegrationCardHost`) writes the live form values into the surface data model, then invokes the declared action (`props.action`).
3. The `MessageProcessor`'s action handler (in `src/App.tsx`) receives that action, matches the name, and forwards the form values to the agent (`runAgent`).
4. It applies the agent's reply to the surface via `processor.processMessages(...)` (an `updateDataModel` message), closing the loop the protocol is designed around. The reply is also shown as a toast.

Navigation is a local interaction rather than an agent round-trip, so the host handles it directly and shows a toast.

```ts
// ui5CardApi.ts — the component declares its action in the catalog:
schema: z.object({ manifest: z.record(z.string(), z.unknown()).optional(), action: ActionSchema.optional() })

// spec.json — the message binds the action on the card node:
{ "id": "g4", "component": "UiIntegrationCard", "manifest": { ... }, "action": { "event": { "name": "cardSubmit", "context": { "artworkTitle": { "path": "/submission/artworkTitle" } } } } }

// ui5Card.tsx — host writes form values to the data model, then emits the declared action:
const onSubmit = (parameters) => {
  context.dataContext.set(SUBMISSION_PATH, parameters);
  props.action();
};

// App.tsx — the processor action handler forwards to the agent and applies the reply:
new MessageProcessor([catalog], async (action) => {
  if (action.name !== CARD_SUBMIT_ACTION) return;
  const res = await runAgent({ type: "Submit", parameters: action.context });
  processor.processMessages([{ version: "v0.9",
    updateDataModel: { surfaceId: SURFACE_ID, value: { lastAgentReply: res.message } } }]);
});
```

## Sample set

The sample ships five cards: inline-data, state-data, a destination request, a List with a Navigation action, and a Submit form.

| Card | Source |
|---|---|
| Highlights — inline data | Table card with data inlined in the manifest |
| Highlights — state data | Table card whose rows resolve from the surface data model via the `__a2uiState` sentinel |
| Products — destination data | Table card that requests live data from a Northwind destination resolved by a `sap.ui.integration.Host` |
| List + Navigation | List card with a Navigation action, data inlined; clicking an item shows a toast |
| Acquisition form (Submit) | Object card with a Submit action; the form values are sent to the agent and its response shows as a toast |

> **Note — simulated agent:** `runAgent` in `src/simulated-agent.ts` is a local simulation (fake latency, random reference id, no real backend). It stands in for a real server-side AI agent that would handle card actions in production. Action feedback is shown as a transient toast.

## Versions

This sample targets:

| Package | Version |
|---|---|
| `@a2ui/react` | 0.14.0 |
| `@a2ui/web_core` | 0.14.0 |
| `zod` | 3 (pinned ^3.25.76) |

These are fast-moving pre-1.0 libraries. APIs may change across minor versions. A2UI's `ComponentApi` uses Zod 3 types, so the schema is authored with Zod 3. A2UI treats the `manifest` prop as opaque and does not substitute state references inside it, so the host resolves them (see `injectStateKeys` in `src/injectStateKeys.ts`) before the card mounts.

## Further reading

Documented in the [OpenUI5 Card Explorer](https://ui5.sap.com/test-resources/sap/ui/integration/demokit/cardExplorer/webapp/index.html) under Integrate > Generative UI.

## How to obtain support

[Create an issue](https://github.com/SAP-samples/ui-integration-cards-a2ui/issues) in this repository if you find a bug or have questions about the content.

For additional support, [ask a question in SAP Community](https://answers.sap.com/questions/ask.html).

## Contributing

If you wish to contribute code, offer fixes or improvements, please send a pull request. Due to legal reasons, contributors will be asked to accept a DCO when they create the first pull request to this project. This happens in an automated fashion during the submission process. SAP uses [the standard DCO text of the Linux Foundation](https://developercertificate.org/).

## License

[![REUSE status](https://api.reuse.software/badge/github.com/SAP-samples/ui-integration-cards-a2ui)](https://api.reuse.software/info/github.com/SAP-samples/ui-integration-cards-a2ui)

Copyright 2026 SAP SE or an SAP affiliate company and ui-integration-cards-a2ui contributors. Please see our [LICENSE](LICENSE) for copyright and license information. Detailed information including third-party components and their licensing/copyright information is available [via the REUSE tool](https://api.reuse.software/info/github.com/SAP-samples/ui-integration-cards-a2ui).
