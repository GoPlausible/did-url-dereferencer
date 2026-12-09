/**
 * Response bodies as received, per outcome, kept out of the public `Outcome`.
 * The DID Core 1.0 adapter (did-core-1-0.ts) returns them as its content
 * stream, so that a fetched resource keeps its exact bytes.
 */
export const responseBodies = new WeakMap<object, Uint8Array>();
