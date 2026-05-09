import { useState, useEffect, useCallback } from "react";

// ─── Profile ────────────────────────────────────────────────────────────────
const PROFILE = {
  name: "Sheldon",
  location: "Nairobi, Kenya",
  university: "University of Nairobi",
  course: "BSc Microprocessor Technology & Instrumentation",
  community: "Gearbox Academy",
  skills: ["Embedded Systems", "C / ARM Cortex-M", "RTOS", "Rust", "JavaScript", "Python", "Web Dev", "AI/ML tooling"],
};

const AUTO_SWEEPS = [
  { id: "events",      label: "Events",      icon: "⬡", color: "#4ade80", query: "Kenya tech AI hackathon summit conference Nairobi 2026" },
  { id: "grants",      label: "Grants",      icon: "◈", color: "#a78bfa", query: "Kenya student innovation grants competitions funding 2026" },
  { id: "internships", label: "Internships", icon: "◎", color: "#38bdf8", query: "embedded systems software engineering internship Nairobi Kenya 2026" },
  { id: "community",   label: "Community",   icon: "◫", color: "#fb923c", query: "Google Developer Group IEEE Kenya Gearbox Nairobi meetup 2026" },
  { id: "global",      label: "Global",      icon: "◉", color: "#f472b6", query: "open call fellowship program Africa tech student 2026 applications" },
];

const SYSTEM_PROMPT = `You are a proactive opportunity intelligence engine for ${PROFILE.name}, a student at ${PROFILE.university} in ${PROFILE.location}.
Profile: ${PROFILE.course}, part of ${PROFILE.community}. Skills: ${PROFILE.skills.join(", ")}.

Surface opportunities he would GENUINELY care about — including ones he would NOT have thought to search for: fellowships, grants, remote contracts, obscure competitions, embassy programs, open-source bounties, African tech initiatives.

Return a JSON array only. Each object:
{
  "title": "concise name",
  "type": "Event | Grant | Internship | Fellowship | Competition | Community | Contract",
  "date": "specific date/deadline or null",
  "location": "city or Remote or Online",
  "why_it_matters": "one sharp sentence specific to Sheldon's trajectory",
  "action": "exact next step",
  "urgency": "high | medium | low",
  "link": "URL or null",
  "surprise_factor": true or false
}
Return ONLY valid JSON array. No markdown, no preamble.`;

// ─── API ─────────────────────────────────────────────────────────────────────
const callAPI = async (query) => {
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
  "Content-Type": "application/json",
  "x-api-key": import.meta.env.VITE_API_KEY,
  "anthropic-version": "2023-06-01",
  "anthropic-dangerous-direct-browser-access": "true",
},
    body: JSON.stringify({
      model: "claude-sonnet-4-20250514",
      max_tokens: 1000,
      system: SYSTEM_PROMPT,
      messages: [{ role: "user", content: `Find opportunities: ${query}` }],
      mcp_servers: [{ type: "url", url: "https://mcp.exa.ai/mcp", name: "exa" }],
    }),
  });
  const data = await res.json();
  let raw = data.content.filter(b => b.type === "text").map(b => b.text).join("");
  raw = raw.replace(/```json|```/g, "").trim();
  return JSON.parse(raw);
};

