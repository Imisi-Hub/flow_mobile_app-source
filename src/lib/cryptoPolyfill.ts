/**
 * cryptoPolyfill.ts
 * React Native has no WebCrypto. Without it, Supabase's PKCE flow (email
 * links) falls back to a Math.random() code verifier and a "plain" challenge.
 * This fills in the two pieces it needs from expo-crypto's native code:
 *   crypto.getRandomValues  -- secure random verifier
 *   crypto.subtle.digest    -- SHA-256 challenge
 * Only missing members are added; a real implementation is never replaced.
 * Must be imported before @supabase/supabase-js is used (see supabase.ts).
 */
import * as ExpoCrypto from "expo-crypto";

type DigestFn = (algorithm: string | { name: string }, data: BufferSource) => Promise<ArrayBuffer>;

const ALGORITHMS: Record<string, ExpoCrypto.CryptoDigestAlgorithm> = {
  "SHA-1": ExpoCrypto.CryptoDigestAlgorithm.SHA1,
  "SHA-256": ExpoCrypto.CryptoDigestAlgorithm.SHA256,
  "SHA-384": ExpoCrypto.CryptoDigestAlgorithm.SHA384,
  "SHA-512": ExpoCrypto.CryptoDigestAlgorithm.SHA512,
};

const digest: DigestFn = (algorithm, data) => {
  const name = (typeof algorithm === "string" ? algorithm : algorithm.name).toUpperCase();
  const mapped = ALGORITHMS[name];
  if (!mapped) return Promise.reject(new Error(`Unsupported digest algorithm: ${name}`));
  return ExpoCrypto.digest(mapped, data);
};

const g = globalThis as unknown as { crypto?: Record<string, unknown> };
g.crypto ??= {};
const c = g.crypto;
c.getRandomValues ??= ExpoCrypto.getRandomValues;
if (!c.subtle) c.subtle = { digest };
else (c.subtle as Record<string, unknown>).digest ??= digest;
