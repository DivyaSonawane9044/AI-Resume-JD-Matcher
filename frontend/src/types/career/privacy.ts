/** GET /api/privacy/summary */
export type DataCount = { model: string; collection: string; label: string; count: number };
export type PrivacySummary = { collections: DataCount[]; total: number };
