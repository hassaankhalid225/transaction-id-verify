/**
 * Add Transaction IDs with account names here once.
 * They are saved on first load. You can also add more from the Add page.
 */
export type SeedEntry = {
  id: string;
  accountName: string;
};

export const SEED_TRANSACTION_IDS: SeedEntry[] = [
  // Example:
  // { id: "TXN001234567", accountName: "Ali Khan" },
  // { id: "TXN009876543", accountName: "Sara Ahmed" },
];
