/**
 * dsh-pagination-doctor — Browser UI (Apple HIG Pagination Doctor Workbench, zero external deps).
 */
window.__ModuleLoader__.load({
  id: "dsh-pagination-doctor",
  factory: (require) => {
    const React = require("react");
    const { useState, useEffect, useCallback } = React;
    const h = React.createElement;

    const PANEL_ID = "dsh-pagination-doctor-panel";
    const SIDE_ID = "dsh-pagination-doctor-side";
    const API_BASE = "/dsh-pagination-doctor/api";
    const STYLE_ID = "dsh-pagination-doctor-style";

    const I18N = {
      "en": {
        "filesScanned": "Files",
        "critical": "Critical",
        "liveAlerts": "Live Alerts",
        "scanning": "Auditing...",
        "title": "Pagination Doctor",
        "subtitle": "Unclamped Limit · Deep Offset · Tie-Breaker Gap · Batch Fan-Out · Hash DoS",
        "auditTab": "Query & DoS",
        "guardTab": "Keyset Cursor Gen",
        "hits": "Query Risks",
        "scanBtn": "Audit Pagination",
        "genBtn": "Generate Cursor Guard",
        "noScan": "Click Audit Pagination to catch ?limit=999999 OOMs, drifted pages, and 1MB bcrypt DoS.",
        "cleanMsg": "Endpoints clamp limits, sort deterministically, cap batches, and bound passwords."
      },
      "zh": {
        "filesScanned": "已扫文件",
        "critical": "高危",
        "liveAlerts": "写入告警",
        "scanning": "正在审计...",
        "title": "Pagination Doctor 分页与防 DoS 诊断",
        "subtitle": "未封顶 Limit · 深分页 Offset · 排序缺 Tie-Breaker · 无界批量扇出 · 长密码哈希 DoS",
        "auditTab": "分页与 DoS 风险",
        "guardTab": "签名游标生成",
        "hits": "接口风险",
        "scanBtn": "审计分页与批量接口",
        "genBtn": "生成 Keyset 游标代码",
        "noScan": "点击「审计分页与批量接口」，抓出 ?limit=999999 拖垮数据库、翻页重复与超长密码打爆 CPU。",
        "cleanMsg": "分页上限、确定性排序、批量上限与密码字节保护均已完善！"
      }
    };

    const CSS = `
.pg-root { --pg-bg:#f5f5f7; --pg-surface:#ffffff; --pg-glass:rgba(255,255,255,0.78); --pg-fill:rgba(118,118,128,0.12); --pg-border:rgba(60,60,67,0.12); --pg-text:#1d1d1f; --pg-text-2:rgba(29,29,31,0.68); --pg-blue:#0071e3; --pg-green:#248a3d; --pg-red:#d70015; --pg-red-tint:rgba(255,59,48,0.14); --pg-font:-apple-system,BlinkMacSystemFont,"SF Pro Display","SF Pro Text","PingFang SC",sans-serif; --pg-mono:ui-monospace,"SF Mono",Menlo,Consolas,monospace; font-family:var(--pg-font); color:var(--pg-text); background:var(--pg-bg); height:100%; display:flex; flex-direction:column; overflow:hidden; -webkit-font-smoothing:antialiased; }
html.dark .pg-root,[data-theme="dark"] .pg-root,[data-color-mode="dark"] .pg-root { --pg-bg:#000000; --pg-surface:#1c1c1e; --pg-glass:rgba(28,28,30,0.78); --pg-fill:rgba(118,118,128,0.24); --pg-border:rgba(255,255,255,0.12); --pg-text:#f5f5f7; --pg-text-2:rgba(245,245,247,0.70); --pg-blue:#0a84ff; --pg-green:#30d158; --pg-red:#ff453a; --pg-red-tint:rgba(255,69,58,0.18); }
@media (prefers-color-scheme:dark) { .pg-root { --pg-bg:#000000; --pg-surface:#1c1c1e; --pg-glass:rgba(28,28,30,0.78); --pg-fill:rgba(118,118,128,0.24); --pg-border:rgba(255,255,255,0.12); --pg-text:#f5f5f7; --pg-text-2:rgba(245,245,247,0.70); --pg-blue:#0a84ff; --pg-green:#30d158; --pg-red:#ff453a; --pg-red-tint:rgba(255,69,58,0.18); } }
.pg-num { font-variant-numeric:tabular-nums; }
.pg-bar { display:flex; align-items:center; justify-content:space-between; gap:10px; padding:12px 16px; background:var(--pg-glass); backdrop-filter:blur(20px) saturate(180%); border-bottom:1px solid var(--pg-border); flex-wrap:wrap; }
.pg-seg { display:inline-flex; padding:2px; gap:2px; background:var(--pg-fill); border-radius:10px; }
.pg-seg button { border:0; background:transparent; color:var(--pg-text-2); font-size:12px; font-weight:500; padding:4px 10px; border-radius:8px; cursor:pointer; }
.pg-seg button[aria-selected="true"] { background:var(--pg-surface); color:var(--pg-text); box-shadow:0 1px 3px rgba(0,0,0,0.12); }
.pg-btn { border:0; border-radius:9999px; font-size:12px; font-weight:500; padding:6px 13px; cursor:pointer; background:var(--pg-fill); color:var(--pg-text); }
.pg-btn-primary { background:var(--pg-blue); color:#fff; }
.pg-body { flex:1; overflow-y:auto; padding:14px 16px; display:flex; flex-direction:column; gap:12px; }
.pg-bento { display:grid; grid-template-columns:repeat(auto-fit,minmax(135px,1fr)); gap:10px; }
.pg-card { background:var(--pg-surface); border:1px solid var(--pg-border); border-radius:14px; padding:13px 15px; }
.pg-kpi-label { font-size:11px; color:var(--pg-text-2); font-weight:500; }
.pg-kpi-val { font-size:21px; font-weight:600; letter-spacing:-0.025em; margin-top:3px; }
.pg-pill { display:inline-flex; align-items:center; gap:6px; padding:3px 9px; border-radius:9999px; font-size:11px; font-weight:600; border:1px solid var(--pg-border); background:var(--pg-fill); cursor:pointer; }
.pg-badge { display:inline-flex; align-items:center; padding:2px 8px; border-radius:9999px; font-size:11px; font-weight:600; }
.pg-area { width:100%; min-height:110px; box-sizing:border-box; background:var(--pg-fill); border:1px solid transparent; border-radius:10px; padding:9px 11px; color:var(--pg-text); font-family:var(--pg-mono); font-size:12px; outline:none; resize:vertical; }
`;

    function ensureStyle() { if (typeof document !== "undefined" && !document.getElementById(STYLE_ID)) { const el = document.createElement("style"); el.id = STYLE_ID; el.textContent = CSS; document.head.appendChild(el); } }
    function GlyphIcon({ size = 18 }) {
      return h("svg", { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.75, strokeLinecap: "round", strokeLinejoin: "round" },
        h("path", { d: "M4 6L15 6M4 12L15 12M4 18L11 18M17 10L20 12L17 14" })
      );
    }
    async function apiFetch(route, opts = {}) { const res = await fetch(`${API_BASE}${route}`, { headers: { "Content-Type": "application/json", ...(opts.headers || {}) }, ...opts }); return res.json(); }
    class ErrorBoundary extends React.Component {
      constructor(props) { super(props); this.state = { error: null }; }
      static getDerivedStateFromError(error) { return { error }; }
      render() { return this.state.error ? h("div", { className: "pg-root", style: { padding: 16 } }, String(this.state.error.message || this.state.error)) : this.props.children; }
    }

    function MainPanel({ defaultLang = "zh" }) {
      const [lang, setLang] = useState(defaultLang);
      const t = I18N[lang] || I18N.en;
      const [tab, setTab] = useState("audit");
      const [state, setState] = useState(null);
      const [scan, setScan] = useState(null);
      const [ifaceIn, setIfaceIn] = useState("sortField=createdAt tieBreaker=id maxLimit=100 defaultLimit=25");
      const [gRes, setGRes] = useState(null);
      const [busy, setBusy] = useState(false);

      useEffect(() => { ensureStyle(); }, []);
      const refresh = useCallback(async () => { try { const r = await apiFetch("/state"); if (r?.ok) { setState(r); if (r.lastScan) setScan(r.lastScan); } } catch {} }, []);
      useEffect(() => { refresh(); }, [refresh]);

      async function runScan() { setBusy(true); try { const r = await apiFetch("/scan", { method: "POST", body: JSON.stringify({}) }); if (r?.ok) setScan(r); } finally { setBusy(false); } }
      async function genGuard() { setBusy(true); try { setGRes(await apiFetch("/generate", { method: "POST", body: JSON.stringify({ input: ifaceIn }) })); } finally { setBusy(false); } }

      return h("div", { className: "pg-root" },
        h("div", { className: "pg-bar" },
          h("div", { style: { display: "flex", alignItems: "center", gap: 10 } }, h(GlyphIcon, { size: 19 }),
            h("div", null, h("div", { style: { fontSize: 14, fontWeight: 600, letterSpacing: "-0.02em" } }, t.title), h("div", { style: { fontSize: 11, color: "var(--pg-text-2)" } }, t.subtitle))
          ),
          h("div", { style: { display: "flex", alignItems: "center", gap: 8 } },
            h("div", { className: "pg-seg" },
              h("button", { "aria-selected": tab === "audit", onClick: () => setTab("audit") }, t.auditTab),
              h("button", { "aria-selected": tab === "guard", onClick: () => setTab("guard") }, t.guardTab)
            ),
            h("button", { className: "pg-btn", onClick: () => setLang(lang === "zh" ? "en" : "zh") }, lang === "zh" ? "EN" : "中文"),
            h("button", { className: "pg-btn pg-btn-primary", disabled: busy, onClick: runScan }, busy ? t.scanning : t.scanBtn)
          )
        ),
        h("div", { className: "pg-body" },
          h("div", { className: "pg-bento pg-num" },
            h("div", { className: "pg-card" }, h("div", { className: "pg-kpi-label" }, t.filesScanned), h("div", { className: "pg-kpi-val" }, scan?.filesScanned ?? 0)),
            h("div", { className: "pg-card" }, h("div", { className: "pg-kpi-label" }, t.hits), h("div", { className: "pg-kpi-val", style: { color: (scan?.totalFindings || 0) > 0 ? "var(--pg-red)" : "var(--pg-green)" } }, scan?.totalFindings ?? 0)),
            h("div", { className: "pg-card" }, h("div", { className: "pg-kpi-label" }, t.critical), h("div", { className: "pg-kpi-val", style: { color: (scan?.criticalCount || 0) > 0 ? "var(--pg-red)" : "var(--pg-text)" } }, scan?.criticalCount ?? 0)),
            h("div", { className: "pg-card" }, h("div", { className: "pg-kpi-label" }, t.liveAlerts), h("div", { className: "pg-kpi-val" }, state?.liveAlerts?.length ?? 0))
          ),
          tab === "audit" && (!scan ? h("div", { className: "pg-card", style: { color: "var(--pg-text-2)", fontSize: 13 } }, t.noScan)
            : scan.totalFindings === 0 ? h("div", { className: "pg-card", style: { color: "var(--pg-green)", fontSize: 13, fontWeight: 500 } }, t.cleanMsg)
            : h("div", { style: { display: "flex", flexDirection: "column", gap: 8 } },
                ...scan.findings.slice(0, 60).map((f, idx) => h("div", { key: idx, className: "pg-card" },
                  h("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center" } },
                    h("span", { style: { fontFamily: "var(--pg-mono)", fontWeight: 600, fontSize: 12.5 } }, `${f.file}:${f.line}:${f.column}`),
                    h("span", { className: "pg-badge", style: { background: "var(--pg-red-tint)", color: "var(--pg-red)" } }, `${f.severity} · ${f.ruleId}`)
                  ),
                  h("div", { style: { fontSize: 12, color: "var(--pg-text-2)", marginTop: 4 } }, f.message),
                  h("div", { style: { fontSize: 11.5, color: "var(--pg-green)", marginTop: 4 } }, f.fixHint)
                )))),
          tab === "guard" && h("div", { className: "pg-card", style: { display: "flex", flexDirection: "column", gap: 10 } },
            h("textarea", { className: "pg-area", value: ifaceIn, onChange: (e) => setIfaceIn(e.target.value) }),
            h("div", null, h("button", { className: "pg-btn pg-btn-primary", disabled: busy, onClick: genGuard }, t.genBtn)),
            gRes && h("pre", { style: { fontFamily: "var(--pg-mono)", fontSize: 11.5, background: "var(--pg-fill)", padding: "8px 10px", borderRadius: 10, margin: 0, overflowX: "auto" } }, gRes.code || JSON.stringify(gRes, null, 2))
          )
        )
      );
    }

    function HeaderPill({ onClick }) {
      const [scan, setScan] = useState(null);
      useEffect(() => { ensureStyle(); let a = true; const l = async () => { try { const r = await apiFetch("/state"); if (a && r?.ok) setScan(r.lastScan); } catch {} }; l(); const t = setInterval(l, 15000); return () => { a = false; clearInterval(t); }; }, []);
      const c = scan?.totalFindings ?? 0;
      return h("button", { className: "pg-pill pg-num", onClick, title: "Open Pagination Doctor" },
        h("span", { style: { width: 7, height: 7, borderRadius: "50%", background: !scan ? "#8e8e93" : c > 0 ? "#ff3b30" : "#34c759", display: "inline-block" } }),
        h("span", null, scan ? `PAGE · ${c} risks` : "PAGE · Ready")
      );
    }

    function apply(ctx) {
      const lang = String(ctx?.locale?.current || (typeof navigator !== "undefined" ? navigator.language : "zh")).toLowerCase().startsWith("zh") ? "zh" : "en";
      const wrap = () => () => h(ErrorBoundary, null, h(MainPanel, { defaultLang: lang }));
      try {
        ctx.slots?.inject?.("main", function* () { yield ctx.slots.register({ name: "main", key: PANEL_ID }, wrap()); });
        ctx.slots?.inject?.("sidebar.panellist", () => ctx.slots.register({ name: "sidebar.panellist", id: PANEL_ID, order: 95, label: () => "Pagination Doctor" }, () => h(GlyphIcon, { size: 18 })));
      } catch {}
      try {
        ctx.effect?.(() => ctx.sidebarRightTabs?.register?.({
          id: SIDE_ID, kind: SIDE_ID, priority: "extension", title: () => "Pagination Doctor",
          guide: [{ id: "pgguide", order: 85, title: () => "Pagination Doctor", description: () => "Keyset Pagination & Batch DoS Auditor" }],
        }), "dsh-pagination-doctor: side tab");
        ctx.slots?.inject?.("sidebar.right.pane.tab", () => ctx.slots.register({ name: "sidebar.right.pane.tab", key: SIDE_ID }, wrap()));
        ctx.slots?.inject?.("conversation.session.header.utilities", () => ctx.slots.register({ name: "conversation.session.header.utilities", id: "dsh-pagination-doctor-hdr", order: 67 }, () =>
          h(HeaderPill, { onClick: () => ctx.sidebarRight?.open?.({ kind: SIDE_ID }) || ctx.layout?.openPanel?.(PANEL_ID) })
        ));
      } catch {}
    }

    return { apply, inject: ["slots", "locale", "sidebarRightTabs", "sidebarRight", "layout"] };
  },
});
