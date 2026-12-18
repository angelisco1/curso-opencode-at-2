import {
  InvalidPartySizeError,
  InvalidTableStatusError,
} from "@errors/DomainErrors.js";

const VALID_TABLE_STATUSES = ["libre", "ocupada", "reservada"] as const;

export type TableStatusType = (typeof VALID_TABLE_STATUSES)[number];

export interface Table {
  id: string;
  restaurantId: string;
  number: number;
  description: string | null;
  capacity: number;
  status: TableStatusType;
  createdAt: string;
  updatedAt: string;
}

export function normalizeTableStatus(value: string): TableStatusType {
  if (!value || typeof value !== "string") {
    throw new InvalidTableStatusError("Table status must be provided");
  }

  const normalized = value.trim().toLowerCase();
  if (!VALID_TABLE_STATUSES.includes(normalized as TableStatusType)) {
    throw new InvalidTableStatusError(
      `Invalid table status: ${value}. Must be one of: ${VALID_TABLE_STATUSES.join(", ")}`,
    );
  }
  return normalized as TableStatusType;
}

export function normalizePartySize(value: unknown): number {
  if (typeof value === "number") {
    if (!Number.isInteger(value) || value <= 0) {
      throw new InvalidPartySizeError("Party size must be a positive integer");
    }
    return value;
  }

  if (typeof value === "string") {
    const normalized = value.trim();
    if (!/^\d+$/.test(normalized)) {
      throw new InvalidPartySizeError("Party size must be a positive integer");
    }
    const parsed = Number(normalized);
    if (!Number.isSafeInteger(parsed) || parsed <= 0) {
      throw new InvalidPartySizeError("Party size must be a positive integer");
    }
    return parsed;
  }

  throw new InvalidPartySizeError("Party size must be a positive integer");
}
