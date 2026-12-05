// Details the legal pages depend on. Fill these in before publishing: the
// pages show the bracketed placeholder wherever a value is still missing.
export const LEGAL = {
  /** The company that runs Collabrr, as registered. */
  entity: "",
  /** Where legal and privacy requests go. */
  contactEmail: "",
  /** Country or state whose law governs the Terms, e.g. "India" or "Delaware, USA". */
  governingLaw: "",
  /** Courts for disputes, e.g. "the courts of Bengaluru". */
  venue: "",
  /** Last updated, shown on both pages (YYYY-MM-DD). */
  updated: "2026-12-05",
};

export const legalValue = (v: string, placeholder: string) => v.trim() || `[${placeholder}]`;
