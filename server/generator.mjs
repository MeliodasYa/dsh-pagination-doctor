/**
 * Zero-dependency HMAC keyset cursor, page-limit clamp, batch cap & password byte-length guard generator.
 */
function parseKv(input) {
  const out = {};
  for (const part of String(input || "").trim().split(/\s+/)) {
    const idx = part.indexOf("=");
    if (idx > 0) out[part.slice(0, idx).trim()] = part.slice(idx + 1).trim();
  }
  return out;
}

export function generate({ input = "sortField=createdAt tieBreaker=id maxLimit=100 defaultLimit=25" } = {}) {
  const kv = parseKv(input);
  const sortField = kv.sortField || "createdAt";
  const tieBreaker = kv.tieBreaker || "id";
  const maxLimit = Number(kv.maxLimit || 100);
  const defaultLimit = Number(kv.defaultLimit || 25);

  if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(sortField) || !/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(tieBreaker) || sortField === tieBreaker) {
    return { ok: false, error: "Provide distinct valid identifiers for sortField and tieBreaker." };
  }
  if (!Number.isInteger(maxLimit) || maxLimit < 1 || maxLimit > 1000 || !Number.isInteger(defaultLimit) || defaultLimit < 1 || defaultLimit > maxLimit) {
    return { ok: false, error: "Ensure 1 <= defaultLimit <= maxLimit <= 1000." };
  }

  const code = `import crypto from "node:crypto";

export const SORT_FIELD = ${JSON.stringify(sortField)};
export const TIE_BREAKER = ${JSON.stringify(tieBreaker)};
export const DEFAULT_LIMIT = ${defaultLimit};
export const MAX_LIMIT = ${maxLimit};

export function clampPageLimit(rawLimit, def = DEFAULT_LIMIT, max = MAX_LIMIT) {
  const parsed = Number.parseInt(String(rawLimit ?? def), 10);
  if (!Number.isFinite(parsed) || parsed <= 0) return def;
  return Math.min(parsed, max);
}

export function encodeKeysetCursor(row, secret) {
  if (!secret || String(secret).length < 16) throw new Error("Cursor signing secret must be at least 16 chars.");
  const s = row?.[SORT_FIELD];
  const id = row?.[TIE_BREAKER];
  if (s === undefined || id === undefined) throw new Error("Row is missing keyset sort fields.");
  const payload = Buffer.from(JSON.stringify({ s, id })).toString("base64url");
  const sig = crypto.createHmac("sha256", secret).update(payload).digest("base64url");
  return \`\${payload}.\${sig}\`;
}

export function decodeKeysetCursor(token, secret) {
  if (!token) return null;
  const parts = String(token).split(".");
  if (parts.length !== 2) throw new Error("Malformed pagination cursor.");
  const [payload, sig] = parts;
  const expected = crypto.createHmac("sha256", secret).update(payload).digest("base64url");
  const a = Buffer.from(sig, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) throw new Error("Invalid cursor signature.");
  return JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
}

export function assertBoundedBatch(items, maxBatch = MAX_LIMIT) {
  if (!Array.isArray(items)) throw new TypeError("Expected an array for batch operation.");
  if (items.length > maxBatch) throw new RangeError(\`Batch size \${items.length} exceeds limit of \${maxBatch}.\`);
  return items;
}

export function assertPasswordByteLength(password, maxBytes = 72) {
  if (typeof password !== "string" || password.length === 0) throw new TypeError("Password must be a non-empty string.");
  if (Buffer.byteLength(password, "utf8") > maxBytes) throw new RangeError(\`Password exceeds \${maxBytes} UTF-8 bytes.\`);
  return password;
}

export function buildPrismaKeysetQuery({ cursor, limit, secret }) {
  const take = clampPageLimit(limit);
  const decoded = decodeKeysetCursor(cursor, secret);
  return {
    take,
    orderBy: [{ [SORT_FIELD]: "desc" }, { [TIE_BREAKER]: "desc" }],
    ...(decoded ? { where: { OR: [{ [SORT_FIELD]: { lt: decoded.s } }, { [SORT_FIELD]: decoded.s, [TIE_BREAKER]: { lt: decoded.id } }] } } : {}),
  };
}
`;
  return { ok: true, sortField, tieBreaker, maxLimit, defaultLimit, code };
}
