// A2UI custom component: a UI5 Integration Card.
// Registers UiIntegrationCardHost as an A2UI component.
import { createComponentImplementation } from "@a2ui/react/v0_9";
import { UiIntegrationCardHost } from "./UiIntegrationCardHost";
import { injectStateKeys } from "./injectStateKeys";
import { ui5CardApi, SUBMISSION_PATH } from "./ui5CardApi";

export { ui5CardApi };

export const ui5CardComponent = createComponentImplementation(
  ui5CardApi,
  ({ props, context }) => {
    const rawManifest = (props.manifest ?? {}) as Record<string, unknown>;

    // A2UI does not walk state references inside an opaque manifest prop.
    // Inject any value `{ __a2uiState: "/path" }` from the surface data model.
    const manifest = injectStateKeys(rawManifest, context.dataContext.dataModel);

    // On Submit the card emits the action it declares in the catalog. The
    // declared action's context binds to data-model paths (see specs.ts), so the
    // host first writes the live form values there, then invokes the declared
    // action (a callable the binder resolves from the `action` prop). The emitted
    // action message then carries the form values to the processor's handler.
    const onSubmit = (parameters: Record<string, unknown>) => {
      context.dataContext.set(SUBMISSION_PATH, parameters);
      (props.action as unknown as (() => Promise<void>) | undefined)?.();
    };

    return <UiIntegrationCardHost manifest={manifest} onSubmit={onSubmit} />;
  },
);
