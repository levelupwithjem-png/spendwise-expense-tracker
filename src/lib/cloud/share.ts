/**
 * Self-contained share links.
 *
 * The app has no server, so a share link carries its own data in the URL
 * fragment (the part after `#`, which browsers never send to a server):
 *
 *   /view/#v1.<flags>.<base64url payload>
 *
 * flags: "z" = deflate-compressed, "p" = AES-GCM encrypted with a password
 * (PBKDF2-SHA256, 150k iterations). Expiry is stored in the payload and
 * enforced by the viewer.
 */
import { monthlyTotals, sum, totalsByCategory } from "../analytics";
import { CATEGORIES, type Category, type Expense } from "../types";
import { buildDigest } from "./insights";

export interface SharePayload {
  v: 1;
  title: string;
  note?: string;
  createdAt: string;
  expiresAt: string | null;
  scope: string;
  total: number;
  count: number;
  categories: [Category, number, number][]; // category, total, count
  months: [string, number][];
  insights: string[];
  /** Present for "full detail" links: [date, amount, categoryIndex, description]. */
  items?: [string, number, number, string][];
}

export function buildPayload(
  expenses: Expense[],
  opts: { title: string; note?: string; scope: string; expiresAt: string | null; full: boolean },
): SharePayload {
  const latest = expenses.reduce((m, e) => (e.date > m ? e.date : m), "");
  const ref = latest ? new Date(`${latest}T12:00:00`) : new Date();
  return {
    v: 1,
    title: opts.title,
    note: opts.note || undefined,
    createdAt: new Date().toISOString(),
    expiresAt: opts.expiresAt,
    scope: opts.scope,
    total: sum(expenses),
    count: expenses.length,
    categories: totalsByCategory(expenses).map((c) => [c.category, Math.round(c.total * 100) / 100, c.count]),
    months: monthlyTotals(expenses, 6, ref).map((m) => [m.month, Math.round(m.total * 100) / 100]),
    insights: buildDigest(expenses).insights.slice(0, 4),
    items: opts.full
      ? expenses.map((e) => [e.date, e.amount, CATEGORIES.indexOf(e.category), e.description])
      : undefined,
  };
}

const enc = new TextEncoder();
const dec = new TextDecoder();

function toB64Url(bytes: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromB64Url(s: string): Uint8Array {
  const b64 = s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4);
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const out = new Blob([bytes as BlobPart]).stream().pipeThrough(stream);
  return new Uint8Array(await new Response(out).arrayBuffer());
}

async function deriveKey(password: string, salt: Uint8Array) {
  const base = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt: salt as BufferSource, iterations: 150_000, hash: "SHA-256" },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

export async function encodeShare(payload: SharePayload, password?: string): Promise<string> {
  let bytes: Uint8Array = enc.encode(JSON.stringify(payload));
  let flags = "";
  if (typeof CompressionStream !== "undefined") {
    bytes = await pipe(bytes, new CompressionStream("deflate-raw"));
    flags += "z";
  }
  if (password) {
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const key = await deriveKey(password, salt);
    const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, bytes as BufferSource));
    bytes = new Uint8Array([...salt, ...iv, ...cipher]);
    flags += "p";
  }
  return `v1.${flags || "-"}.${toB64Url(bytes)}`;
}

export function parseShareHash(hash: string): { flags: string; data: string } | null {
  const m = /^#?v1\.([a-z-]+)\.([A-Za-z0-9_-]+)$/.exec(hash.trim());
  return m ? { flags: m[1], data: m[2] } : null;
}

export class WrongPasswordError extends Error {}

export async function decodeShare(token: { flags: string; data: string }, password?: string): Promise<SharePayload> {
  let bytes = fromB64Url(token.data);
  if (token.flags.includes("p")) {
    if (!password) throw new WrongPasswordError("Password required");
    const salt = bytes.slice(0, 16);
    const iv = bytes.slice(16, 28);
    try {
      const key = await deriveKey(password, salt);
      bytes = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, bytes.slice(28)));
    } catch {
      throw new WrongPasswordError("That password isn't right.");
    }
  }
  if (token.flags.includes("z")) bytes = await pipe(bytes, new DecompressionStream("deflate-raw"));
  const payload = JSON.parse(dec.decode(bytes)) as SharePayload;
  if (payload.v !== 1) throw new Error("This link was made by a newer version of Spendwise.");
  return payload;
}

export function shareBaseUrl(): string {
  const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
  return `${window.location.origin}${base}/view/`;
}

/** QR codes hold about 2,900 bytes at low error correction; stay well under it. */
export const QR_MAX_URL = 2200;
