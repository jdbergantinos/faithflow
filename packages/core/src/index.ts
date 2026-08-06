// @faithflow/core — pure domain logic, no framework or vendor imports.
// Engines land here per build phase:
//   Phase 1: pathway engine (discipleship stage evaluation)
//   Phase 2: scheduling engine (volunteer conflict detection)
//   Phase 3: workflow engine (trigger → condition → action)

export * from "./tenancy";
export * from "./people";
export * from "./pathway";
export * from "./scheduling";
export * from "./workflow";
