/**
 * DeepPhe concept types that have no card on the filter page, because nobody chooses patients by them.
 * They are still highlighted and listed in the Document Viewer, and shown everywhere else.
 *
 * This is about concept cards only. Tissue and Behavior are also attributes of a cancer or tumor, and
 * those cards stay.
 */
export const HIDDEN_FILTER_CONCEPT_TYPES = Object.freeze([
  "Body Part",
  "Body Fluid or Substance",
  "Organ System",
  "Lymph Node",
  "Mass",
  "Side",
  "Tissue",
  "Generic TNM Finding",
  "Pathologic TNM Finding",
  "Disease Stage Qualifier",
  "Disease Grade Qualifier",
  "Behavior",
  "General Qualifier",
  "Temporal Qualifier",
  "Spatial Qualifier",
  "Property or Attribute",
  "Quantitative Concept",
  "Size",
  "Status",
  "Susceptibility",
  "Dose",
  "Intervention or Procedure",
  "Imaging Device",
]);
