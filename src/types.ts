export type TransactionRecord = {
  id: string;
  accountName: string;
  addedAt: number;
  verified: boolean;
  verifiedAt?: number;
};

export type VerifyStatus =
  | "idle"
  | "not_found"
  | "found"
  | "already_verified"
  | "verified_success";
