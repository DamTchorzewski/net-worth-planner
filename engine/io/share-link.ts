import type { Household } from "../model/household";
import { fromBase64Url, planFromJson, planToJson, toBase64Url } from "./plan-file";

/**
 * A plan in a link: the plan file, deflated and base64url-encoded after `#plan=`. The part after `#`
 * never leaves the browser (it is not sent with the request), so the server never sees the plan;
 * anyone who has the link can read it.
 */
export const SHARE_KEY = "plan";

async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream) {
  const out = new Blob([bytes as BlobPart]).stream().pipeThrough(stream);
  return new Uint8Array(await new Response(out).arrayBuffer());
}

/** A household for sharing: snapshots and exchange-rate history stay at home. */
export function forSharing(h: Household): Household {
  return { ...h, snapshots: [] };
}

export async function shareFragment(household: Household): Promise<string> {
  const json = new TextEncoder().encode(planToJson(forSharing(household), new Date(0)));
  return `${SHARE_KEY}=${toBase64Url(await pipe(json, new CompressionStream("deflate-raw")))}`;
}

/** Reads `#plan=…` (with or without the `#`); null when the fragment carries no plan. */
export async function planFromFragment(fragment: string): Promise<Household | null> {
  const params = new URLSearchParams(fragment.replace(/^#/, ""));
  const value = params.get(SHARE_KEY);
  if (!value) return null;
  const json = await pipe(fromBase64Url(value), new DecompressionStream("deflate-raw"));
  return planFromJson(new TextDecoder().decode(json));
}
