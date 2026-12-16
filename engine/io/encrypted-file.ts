import { argon2id } from "hash-wasm";
import type { Household } from "../model/household";
import {
  ENCRYPTED_FORMAT,
  fromBase64Url,
  MIN_PASSWORD_LENGTH,
  planFromJson,
  planToJson,
  toBase64Url,
} from "./plan-file";

export { ENCRYPTED_FORMAT, isEncrypted, MIN_PASSWORD_LENGTH } from "./plan-file";

/**
 * An encrypted backup: the plan file encrypted with AES-256-GCM under a key derived from a password
 * with Argon2id. Everything needed to decrypt except the password travels in the file, so the cost
 * parameters can rise later without breaking old files.
 */

export interface KdfParams {
  /** Memory in KiB. */
  memory: number;
  iterations: number;
  parallelism: number;
}

/** RFC 9106's second recommendation: 64 MiB, 3 passes, one lane. */
export const DEFAULT_KDF: KdfParams = { memory: 65_536, iterations: 3, parallelism: 1 };

interface EncryptedFile {
  format: typeof ENCRYPTED_FORMAT;
  version: 1;
  kdf: { name: "argon2id"; salt: string } & KdfParams;
  cipher: { name: "AES-GCM"; iv: string };
  data: string;
}

export class DecryptError extends Error {
  constructor(
    readonly reason: "not-encrypted" | "wrong-password",
    message: string,
  ) {
    super(message);
    this.name = "DecryptError";
  }
}

async function deriveKey(password: string, salt: Uint8Array, kdf: KdfParams): Promise<CryptoKey> {
  const raw = await argon2id({
    password: password.normalize("NFC"),
    salt,
    memorySize: kdf.memory,
    iterations: kdf.iterations,
    parallelism: kdf.parallelism,
    hashLength: 32,
    outputType: "binary",
  });
  return crypto.subtle.importKey("raw", new Uint8Array(raw), { name: "AES-GCM" }, false, [
    "encrypt",
    "decrypt",
  ]);
}

export async function encryptPlan(
  household: Household,
  password: string,
  kdf: KdfParams = DEFAULT_KDF,
): Promise<string> {
  if (password.length < MIN_PASSWORD_LENGTH) {
    throw new RangeError(`The password needs at least ${MIN_PASSWORD_LENGTH} characters.`);
  }
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(password, salt, kdf);
  const plain = new TextEncoder().encode(planToJson(household));
  const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, plain));
  const file: EncryptedFile = {
    format: ENCRYPTED_FORMAT,
    version: 1,
    kdf: { name: "argon2id", salt: toBase64Url(salt), ...kdf },
    cipher: { name: "AES-GCM", iv: toBase64Url(iv) },
    data: toBase64Url(sealed),
  };
  return JSON.stringify(file);
}

export async function decryptPlan(text: string, password: string): Promise<Household> {
  let file: EncryptedFile;
  try {
    file = JSON.parse(text) as EncryptedFile;
  } catch {
    throw new DecryptError("not-encrypted", "The file is not an encrypted WealthLab backup.");
  }
  if (file?.format !== ENCRYPTED_FORMAT || file.kdf?.name !== "argon2id") {
    throw new DecryptError("not-encrypted", "The file is not an encrypted WealthLab backup.");
  }
  const key = await deriveKey(password, fromBase64Url(file.kdf.salt), file.kdf);
  let plain: ArrayBuffer;
  try {
    plain = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: new Uint8Array(fromBase64Url(file.cipher.iv)) },
      key,
      new Uint8Array(fromBase64Url(file.data)),
    );
  } catch {
    // GCM authenticates: a wrong password and a changed file both fail here.
    throw new DecryptError("wrong-password", "Wrong password, or the file was changed.");
  }
  return planFromJson(new TextDecoder().decode(plain));
}
