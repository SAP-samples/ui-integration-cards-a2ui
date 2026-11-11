/**
 * Walk a manifest and replace `{ __a2uiState: "/path" }` sentinels with the
 * surface data-model value at that path.
 *
 * A2UI does not substitute state references inside an opaque manifest prop, so
 * this component does it before handing the manifest to the card element.
 * Recurses into both objects and arrays.
 *
 * @param obj - the manifest object to walk
 * @param dataModel - A2UI surface data model
 * @returns a new object with sentinels replaced
 *
 * @example
 * const resolved = injectStateKeys(rawManifest, context.dataContext.dataModel);
 */
export function injectStateKeys(
  obj: Record<string, unknown>,
  dataModel: { get<T = unknown>(path: string): T },
): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    result[k] = injectValue(v, dataModel);
  }
  return result;
}

function injectValue(
  v: unknown,
  dataModel: { get<T = unknown>(path: string): T },
): unknown {
  if (isStateRef(v)) {
    return dataModel.get((v as { __a2uiState: string }).__a2uiState);
  }
  if (Array.isArray(v)) {
    return v.map((item) => injectValue(item, dataModel));
  }
  if (v !== null && typeof v === "object") {
    return injectStateKeys(v as Record<string, unknown>, dataModel);
  }
  return v;
}

function isStateRef(v: unknown): v is { __a2uiState: string } {
  return (
    v !== null &&
    typeof v === "object" &&
    !Array.isArray(v) &&
    "__a2uiState" in (v as object) &&
    typeof (v as Record<string, unknown>)["__a2uiState"] === "string"
  );
}
