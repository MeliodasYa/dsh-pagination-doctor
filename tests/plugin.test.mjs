import assert from "node:assert/strict";
import test from "node:test";
import { apply as applyPlugin } from "../index.mjs";
import { generate } from "../server/generator.mjs";
import { scanText } from "../server/scanner.mjs";

test("Catches unclamped limit, deep offset, non-deterministic orderBy, batch fan-out & hash DoS", () => {
  const dirty = `
export async function listOrders(req, res) {
  const page = Number(req.query.page || 1);
  const rows = await prisma.order.findMany({
    take: Number(req.query.limit),
    skip: (page - 1) * 50,
    orderBy: { createdAt: "desc" },
  });
  await Promise.all(req.body.ids.map((id) => fetchItem(id)));
  const digest = await bcrypt.hash(req.body.password, 12);
  return res.json({ rows, digest });
}
`;
  const rules = new Set(scanText(dirty, "src/orders.ts").map((f) => f.ruleId));
  for (const r of [
    "PAGINATION_UNCLAMPED_USER_LIMIT",
    "PAGINATION_DEEP_OFFSET_SCAN",
    "PAGINATION_NONDETERMINISTIC_ORDER",
    "BATCH_ARRAY_UNBOUNDED_FANOUT",
    "PASSWORD_HASH_UNBOUNDED_INPUT_DOS",
  ]) {
    assert.ok(rules.has(r), r);
  }
});

test("Generates keyset cursor, clamped limit, batch cap & password byte-length guard cleanly", async () => {
  assert.equal(generate({ input: "maxLimit=5000" }).ok, false);
  const res = generate({ input: "sortField=createdAt tieBreaker=id maxLimit=100 defaultLimit=25" });
  assert.equal(res.ok, true);
  assert.equal(scanText(res.code, "cursor.mjs").length, 0);

  const mod = await import("data:text/javascript," + encodeURIComponent(res.code));
  assert.equal(mod.clampPageLimit("99999"), 100);
  assert.equal(mod.clampPageLimit("-5"), 25);

  const hmacKey = "c".repeat(32);
  const token = mod.encodeKeysetCursor({ createdAt: "2026-01-01T00:00:00Z", id: 42 }, hmacKey);
  const query = mod.buildPrismaKeysetQuery({ cursor: token, limit: 500, secret: hmacKey });
  assert.equal(query.take, 100);
  assert.deepEqual(query.orderBy, [{ createdAt: "desc" }, { id: "desc" }]);
  assert.equal(query.where.OR[1].id.lt, 42);
  assert.throws(() => mod.decodeKeysetCursor(token + "tamper", hmacKey));
  assert.throws(() => mod.assertBoundedBatch(new Array(101).fill(1)));
  assert.throws(() => mod.assertPasswordByteLength("x".repeat(73)));
});

test("Cordis plugin registration enforces ownerAdmission 403/200", async () => {
  const routes = []; const tools = [];
  applyPlugin({
    inject(deps, fn) {
      if (deps.includes("tools")) fn({ tools: { register: (t) => tools.push(t) } });
      if (deps.includes("webServer")) fn({ connection: { admit: () => ({ peer: { principal: { kind: "owner" } } }) }, webServer: { register: (r) => routes.push(r) } });
    },
  });
  assert.equal(tools.length, 2);
  let status = 0;
  const res = { headersSent: false, writeHead(s) { status = s; }, end() {} };
  await routes[0].handler({ url: "/dsh-pagination-doctor/api/state", method: "GET" }, res, { principal: { kind: "guest" } });
  assert.equal(status, 403);
  await routes[0].handler({ url: "/dsh-pagination-doctor/api/state", method: "GET" }, res, { principal: { kind: "owner" } });
  assert.equal(status, 200);
});
