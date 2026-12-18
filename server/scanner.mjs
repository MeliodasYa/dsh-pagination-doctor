/**
 * Pagination clamp, deep offset, tie-breaker, batch fan-out & password-hash DoS scanner (zero deps).
 */
import path from "node:path";

const EXTS = new Set([".js", ".mjs", ".cjs", ".jsx", ".ts", ".tsx", ".mts", ".cts", ".py", ".sql"]);

export function isEligibleFile(filePath) {
  const norm = String(filePath || "").toLowerCase();
  if (norm.endsWith(".d.ts") || norm.endsWith(".min.js")) return false;
  return EXTS.has(path.extname(norm));
}

function codeLines(text, ext) {
  let src = String(text || "");
  if (ext !== ".py" && ext !== ".sql") src = src.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " "));
  return src.split(/\r?\n/).map((line) => (ext === ".py" ? line.replace(/(^|\s)#.*$/, "$1") : ext === ".sql" ? line.replace(/--.*$/, "") : line.replace(/(^|[^:"'`\\])\/\/.*$/, "$1")));
}

export function scanText(rawText, fileLabel = "src/orders.ts") {
  const ext = path.extname(String(fileLabel).toLowerCase());
  const rawLines = String(rawText || "").split(/\r?\n/);
  const lines = codeLines(rawText, ext);
  const findings = [];
  const push = (ruleId, severity, i, col, message, fixHint) => {
    findings.push({ ruleId, severity, file: fileLabel, line: i + 1, column: Math.max(1, col + 1), snippet: String(rawLines[i] || "").trim().slice(0, 140), message, fixHint });
  };
  const win = (a, b) => lines.slice(Math.max(0, a), Math.min(lines.length, b + 1)).join("\n");

  for (let i = 0; i < lines.length; i += 1) {
    const code = lines[i];
    if (!code.trim()) continue;

    // 1. PAGINATION_UNCLAMPED_USER_LIMIT
    const limM = /(?:take\s*:\s*|\.limit\s*\(\s*)(?:Number|parseInt|int|\+)?\s*\(?\s*(?:req|request)\.(?:query|args|body)\b|\bLIMIT\s+\$\{/.exec(code);
    if (limM && !/\b(?:Math\.min|min|clampPageLimit)\s*\(/.test(win(i - 3, i))) {
      push("PAGINATION_UNCLAMPED_USER_LIMIT", "HIGH", i, limM.index,
        "Client-supplied `limit`/`take` enters the database query unclamped (`?limit=9999999` causes DB full-scan and server OOM).",
        "Clamp page size with `clampPageLimit(req.query.limit, defaultLimit, maxLimit)`.");
    }

    // 2. PAGINATION_DEEP_OFFSET_SCAN
    const offM = /\bskip\s*:\s*\(?\s*(?:page\b|Number\s*\(\s*req\.query\.page)|\bOFFSET\s+\$\{/.exec(code);
    if (offM && !/\b(?:MAX_OFFSET|Math\.min|clampOffset)\b/.test(win(i - 4, i + 1))) {
      push("PAGINATION_DEEP_OFFSET_SCAN", "MEDIUM", i, offM.index,
        "Unbounded `skip`/`OFFSET` forces the database to scan and discard millions of rows on deep pages.",
        "Switch to keyset cursor pagination or cap maximum reachable offset.");
    }

    // 3. PAGINATION_NONDETERMINISTIC_ORDER
    const ordM = /\borderBy\s*:\s*\{\s*(?:createdAt|updatedAt|created_at|updated_at|timestamp|score)\s*:\s*["'](?:asc|desc)["']\s*\}/.exec(code);
    if (ordM && /\b(?:take|skip|cursor)\b/.test(win(i - 6, i + 6))) {
      push("PAGINATION_NONDETERMINISTIC_ORDER", "MEDIUM", i, ordM.index,
        "Paginating on a non-unique timestamp/score `orderBy` without a unique tie-breaker causes duplicate or skipped rows across pages.",
        "Append a unique secondary sort column, e.g. `orderBy: [{ createdAt: 'desc' }, { id: 'desc' }]`.");
    }

    // 4. BATCH_ARRAY_UNBOUNDED_FANOUT
    const batchM = /\b(?:req\.body|request\.json)\.(?:ids|items|records|keys|emails)\.(?:map|forEach)\s*\(|\{\s*in\s*:\s*req\.body\.\w+\s*\}/.exec(code);
    if (batchM && !/\b(?:MAX_BATCH|assertBoundedBatch)\b|\.length\s*(?:>|<|>=|<=)/.test(win(i - 5, i))) {
      push("BATCH_ARRAY_UNBOUNDED_FANOUT", "HIGH", i, batchM.index,
        "Unbounded `req.body` batch array triggers unbounded `IN (...)` clauses or parallel promise fan-outs.",
        "Enforce a strict `MAX_BATCH` upper bound via `assertBoundedBatch()` before iterating.");
    }

    // 5. PASSWORD_HASH_UNBOUNDED_INPUT_DOS
    const pwM = /\b(?:bcrypt|bcryptjs|argon2|pbkdf2|pbkdf2Sync)\.(?:hash|hashSync|compare|compareSync|verify)\s*\(\s*(?:req\.body\.\w+|request\.json\.\w+|password\b)/.exec(code);
    if (pwM && !/\b(?:byteLength|assertPasswordByteLength)\b|\.length\s*(?:>|<|>=|<=)/.test(win(i - 6, i))) {
      push("PASSWORD_HASH_UNBOUNDED_INPUT_DOS", "HIGH", i, pwM.index,
        "Passing unbounded user password strings directly to bcrypt/argon2/PBKDF2 enables CPU exhaustion (or silent 72-byte bcrypt truncation).",
        "Validate `Buffer.byteLength(password, 'utf8') <= 72` via `assertPasswordByteLength()` prior to hashing.");
    }
  }

  return findings;
}
