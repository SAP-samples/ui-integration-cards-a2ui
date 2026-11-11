// API schema for the UiIntegrationCard A2UI component.
import z from "zod";
import { type ComponentApi, ActionSchema } from "@a2ui/web_core/v0_9";

// Default event name the submit card's action is bound to in the message
// stream (see specs.ts). The agent could choose any name; this is the one
// this sample's processor action handler listens for.
export const CARD_SUBMIT_ACTION = "cardSubmit";

// Data-model path the host writes the card's form values to before emitting the
// action. The declared action's context binds to paths under here (see specs.ts),
// so the emitted action message carries the form values.
export const SUBMISSION_PATH = "/submission";

export const ui5CardApi = {
  name: "UiIntegrationCard",
  schema: z.object({
    // The card manifest. Loose here (z.record) so any manifest passes through
    // unchanged; it can be declared precisely from the card json-schema when
    // the use case needs validation.
    manifest: z.record(z.string(), z.unknown()).optional(),
    // The action this component emits, declared in the catalog the same way a
    // Button declares its `action`. The message that places the card binds it
    // to an { event: { name, context } }; the binder resolves it into a callable
    // the host invokes when the card's Submit fires.
    action: ActionSchema.optional(),
  }),
} satisfies ComponentApi;
