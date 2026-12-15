import type { Household } from "../model/household";
import { migrateHousehold } from "../model/migrate";

/** The envelope of an exported plan: a format name and version around the household JSON. */
export const PLAN_FORMAT = "wealthlab-plan";
export const PLAN_FILE_VERSION = 1;

/** The format name of an encrypted backup (engine/io/encrypted-file.ts, loaded only when needed). */
export const ENCRYPTED_FORMAT = "wealthlab-encrypted";
export const MIN_PASSWORD_LENGTH = 10;

/** True when the text looks like an encrypted backup, to ask for its password. */
export function isEncrypted(text: string): boolean {
  try {
    const v = JSON.parse(text) as { format?: unknown } | null;
    return v?.format === ENCRYPTED_FORMAT;
  } catch {
    return false;
  }
}

export interface PlanFile {
  format: typeof PLAN_FORMAT;
  version: typeof PLAN_FILE_VERSION;
  exportedAt: string;
  household: unknown;
}

export function planToJson(household: Household, now = new Date()): string {
  const file: PlanFile = {
    format: PLAN_FORMAT,
    version: PLAN_FILE_VERSION,
    exportedAt: now.toISOString(),
    household,
  };
  return JSON.stringify(file, null, 2);
}

export class PlanFileError extends Error {
  constructor(
    readonly reason: "not-json" | "not-a-plan" | "newer" | "invalid",
    message: string,
  ) {
    super(message);
    this.name = "PlanFileError";
  }
}

/**
 * Reads an exported plan (or a bare household) and returns it validated and migrated. Throws a
 * PlanFileError that says which of the four things went wrong.
 */
export function planFromJson(text: string): Household {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new PlanFileError("not-json", "The file is not JSON.");
  }
  const raw =
    isObject(data) && data["format"] === PLAN_FORMAT
      ? data["household"]
      : isObject(data) && "accounts" in data && "version" in data
        ? data
        : undefined;
  if (raw === undefined) throw new PlanFileError("not-a-plan", "The file is not a WealthLab plan.");
  try {
    return migrateHousehold(raw);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new PlanFileError(/newer WealthLab/.test(message) ? "newer" : "invalid", message);
  }
}

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

/** Unicode-safe base64url without padding, for links. */
export function toBase64Url(bytes: Uint8Array): string {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function fromBase64Url(text: string): Uint8Array<ArrayBuffer> {
  const b64 = text.replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(b64 + "=".repeat((4 - (b64.length % 4)) % 4));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
