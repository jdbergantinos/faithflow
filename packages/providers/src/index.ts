// @faithflow/providers — vendor abstraction layer.
// HARD RULE (spec §8): app code never calls vendor SDKs directly.
// Everything goes through these interfaces so PayMongo↔Xendit,
// Semaphore↔Movider, and manual↔gateway giving can swap without
// schema or app-code changes.

export * from "./payment";
export * from "./sms";
export * from "./email";