// ─── Persistence ─────────────────────────────────────────────────────────────
const LS = { results: "radar_results_v1", swept: "radar_swept_v1", saved: "radar_saved_v1", dismissed: "radar_dismissed_v1" };
const lsGet = (k, fb) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : fb; } catch { return fb; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

const uid = (r) => `${r._sid}-${r.title}`.replace(/\s+/g, "-").toLowerCase().slice(0, 80);

const urgencyStyle = {
  high:   { bg: "rgba(74,222,128,0.07)",  border: "rgba(74,222,128,0.2)",  text: "#4ade80" },
  medium: { bg: "rgba(250,204,21,0.06)",  border: "rgba(250,204,21,0.18)", text: "#facc15" },
  low:    { bg: "rgba(100,116,139,0.05)", border: "rgba(100,116,139,0.1)", text: "#475569" },
};

const timeAgo = (ts) => {
  if (!ts) return null;
  const m = Math.floor((Date.now() - ts) / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  return h < 24 ? `${h}h ago` : `${Math.floor(h / 24)}d ago`;
};

// ─── App ─────────────────────────────────────────────────────────────────────
export default function App() {
  const [sweepState, setSweepState]     = useState({});
  const [allResults, setAllResults]     = useState(() => lsGet(LS.results, []));
  const [activeFilter, setActiveFilter] = useState("all");
  const [view, setView]                 = useState("feed");
  const [searchQuery, setSearchQuery]   = useState("");
  const [searchResults, setSearchResults] = useState(null);
  const [searchLoading, setSearchLoading] = useState(false);
  const [lastSwept, setLastSwept]       = useState(() => lsGet(LS.swept, null));
  const [savedIds, setSavedIds]         = useState(() => new Set(lsGet(LS.saved, [])));
  const [dismissedIds, setDismissedIds] = useState(() => new Set(lsGet(LS.dismissed, [])));
  const [toast, setToast]               = useState(null);

  useEffect(() => { lsSet(LS.results, allResults); }, [allResults]);
  useEffect(() => { lsSet(LS.saved, [...savedIds]); }, [savedIds]);
  useEffect(() => { lsSet(LS.dismissed, [...dismissedIds]); }, [dismissedIds]);

  const showToast = (msg) => { setToast(msg); setTimeout(() => setToast(null), 2500); };

  // ── Sweep ─────────────────────────────────────────────────────────────────
  const runSweep = useCallback(async (sweep) => {
    setSweepState(prev => ({ ...prev, [sweep.id]: { status: "loading" } }));
    try {
      const results = await callAPI(sweep.query);
      const tagged = results.map(r => ({ ...r, _sid: sweep.id, _color: sweep.color, _label: sweep.label, _ts: Date.now() }));
      setSweepState(prev => ({ ...prev, [sweep.id]: { status: "done", count: tagged.length } }));
      setAllResults(prev => {
        const next = [...prev.filter(r => r._sid !== sweep.id), ...tagged];
        lsSet(LS.results, next);
        return next;
      });
    } catch {
      setSweepState(prev => ({ ...prev, [sweep.id]: { status: "error" } }));
    }
  }, []);

  const refresh = useCallback(() => {
    const now = Date.now();
    setLastSwept(now);
    lsSet(LS.swept, now);
    AUTO_SWEEPS.forEach(s => runSweep(s));
  }, [runSweep]);

  useEffect(() => {
    const stale = !lastSwept || Date.now() - lastSwept > 4 * 60 * 60 * 1000;
    if (stale) refresh();
  }, []);

  // ── Search ────────────────────────────────────────────────────────────────
  const handleSearch = async (e) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setView("search");
    setSearchLoading(true);
    setSearchResults(null);
    try {
      const results = await callAPI(searchQuery);
      setSearchResults(results.map(r => ({ ...r, _sid: "search", _color: "#4ade80", _label: "Search", _ts: Date.now() })));
    } catch { setSearchResults([]); }
    finally { setSearchLoading(false); }
  };

  // ── Card actions ──────────────────────────────────────────────────────────
  const toggleSave = (r) => {
    const id = uid(r);
    setSavedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) { next.delete(id); showToast("Removed from saved"); }
      else { next.add(id); showToast("Saved ✓"); }
      return next;
    });
  };

  const dismiss = (r) => {
    setDismissedIds(prev => { const next = new Set(prev); next.add(uid(r)); return next; });
    showToast("Dismissed");
  };

  const share = async (r) => {
    const text = `${r.title}\n📍 ${r.location || "—"} · ${r.date || "Ongoing"}\n→ ${r.action}${r.link ? `\n${r.link}` : ""}`;
    if (navigator.share) {
      try { await navigator.share({ title: r.title, text, url: r.link || window.location.href }); } catch {}
    } else {
      navigator.clipboard?.writeText(text);
      showToast("Copied to clipboard");
    }
  };

  // ── Derived ───────────────────────────────────────────────────────────────
  const visible     = (list) => list.filter(r => !dismissedIds.has(uid(r)));
  const liveFeed    = visible(allResults);
  const savedList   = visible(allResults.filter(r => savedIds.has(uid(r))));
  const displayRaw  = view === "search" ? (searchResults || []) : view === "saved" ? savedList : liveFeed;
  const filtered    = activeFilter === "all" ? displayRaw : displayRaw.filter(r => r._sid === activeFilter);
  const surprises   = liveFeed.filter(r => r.surprise_factor);
  const highCount   = liveFeed.filter(r => r.urgency === "high").length;
  const loadingCount = Object.values(sweepState).filter(s => s.status === "loading").length;
  const doneCount   = Object.values(sweepState).filter(s => s.status === "done").length;

  return (
    <div style={{ fontFamily: "'IBM Plex Mono',monospace", background: "#07090d", minHeight: "100vh", color: "#e2e8f0", paddingBottom: "72px" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@300;400;500;600&family=IBM+Plex+Sans:ital,wght@0,300;0,400;0,500;1,300&display=swap');
        *{box-sizing:border-box;margin:0;padding:0}
        html,body,#root{height:100%}
        ::-webkit-scrollbar{width:3px}::-webkit-scrollbar-thumb{background:#1e293b}
        .chip{display:inline-flex;align-items:center;gap:5px;padding:8px 13px;border-radius:2px;font-size:10px;cursor:pointer;transition:all .15s;border:1px solid #131c28;font-family:'IBM Plex Mono',monospace;letter-spacing:.06em;white-space:nowrap;color:#2d4558;background:transparent;-webkit-tap-highlight-color:transparent;user-select:none}
        .chip:active{opacity:.7}
        .chip.on{border-color:var(--cc)!important;color:var(--cc)!important;background:color-mix(in srgb,var(--cc) 8%,transparent)!important}
        .card{background:#0b0f17;border:1px solid #131c28;border-radius:3px;padding:16px 18px;transition:border-color .2s;position:relative;overflow:hidden;animation:fi .35s ease forwards;opacity:0}
        .card:hover{border-color:#1e2d3d}
        @keyframes fi{to{opacity:1}}
        .si{background:#0b0f17;border:1px solid #131c28;border-radius:3px;padding:12px 14px;flex:1;min-width:75px}
        .search-input{flex:1;background:#0b0f17;border:1px solid #131c28;color:#e2e8f0;padding:11px 14px;font-family:'IBM Plex Mono',monospace;font-size:13px;outline:none;border-radius:2px;transition:border-color .2s;min-width:0}
        .search-input:focus{border-color:#4ade80}
        .search-input::placeholder{color:#1e2d3d}
        .sbtn{background:rgba(74,222,128,.07);border:1px solid rgba(74,222,128,.2);color:#4ade80;padding:11px 18px;cursor:pointer;font-family:'IBM Plex Mono',monospace;font-size:12px;border-radius:2px;transition:all .15s;white-space:nowrap;-webkit-tap-highlight-color:transparent}
        .sbtn:active{background:rgba(74,222,128,.18)}
        .ibtn{background:transparent;border:1px solid #131c28;color:#2d4558;padding:6px 11px;cursor:pointer;font-family:'IBM Plex Mono',monospace;font-size:10px;border-radius:2px;transition:all .15s;-webkit-tap-highlight-color:transparent;white-space:nowrap}
        .ibtn:hover{border-color:#2d4558;color:#64748b}
        .ibtn:active{opacity:.7}
        .ibtn.sv{border-color:rgba(250,204,21,.3);color:#facc15;background:rgba(250,204,21,.05)}
        .blink{animation:bl 1s ease-in-out infinite}
        @keyframes bl{0%,100%{opacity:1}50%{opacity:.2}}
        .spin{animation:sp 1.2s linear infinite;display:inline-block}
        @keyframes sp{to{transform:rotate(360deg)}}
        .skel{background:#0f1520;border-radius:2px;animation:sk 1.5s ease infinite}
        @keyframes sk{0%,100%{opacity:.3}50%{opacity:.6}}
        .sur{display:inline-flex;align-items:center;gap:4px;font-size:9px;padding:2px 7px;border-radius:1px;background:rgba(192,132,252,.08);border:1px solid rgba(192,132,252,.2);color:#c084fc;letter-spacing:.07em;text-transform:uppercase}
        .bnav{position:fixed;bottom:0;left:0;right:0;background:#07090d;border-top:1px solid #0d1520;display:flex;z-index:20;padding-bottom:env(safe-area-inset-bottom)}
        .nbtn{flex:1;display:flex;flex-direction:column;align-items:center;gap:3px;padding:10px 0;cursor:pointer;border:none;background:transparent;color:#2d4558;font-family:'IBM Plex Mono',monospace;font-size:9px;letter-spacing:.06em;transition:color .15s;-webkit-tap-highlight-color:transparent;user-select:none}
        .nbtn.on{color:#4ade80}
        .nbtn .ni{font-size:18px;line-height:1}
        .toast{position:fixed;bottom:80px;left:50%;transform:translateX(-50%);background:#0f1520;border:1px solid #1e293b;color:#94a3b8;padding:8px 18px;border-radius:2px;font-size:11px;letter-spacing:.06em;z-index:30;animation:tin .2s ease;white-space:nowrap;pointer-events:none}
        @keyframes tin{from{opacity:0;transform:translateX(-50%) translateY(8px)}to{opacity:1;transform:translateX(-50%) translateY(0)}}
        .chips-row{display:flex;gap:6px;overflow-x:auto;padding-bottom:4px;scrollbar-width:none}
        .chips-row::-webkit-scrollbar{display:none}
      `}</style>

      {/* ─ Header ─ */}
      <div style={{borderBottom:"1px solid #0d1520",padding:"13px 16px",display:"flex",alignItems:"center",justifyContent:"space-between",position:"sticky",top:0,background:"#07090d",zIndex:10}}>
        <div>
          <div style={{display:"flex",alignItems:"center",gap:"8px"}}>
            <span style={{color:"#4ade80",fontSize:"9px",letterSpacing:".2em"}}>RADAR//</span>
            <span style={{fontSize:"13px",fontWeight:600,color:"#f1f5f9"}}>SHELDON'S INTEL</span>
          </div>
          <div style={{fontSize:"9px",marginTop:"3px"}}>
            {loadingCount > 0
              ? <span style={{color:"#4ade80"}}><span className="blink">◉</span> scanning {loadingCount} channel{loadingCount>1?"s":""}...</span>
              : <span style={{color:"#1e3a2f"}}>◎ {doneCount}/{AUTO_SWEEPS.length} swept{lastSwept?` · ${timeAgo(lastSwept)}`:""}</span>
            }
          </div>
        </div>
        <button onClick={refresh}
          style={{background:"transparent",border:"1px solid #131c28",color:"#2d4558",padding:"7px 13px",cursor:"pointer",fontFamily:"'IBM Plex Mono'",fontSize:"10px",borderRadius:"2px"}}
          onMouseOver={e=>{e.target.style.borderColor="#4ade80";e.target.style.color="#4ade80"}}
          onMouseOut={e=>{e.target.style.borderColor="#131c28";e.target.style.color="#2d4558"}}>
          ↺ SWEEP
        </button>
      </div>

      <div style={{padding:"16px",maxWidth:"860px",margin:"0 auto"}}>

        {/* ─ Stats ─ */}
        <div style={{display:"flex",gap:"8px",marginBottom:"14px"}}>
          <div className="si">
            <div style={{fontSize:"20px",fontWeight:600,color:"#4ade80",lineHeight:1}}>{highCount}</div>
            <div style={{fontSize:"9px",color:"#1e3a2f",marginTop:"3px",letterSpacing:".07em"}}>ACT NOW</div>
          </div>
          <div className="si">
            <div style={{fontSize:"20px",fontWeight:600,color:"#facc15",lineHeight:1}}>{savedIds.size}</div>
            <div style={{fontSize:"9px",color:"#2d2a1e",marginTop:"3px",letterSpacing:".07em"}}>SAVED</div>
          </div>
          <div className="si">
            <div style={{fontSize:"20px",fontWeight:600,color:"#c084fc",lineHeight:1}}>{surprises.length}</div>
            <div style={{fontSize:"9px",color:"#2d1f4a",marginTop:"3px",letterSpacing:".07em"}}>SURPRISE</div>
          </div>
          <div className="si">
            <div style={{fontSize:"20px",fontWeight:600,color:"#38bdf8",lineHeight:1}}>{liveFeed.length}</div>
            <div style={{fontSize:"9px",color:"#0f2d3a",marginTop:"3px",letterSpacing:".07em"}}>TOTAL</div>
          </div>
        </div>

        {/* ─ Channel status bar ─ */}
        <div style={{display:"flex",gap:"10px",flexWrap:"wrap",marginBottom:"14px",padding:"10px 12px",background:"#0b0f17",border:"1px solid #131c28",borderRadius:"3px"}}>
          {AUTO_SWEEPS.map(s => {
            const st = sweepState[s.id];
            return (
              <div key={s.id} style={{display:"flex",alignItems:"center",gap:"5px"}}>
                <div className={st?.status==="loading"?"blink":""}
                  style={{width:6,height:6,borderRadius:"50%",flexShrink:0,
                    background:st?.status==="done"?s.color:st?.status==="loading"?s.color+"80":st?.status==="error"?"#ef444440":"#1e293b"}} />
                <span style={{fontSize:"9px",color:st?.status==="done"?"#334155":st?.status==="error"?"#7f1d1d":"#1e2d3d"}}>
                  {s.label}{st?.count!=null?` · ${st.count}`:""}
                </span>
              </div>
            );
          })}
        </div>

        {/* ─ Search ─ */}
        {view !== "saved" && (
          <form onSubmit={handleSearch} style={{display:"flex",gap:"8px",marginBottom:"14px"}}>
            <input className="search-input" value={searchQuery}
              onChange={e=>setSearchQuery(e.target.value)}
              placeholder="search any opportunity, topic, or event..." />
            <button type="submit" className="sbtn">{searchLoading?<span className="spin">◌</span>:"SCAN →"}</button>
          </form>
        )}

        {/* ─ Filter chips ─ */}
        {view !== "saved" && (
          <div className="chips-row" style={{marginBottom:"18px"}}>
            {[{id:"all",label:"ALL",icon:"◈",color:"#4ade80"},...AUTO_SWEEPS].map(s => {
              const isOn = activeFilter===s.id && view!=="search";
              const cnt = s.id==="all" ? liveFeed.length : (sweepState[s.id]?.count ?? null);
              const loading = sweepState[s.id]?.status==="loading";
              return (
                <div key={s.id} className={`chip${isOn?" on":""}`} style={{"--cc":s.color}}
                  onClick={()=>{setView("feed");setActiveFilter(s.id)}}>
                  <span>{s.icon}</span><span>{s.label}</span>
                  {loading && <span className="blink" style={{color:s.color}}>·</span>}
                  {!loading && cnt!=null && <span style={{opacity:.55,fontSize:"9px"}}>{cnt}</span>}
                </div>
              );
            })}
          </div>
        )}

        {/* ─ Surprise banner ─ */}
        {view==="feed" && activeFilter==="all" && surprises.length>0 && (
          <div style={{background:"rgba(168,85,247,.04)",border:"1px solid rgba(168,85,247,.12)",borderRadius:"3px",padding:"10px 14px",fontSize:"11px",color:"#a78bfa",display:"flex",gap:"8px",alignItems:"center",marginBottom:"12px",fontFamily:"'IBM Plex Sans',sans-serif"}}>
            <span style={{flexShrink:0}}>✦</span>
            <span>{surprises.length} opportunit{surprises.length>1?"ies":"y"} you likely wouldn't have found — marked <b style={{color:"#c084fc"}}>SURPRISE</b></span>
          </div>
        )}

        {/* ─ Dismissed bar ─ */}
        {dismissedIds.size>0 && view==="feed" && (
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:"12px",padding:"8px 12px",background:"#0b0f17",border:"1px solid #131c28",borderRadius:"3px"}}>
            <span style={{fontSize:"10px",color:"#2d4558"}}>{dismissedIds.size} dismissed</span>
            <button onClick={()=>{setDismissedIds(new Set());showToast("Feed restored");}} className="ibtn" style={{fontSize:"10px"}}>restore all</button>
          </div>
        )}

        {/* ─ Saved header ─ */}
        {view==="saved" && (
          <div style={{marginBottom:"16px"}}>
            <div style={{fontSize:"11px",color:"#facc15",letterSpacing:".1em",marginBottom:"4px"}}>★ SAVED OPPORTUNITIES</div>
            <div style={{fontSize:"10px",color:"#2d4558"}}>{savedList.length} item{savedList.length!==1?"s":""} · tap ★ to unsave</div>
          </div>
        )}

        {/* ─ Skeletons ─ */}
        {loadingCount>0 && filtered.length===0 && view==="feed" && (
          <div style={{display:"flex",flexDirection:"column",gap:"10px"}}>
            {[...Array(3)].map((_,i)=>(
              <div key={i} className="card" style={{opacity:.5-i*.15,animationDelay:`${i*.1}s`}}>
                <div className="skel" style={{width:"55%",height:"12px",marginBottom:"8px"}} />
                <div className="skel" style={{width:"35%",height:"9px",marginBottom:"10px"}} />
                <div className="skel" style={{width:"80%",height:"9px"}} />
              </div>
            ))}
            <div style={{textAlign:"center",padding:"8px",fontSize:"10px",color:"#1e3a2f",letterSpacing:".1em"}}>
              <span className="blink" style={{color:"#4ade80"}}>◉</span> SCANNING {loadingCount} CHANNEL{loadingCount>1?"S":""}...
            </div>
          </div>
        )}

        {searchLoading && (
          <div style={{textAlign:"center",padding:"48px 0"}}>
            <div style={{fontSize:"26px",color:"#4ade80",marginBottom:"10px"}}><span className="spin">◌</span></div>
            <div style={{fontSize:"10px",color:"#1e3a2f",letterSpacing:".12em"}}>SCANNING FOR "{searchQuery}"</div>
          </div>
        )}

        {!searchLoading && view==="search" && searchResults?.length===0 && (
          <div style={{textAlign:"center",padding:"48px 0",color:"#1e2d3d",fontSize:"11px"}}>No results. Try different terms.</div>
        )}

        {view==="saved" && savedList.length===0 && (
          <div style={{textAlign:"center",padding:"48px 0",color:"#1e2d3d"}}>
            <div style={{fontSize:"24px",marginBottom:"10px"}}>◈</div>
            <div style={{fontSize:"11px",letterSpacing:".08em"}}>NO SAVED OPPORTUNITIES YET</div>
            <div style={{fontSize:"10px",color:"#131c28",marginTop:"6px"}}>tap ☆ save on any card to bookmark it</div>
          </div>
        )}

        {/* ─ Cards ─ */}
        {filtered.length>0 && !searchLoading && (
          <div style={{display:"flex",flexDirection:"column",gap:"10px"}}>
            {filtered.map((r,i)=>{
              const id = uid(r);
              const isSaved = savedIds.has(id);
              const us = urgencyStyle[r.urgency] || urgencyStyle.low;
              return (
                <div key={id} className="card" style={{animationDelay:`${Math.min(i*.04,.25)}s`}}>
                  <div style={{position:"absolute",left:0,top:0,bottom:0,width:"2px",background:us.text}} />
                  <div style={{paddingLeft:"8px"}}>

                    {/* Title */}
                    <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",gap:"8px",marginBottom:"7px"}}>
                      <div style={{flex:1}}>
                        <div style={{display:"flex",alignItems:"center",gap:"6px",flexWrap:"wrap",marginBottom:"5px"}}>
                          <span style={{fontSize:"13px",fontWeight:500,color:"#f1f5f9",fontFamily:"'IBM Plex Sans',sans-serif",lineHeight:1.3}}>{r.title}</span>
                          {r.surprise_factor && <span className="sur">✦ surprise</span>}
                        </div>
                        <div style={{display:"flex",gap:"8px",flexWrap:"wrap",alignItems:"center"}}>
                          {r.type && <span style={{fontSize:"9px",padding:"2px 7px",borderRadius:"1px",color:r._color,background:r._color+"0d",border:`1px solid ${r._color}25`,letterSpacing:".07em",textTransform:"uppercase"}}>{r.type}</span>}
                          {r.date && <span style={{fontSize:"9px",color:"#334155"}}>📅 {r.date}</span>}
                          {r.location && <span style={{fontSize:"9px",color:"#334155"}}>📍 {r.location}</span>}
                        </div>
                      </div>
                      <span style={{fontSize:"9px",padding:"3px 8px",borderRadius:"1px",background:us.bg,border:`1px solid ${us.border}`,color:us.text,letterSpacing:".07em",textTransform:"uppercase",flexShrink:0}}>
                        {r.urgency}
                      </span>
                    </div>

                    {/* Why it matters */}
                    <div style={{fontSize:"12px",color:"#475569",marginBottom:"10px",fontFamily:"'IBM Plex Sans',sans-serif",lineHeight:1.65,fontStyle:"italic"}}>
                      {r.why_it_matters}
                    </div>

                    {/* Action */}
                    <div style={{fontSize:"11px",color:"#4ade80",fontFamily:"'IBM Plex Sans',sans-serif",background:"rgba(74,222,128,.04)",border:"1px solid rgba(74,222,128,.1)",padding:"7px 10px",borderRadius:"2px",lineHeight:1.5,marginBottom:"10px"}}>
                      → {r.action}
                    </div>

                    {/* Buttons */}
                    <div style={{display:"flex",gap:"6px",flexWrap:"wrap",alignItems:"center"}}>
                      <button onClick={()=>toggleSave(r)} className={`ibtn${isSaved?" sv":""}`}>
                        {isSaved?"★ saved":"☆ save"}
                      </button>
                      <button onClick={()=>share(r)} className="ibtn">↗ share</button>
                      <button onClick={()=>dismiss(r)} className="ibtn">✕ done</button>
                      {r.link && (
                        <a href={r.link} target="_blank" rel="noopener noreferrer"
                          style={{fontSize:"10px",color:"#1e3a2f",textDecoration:"none",padding:"6px 11px",border:"1px solid #131c28",borderRadius:"2px",transition:"all .15s",marginLeft:"auto"}}
                          onMouseOver={e=>{e.currentTarget.style.color="#4ade80";e.currentTarget.style.borderColor="#2d4a3e"}}
                          onMouseOut={e=>{e.currentTarget.style.color="#1e3a2f";e.currentTarget.style.borderColor="#131c28"}}>
                          OPEN ↗
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div style={{marginTop:"28px",paddingTop:"14px",borderTop:"1px solid #0d1520",fontSize:"9px",color:"#0d1f13",letterSpacing:".07em"}}>
          {lastSwept?`LAST SWEPT ${new Date(lastSwept).toLocaleString()} · `:""}UON · GEARBOX · NAIROBI
        </div>
      </div>

      {/* ─ Bottom nav ─ */}
      <div className="bnav">
        <button className={`nbtn${view==="feed"||view==="search"?" on":""}`}
          onClick={()=>{setView("feed");setActiveFilter("all")}}>
          <span className="ni">◎</span><span>FEED</span>
        </button>
        <button className={`nbtn${view==="saved"?" on":""}`} onClick={()=>setView("saved")}>
          <span className="ni">★</span>
          <span>SAVED{savedIds.size>0?` · ${savedIds.size}`:""}</span>
        </button>
        <button className="nbtn" onClick={refresh}>
          <span className="ni">{loadingCount>0?<span className="spin" style={{fontSize:"16px"}}>◌</span>:"↺"}</span>
          <span>SWEEP</span>
        </button>
      </div>

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
