// Single source for legal-page metadata. Update the entity name and DPO
// contact once DTI/BIR registration is complete (spec §11).
export const LEGAL = {
  // Operating name today; replace with the registered DTI/OPC entity later.
  entity: "FaithFlow",
  effectiveDate: "8 July 2026",
  contactEmail: "privacy@faithflow.ph",
  // National Privacy Commission (PH) — data subjects may complain here.
  npc: "National Privacy Commission (privacy.gov.ph)",
} as const;
