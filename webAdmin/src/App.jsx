import { useCallback, useEffect, useMemo, useState } from 'react';
import { Activity, AlertTriangle, ArrowDownRight, ArrowUpRight, Bug, Check, ChevronDown, CircleHelp, ClipboardCheck, Cloud, Flower2, Gauge, Leaf, Map as MapIcon, Menu, RefreshCw, Search, ShieldAlert, SlidersHorizontal, Sprout, Truck, Wifi, X } from 'lucide-react';
import ApiaryManager from './ApiaryManager.jsx';
import OperationsMapPage from './OperationsMap.jsx';

const starter = { apiaries: [], hives: [], crop_observations: [], drone_flights: [], open_conflict_count: 0 };
const nav = [
  { id: 'overview', label: 'Overview', icon: Gauge },
  { id: 'apiaries', label: 'Apiaries', icon: Flower2 },
  { id: 'map', label: 'Operations map', icon: MapIcon },
  { id: 'conflicts', label: 'Conflict queue', icon: ShieldAlert },
  { id: 'ledger', label: 'Harvest ledger', icon: Activity },
];
const money = (n) => `${Number(n || 0).toFixed(1)} kg`;
const date = (v) => v ? new Date(v).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' }) : '—';
const coords = (x) => x?.coordinates || [];

function App() {
  const [page, setPage] = useState('overview');
  const [apiUrl, setApiUrl] = useState(localStorage.getItem('beesync_api_url') || 'http://localhost:4000');
  const [draftUrl, setDraftUrl] = useState(apiUrl);
  const [dashboard, setDashboard] = useState(starter);
  const [conflicts, setConflicts] = useState([]);
  const [audits, setAudits] = useState({ suspicious_inspections: [], flagged_movements: [] });
  const [harvest, setHarvest] = useState({ totals: [] });
  const [inspections, setInspections] = useState([]);
  const [hiveActivity, setHiveActivity] = useState([]);
  const [selectedApiary, setSelectedApiary] = useState('');
  const [apiaryDetail, setApiaryDetail] = useState(null);
  const [brief, setBrief] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [lastUpdated, setLastUpdated] = useState(null);
  const [toast, setToast] = useState('');
  const [mobileOpen, setMobileOpen] = useState(false);

  const request = useCallback(async (path, options = {}) => {
    const response = await fetch(`${apiUrl.replace(/\/$/, '')}${path}`, { ...options, headers: { ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...options.headers } });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body.error || `Request failed (${response.status})`);
    return body;
  }, [apiUrl]);

  const refresh = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const [d, c, a, h, i, hiveEvents] = await Promise.all([
        request('/api/dashboard'), request('/api/conflicts?status=OPEN'), request('/api/audit'), request('/api/harvest'), request('/api/inspections'), request('/api/hive-activity').catch(() => []),
      ]);
      setDashboard(d); setConflicts(c); setAudits(a); setHarvest(h); setInspections(i); setHiveActivity(hiveEvents); setLastUpdated(new Date());
      if (!d.apiaries?.some((apiary) => apiary._id === selectedApiary)) setSelectedApiary(d.apiaries?.[0]?._id || '');
    } catch (e) { setError(e.message); }
    finally { setLoading(false); }
  }, [request, selectedApiary]);

  useEffect(() => { refresh(); }, [refresh]);
  useEffect(() => { const timer = setInterval(refresh, 15000); return () => clearInterval(timer); }, [refresh]);
  useEffect(() => {
    if (!selectedApiary || !['map', 'overview'].includes(page)) return;
    request(`/api/apiaries/${encodeURIComponent(selectedApiary)}`).then(setApiaryDetail).catch(() => setApiaryDetail(null));
  }, [request, selectedApiary, page, lastUpdated]);
  useEffect(() => { if (!toast) return; const id = setTimeout(() => setToast(''), 3200); return () => clearTimeout(id); }, [toast]);

  const suspiciousCount = audits.suspicious_inspections?.length || 0;
  const totalHoney = useMemo(() => (harvest.totals || []).reduce((sum, row) => sum + Number(row.honey_kg || 0), 0), [harvest]);
  const selectedName = dashboard.apiaries?.find((a) => a._id === selectedApiary)?.name || 'Select apiary';
  const connect = () => { const next = draftUrl.trim().replace(/\/$/, ''); setApiUrl(next); localStorage.setItem('beesync_api_url', next); setToast('API endpoint saved'); };

  async function resolveConflict(id, action, merged_value) {
    try {
      await request(`/api/conflicts/${encodeURIComponent(id)}/resolve`, { method: 'POST', body: JSON.stringify({ action, ...(merged_value ? { merged_value } : {}) }) });
      setToast(action === 'KEEP_SERVER' ? 'Server version kept' : 'Conflict resolved'); await refresh();
    } catch (e) { setToast(e.message); }
  }
  async function generateBrief() {
    setLoading(true);
    try { setBrief(await request('/api/briefs/generate', { method: 'POST', body: JSON.stringify({ apiary_id: selectedApiary || undefined }) })); }
    catch (e) { setToast(e.message); }
    finally { setLoading(false); }
  }

  return <div className="app-shell">
    <aside className={`sidebar ${mobileOpen ? 'sidebar-open' : ''}`}>
      <div className="brand"><div className="brand-mark"><Sprout size={21}/></div><div><strong>BeeSync</strong><span>INDIA · APIARY NETWORK</span></div><button className="mobile-close icon-button" onClick={() => setMobileOpen(false)} aria-label="Close menu"><X size={18}/></button></div>
      <div className="workspace"><span className="workspace-dot"/><div><b>BeeSync · India</b><small>Field sites · IST (UTC+5:30)</small></div><ChevronDown size={15}/></div>
      <div className="nav-caption">WORKSPACE</div>
      <nav>{nav.map(({ id, label, icon: Icon }) => <button key={id} className={`nav-item ${page === id ? 'active' : ''}`} onClick={() => { setPage(id); setMobileOpen(false); }}><Icon size={18}/><span>{label}</span>{id === 'conflicts' && conflicts.length > 0 && <em>{conflicts.length}</em>}</button>)}</nav>
      <div className="sidebar-bottom"><div className="connection-card"><div className="connection-top"><span className={`pulse ${error ? 'offline' : ''}`}/><b>{error ? 'API disconnected' : 'Live connection'}</b><Wifi size={15}/></div><small>{error ? 'Check server and endpoint' : 'BeeSync sync service'}</small><div className="api-input"><input value={draftUrl} onChange={(e) => setDraftUrl(e.target.value)} aria-label="Backend URL"/><button onClick={connect}>Save</button></div></div><div className="profile"><div className="avatar">FO</div><div><b>Field operations</b><small>Administrator</small></div><SlidersHorizontal size={16}/></div></div>
    </aside>
    {mobileOpen && <button className="scrim" onClick={() => setMobileOpen(false)} aria-label="Close navigation"/>}
    <main className="main-area">
      <header className="topbar"><div className="crumb"><button className="menu-button icon-button" onClick={() => setMobileOpen(true)} aria-label="Open menu"><Menu/></button><span>BeeSync</span><b>/</b><strong>{nav.find((n) => n.id === page)?.label}</strong></div><div className="top-actions"><span className={`live-pill ${error ? 'warn' : ''}`}><i/>{error ? 'Disconnected' : 'Connected'}</span><span className="top-divider"/><button className="icon-button" onClick={refresh} aria-label="Refresh data"><RefreshCw size={17} className={loading ? 'spin' : ''}/></button><div className="avatar small-avatar">FO</div></div></header>
      <div className="page-wrap">
        <div className="page-heading"><div><div className="eyebrow">FIELD OPERATIONS · INDIA · {new Date().toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', weekday: 'long', day: 'numeric', month: 'long' }).toUpperCase()}</div><h1>{page === 'overview' ? 'Apiary overview' : nav.find((n) => n.id === page)?.label}</h1><p>{pageDescription(page)}</p></div><button className="button button-secondary" onClick={refresh}><RefreshCw size={15} className={loading ? 'spin' : ''}/> Refresh data</button></div>
        {error && <div className="alert error-alert"><AlertTriangle size={17}/><span><b>Can't reach the BeeSync API.</b> {error}</span><button onClick={refresh}>Try again</button></div>}
        {page === 'overview' && <Overview dashboard={dashboard} conflicts={conflicts} audits={audits} harvest={harvest} totalHoney={totalHoney} apiaryDetail={apiaryDetail} apiaries={dashboard.apiaries || []} selectedApiary={selectedApiary} setSelectedApiary={setSelectedApiary} selectedName={selectedName} setPage={setPage} generateBrief={generateBrief} brief={brief} loading={loading} lastUpdated={lastUpdated}/>} 
        {page === 'apiaries' && <ApiaryManager apiaries={dashboard.apiaries || []} hives={dashboard.hives || []} request={request} refresh={refresh} onNotice={setToast}/>} 
        {page === 'map' && <OperationsMapPage dashboard={dashboard} detail={apiaryDetail} apiaries={dashboard.apiaries || []} selected={selectedApiary} setSelected={setSelectedApiary} selectedName={selectedName} lastUpdated={lastUpdated} request={request}/>} 
        {page === 'conflicts' && <ConflictQueue conflicts={conflicts} resolve={resolveConflict} refresh={refresh}/>} 
        {page === 'ledger' && <HarvestLedger harvest={harvest} audits={audits} apiaries={dashboard.apiaries || []} hives={dashboard.hives || []} inspections={inspections} hiveActivity={hiveActivity} refresh={refresh} request={request}/>} 
        <footer className="footer"><span>BeeSync field operations platform</span><span>{lastUpdated ? `Last refreshed ${lastUpdated.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : 'Waiting for API'}</span></footer>
      </div>
    </main>
    {toast && <div className="toast"><Check size={16}/>{toast}</div>}
  </div>;
}

function pageDescription(page) { return ({ overview: 'Apiary locations, hive health, and items that need review.', apiaries: 'Manage apiary sites by state, district, village, and GPS location.', map: 'Explore apiary locations, hive transfers, crop observations, and drone surveys.', conflicts: 'Review offline edits that changed the same hive fields.', ledger: 'Review harvest and synced field activity by apiary and agent.' })[page]; }

function Overview({ dashboard, conflicts, audits, harvest, totalHoney, apiaryDetail, apiaries, selectedApiary, setSelectedApiary, selectedName, setPage, generateBrief, brief, loading, lastUpdated }) {
  const hives = dashboard.hives || [];
  const byApiary = apiaries.map((a) => ({ ...a, hives: hives.filter((h) => h.apiary_id === a._id).length }));
  const latestFlight = dashboard.drone_flights?.[0];
  const latestCrops = dashboard.crop_observations?.slice(0, 3) || [];
  return <>
    <section className="stats-grid">
      <Stat icon={Flower2} label="Active apiaries" value={apiaries.length} sub="Field locations" tone="green"/>
      <Stat icon={Bug} label="Managed hives" value={hives.length} sub="Across all apiaries" tone="yellow"/>
      <Stat icon={Leaf} label="Honey recorded" value={money(totalHoney)} sub={`${harvest.totals?.length || 0} apiary-agent totals`} tone="blue"/>
      <Stat icon={ShieldAlert} label="Needs review" value={conflicts.length + (audits.suspicious_inspections?.length || 0)} sub={`${conflicts.length} conflicts · ${audits.suspicious_inspections?.length || 0} alerts`} tone="rose"/>
    </section>
    <div className="overview-grid">
      <section className="panel apiaries-panel"><div className="panel-head"><div><h2>Apiaries in India</h2><p>Site locations and colony counts</p></div><button className="text-button" onClick={() => setPage('apiaries')}>Manage apiaries <ArrowUpRight size={14}/></button></div>
        {byApiary.length ? <div className="apiary-list">{byApiary.slice(0, 5).map((a) => <button className={`apiary-row ${selectedApiary === a._id ? 'selected' : ''}`} key={a._id} onClick={() => setSelectedApiary(a._id)}><div className="apiary-symbol"><Flower2 size={18}/></div><div className="apiary-name"><b>{a.name}</b><small>{[a.village, a.district, a.state].filter(Boolean).join(', ') || (a.location?.coordinates ? `${coords(a.location)[1].toFixed(3)}° N, ${coords(a.location)[0].toFixed(3)}° E` : 'Location not added')}</small></div><div className="hive-count"><Bug size={13}/><b>{a.hives}</b><small>hives</small></div><div className="row-arrow"><ArrowUpRight size={16}/></div></button>)}</div> : <Empty title="No active apiaries" text="Open Apiaries to register your first field site."/>}
        <button className="overview-map-link" onClick={() => setPage('map')}><MapIcon size={17}/><span><b>Open operations map</b><small>{apiaries.length} apiaries · live GPS and colony markers</small></span><ArrowUpRight size={16}/></button>
      </section>
      <section className="panel attention-panel"><div className="panel-head"><div><h2>Needs review</h2><p>Hive conflicts and field verification alerts</p></div><span className="soft-badge">{conflicts.length + (audits.suspicious_inspections?.length || 0)} items</span></div>
        {conflicts.slice(0, 2).map((c) => <div className="attention-item" key={c._id}><div className="attention-icon orange"><ShieldAlert size={17}/></div><div><b>Hive conflict · {c.record_id}</b><small>{(c.fields || []).join(', ')} changed while offline</small></div><button onClick={() => setPage('conflicts')} aria-label="Review conflict"><ArrowUpRight size={15}/></button></div>)}
        {(audits.suspicious_inspections || []).slice(0, 2).map((a) => <div className="attention-item" key={a._id}><div className="attention-icon red"><AlertTriangle size={17}/></div><div><b>Telemetry alert · {a.hive_id}</b><small>{(a.flags || []).join(' · ')} · {date(a.client_timestamp)}</small></div><button onClick={() => setPage('ledger')} aria-label="Review alert"><ArrowUpRight size={15}/></button></div>)}
        {!conflicts.length && !audits.suspicious_inspections?.length && <Empty title="All clear" text="No open conflicts or suspicious inspection records."/>}
        <button className="button button-soft full-button" onClick={() => setPage('conflicts')}>Open review queue <ArrowUpRight size={15}/></button>
      </section>
    </div>
    <div className="lower-grid">
      <section className="panel"><div className="panel-head"><div><h2>Satellite and drone records</h2><p>Latest field observations received by the server</p></div><span className="source-tag"><Cloud size={13}/> MONGODB</span></div>
        <div className="intel-grid"><div className="intel-block"><div className="intel-label"><span className="source-dot satellite"/>Sentinel observations</div><strong>{dashboard.crop_observations?.length || 0}</strong><small>Latest entries in database</small>{latestCrops.map((c) => <div className="mini-record" key={c._id}><span>{c.source}</span><b>{c.risk || c.crop_type || 'Observation'}</b><small>{date(c.acquired_at)}</small></div>)}</div><div className="intel-block"><div className="intel-label"><span className="source-dot drone"/>Drone survey coverage</div><strong>{dashboard.drone_flights?.length || 0}</strong><small>Flight records</small>{latestFlight && <div className="flight-card"><div className="flight-icon"><Truck size={16}/></div><div><b>{latestFlight._id}</b><small>{date(latestFlight.captured_at)}</small></div></div>}</div></div>
      </section>
      <section className="panel brief-panel"><div className="panel-head"><div><h2>Field brief</h2><p>Summary based on linked field records</p></div><div className="brief-mark"><Sprout size={17}/></div></div>{brief ? <div className="brief-content"><p>{brief.summary_en}</p>{brief.data_gaps?.length > 0 && <div className="data-gap"><AlertTriangle size={15}/><span>{brief.data_gaps.map((x) => x.message_en).filter(Boolean).join(' ')}</span></div>}<small>Source records: {(brief.claims || []).map((x) => x.record_id).join(', ') || 'No linked records yet'}</small></div> : <div className="brief-empty"><div className="brief-graphic"><Sprout size={25}/><Flower2 size={16}/></div><p>Summarize inspections, transfers, and nearby crop or drone records.</p><button className="button button-dark" onClick={generateBrief} disabled={loading}>Generate brief <ArrowUpRight size={15}/></button></div>}</section>
    </div>
  </>;
}

function Stat({ icon: Icon, label, value, sub, tone }) { return <div className="stat-card"><div className={`stat-icon ${tone}`}><Icon size={18}/></div><span className="stat-label">{label}</span><strong>{value}</strong><small>{sub}</small><div className="stat-spark"><span/><span/><span/><span/><span/><span/><span/></div></div>; }

function OperationsMap({ dashboard, detail, apiaries, selected, setSelected, selectedName, lastUpdated, request }) {
  const [radius, setRadius] = useState(3000);
  const [nearby, setNearby] = useState(null);
  const selectedLocation = apiaries.find((a) => a._id === selected)?.location;
  useEffect(() => {
    const point = coords(selectedLocation);
    if (point.length !== 2) { setNearby(null); return; }
    let current = true;
    request(`/api/geospatial/nearby?longitude=${encodeURIComponent(point[0])}&latitude=${encodeURIComponent(point[1])}&radius_m=${radius}`)
      .then((data) => { if (current) setNearby(data.observations || []); })
      .catch(() => { if (current) setNearby(null); });
    return () => { current = false; };
  }, [request, selected, radius, selectedLocation]);
  const movements = detail?.movements || [];
  const crops = nearby || dashboard.crop_observations || [];
  const flights = dashboard.drone_flights || [];
  return <div className="map-page-grid"><section className="panel big-map-panel"><div className="panel-head map-controls"><div><h2>Apiary & geospatial operations</h2><p>Positions and footprints use GeoJSON stored by the backend.</p></div><div className="map-filter-group"><label className="select-wrap"><Flower2 size={15}/><select value={selected} onChange={(e) => setSelected(e.target.value)}><option value="">All apiaries</option>{apiaries.map((a) => <option key={a._id} value={a._id}>{a.name}</option>)}</select><ChevronDown size={14}/></label><label className="select-wrap radius-select"><span className="radius-label">RADIUS</span><select value={radius} onChange={(e) => setRadius(Number(e.target.value))}><option value={1000}>1 km</option><option value={3000}>3 km</option><option value={5000}>5 km</option></select><ChevronDown size={14}/></label></div></div><div className="map-canvas"><MapArtwork apiaries={apiaries} selected={selected} movements={movements} crops={crops} flights={flights}/><div className="map-legend"><span><i className="legend-hive"/>Apiaries</span><span><i className="legend-line"/>Movement trails</span><span><i className="legend-crop"/>Sentinel crop area</span><span><i className="legend-drone"/>Drone footprint</span></div><div className="map-scale">GEOJSON · {selected ? selectedName : `${apiaries.length} apiaries`}</div></div><div className="map-footer"><span><i className="pulse"/>Data from BeeSync API</span><span>{lastUpdated ? `Updated ${lastUpdated.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : 'Awaiting data'}</span></div></section>
    <aside className="map-side"><section className="panel selected-site"><div className="panel-head"><div><span className="eyebrow">SELECTED FIELD SITE</span><h2>{selectedName}</h2></div><div className="site-icon"><Flower2 size={19}/></div></div><div className="site-stats"><div><b>{(dashboard.hives || []).filter((h) => h.apiary_id === selected).length}</b><small>Hives</small></div><div><b>{movements.length}</b><small>Movements</small></div><div><b>{crops.length}</b><small>Crop records · {radius / 1000} km</small></div></div><div className="coordinates"><span>COORDINATES</span><b>{coords(apiaries.find((a) => a._id === selected)?.location).length ? `${coords(apiaries.find((a) => a._id === selected)?.location)[1].toFixed(5)}, ${coords(apiaries.find((a) => a._id === selected)?.location)[0].toFixed(5)}` : 'No location saved'}</b></div></section>
      <section className="panel timeline-panel"><div className="panel-head"><div><h2>Movement trail</h2><p>Recent transfers linked to this apiary</p></div><Truck size={17} className="muted"/></div>{movements.length ? <div className="timeline">{movements.slice(0, 6).map((m) => <div className="timeline-row" key={m._id}><div className="timeline-mark"><Truck size={13}/></div><div><b>{m.source_apiary_id} <ArrowDownRight size={13}/> {m.target_apiary_id}</b><small>{m.hive_ids?.length || 0} hives · {date(m.client_timestamp)}</small>{m.flags?.length > 0 && <span className="flag-chip">{m.flags.join(', ')}</span>}</div></div>)}</div> : <Empty title="No movement trail yet" text="Movement records will appear when they are synced from the field."/>}</section>
      <section className="panel layer-panel"><div className="panel-head"><div><h2>Map layers</h2><p>Available evidence layers</p></div></div><div className="layer-row"><span className="layer-icon crop"><Leaf size={15}/></span><div><b>Sentinel observations</b><small>{crops.length} records · server data</small></div><span className="layer-toggle on"/></div><div className="layer-row"><span className="layer-icon drone"><Truck size={15}/></span><div><b>Drone footprints</b><small>{flights.length} records · server data</small></div><span className="layer-toggle on"/></div><div className="layer-row"><span className="layer-icon move"><Activity size={15}/></span><div><b>Movement trails</b><small>{movements.length} records · selected apiary</small></div><span className="layer-toggle on"/></div><div className="map-note"><CircleHelp size={14}/>Geometry is plotted from the GeoJSON stored by the backend. Missing coordinates show as unlocated.</div></section></aside>
  </div>;
}

function MapArtwork({ apiaries, selected, movements = [], crops = [], flights = [], compact = false }) {
  const geometryPoints = (geometry) => {
    const found = [];
    const walk = (node) => {
      if (Array.isArray(node) && node.length >= 2 && typeof node[0] === 'number' && typeof node[1] === 'number') found.push(node);
      else if (Array.isArray(node)) node.forEach(walk);
    };
    if (geometry?.coordinates) walk(geometry.coordinates);
    return found;
  };
  const geoPoints = [
    ...apiaries.flatMap((a) => geometryPoints(a.location)),
    ...crops.flatMap((c) => geometryPoints(c.geometry)),
    ...flights.flatMap((f) => geometryPoints(f.bounding_box)),
    ...movements.flatMap((m) => [...geometryPoints(m.departure), ...geometryPoints(m.arrival)]),
  ];
  const xs = geoPoints.map((p) => p[0]); const ys = geoPoints.map((p) => p[1]);
  const minX = xs.length ? Math.min(...xs) : 0; const maxX = xs.length ? Math.max(...xs) : 1;
  const minY = ys.length ? Math.min(...ys) : 0; const maxY = ys.length ? Math.max(...ys) : 1;
  const padX = (maxX - minX || 0.02) * 0.16; const padY = (maxY - minY || 0.02) * 0.16;
  const project = ([lon, lat]) => [40 + ((lon - minX + padX) / (maxX - minX + 2 * padX)) * 720, 42 + (1 - ((lat - minY + padY) / (maxY - minY + 2 * padY))) * 400];
  const geometryPath = (geometry) => {
    const type = geometry?.type;
    if (!type || type === 'Point') return '';
    const rings = type === 'LineString' ? [geometry.coordinates] : type === 'Polygon' ? geometry.coordinates : type === 'MultiPolygon' ? geometry.coordinates.flat() : [];
    return rings.map((ring) => ring.map((p, i) => { const [x, y] = project(p); return `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`; }).join(' ') + (type === 'LineString' ? '' : ' Z')).join(' ');
  };
  const points = apiaries.map((a) => ({ a, p: coords(a.location) })).filter((x) => x.p.length === 2);
  const selectedPoint = points.find((p) => p.a._id === selected);
  const movementPoints = movements.map((m) => ({ m, from: geometryPoints(m.departure)[0], to: geometryPoints(m.arrival)[0] })).filter((x) => x.from && x.to);
  return <svg className={`map-art ${compact ? 'compact' : ''}`} viewBox="0 0 800 490" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Apiary operations map"><defs><pattern id="grid" width="38" height="38" patternUnits="userSpaceOnUse"><path d="M38 0H0V38" fill="none" stroke="#dce6d9" strokeWidth=".7"/></pattern></defs><rect width="800" height="490" fill="#edf3e9"/><rect width="800" height="490" fill="url(#grid)"/><path d="M0 126C124 101 152 178 274 154s155-83 276-44 155 39 250 3v81c-121 41-173 2-279 36s-166 88-287 47S84 248 0 283z" fill="#e0eddc"/><path d="M0 390c138-91 172-1 303-43s166-88 294-42 140 4 203-23v208H0z" fill="#e4eddc"/><path d="M-20 310c107-99 159-26 259-82s125-97 240-60 140 79 341-9" fill="none" stroke="#b8d8e4" strokeWidth="13" opacity=".7"/><path d="M-20 310c107-99 159-26 259-82s125-97 240-60 140 79 341-9" fill="none" stroke="#fff" strokeWidth="3" strokeDasharray="8 7" opacity=".9"/>
    {!compact && crops.map((c) => <g key={c._id}><path d={geometryPath(c.geometry)} fill="#a6cf8d" fillOpacity=".34" stroke="#70a364" strokeWidth="2" strokeDasharray="6 4"/><title>{c.source || 'Crop data'} · {c.crop_type || 'Observation'} · {c.risk || 'No risk label'}</title></g>)}
    {!compact && flights.map((f) => <g key={f._id}><path d={geometryPath(f.bounding_box)} fill="#e4c77c" fillOpacity=".28" stroke="#c29b42" strokeWidth="2" strokeDasharray="5 4"/><title>Drone flight {f._id}</title></g>)}
    {!compact && movementPoints.map(({ m, from, to }) => { const [x1,y1]=project(from); const [x2,y2]=project(to); return <g key={m._id}><path d={`M${x1} ${y1} Q${(x1+x2)/2} ${Math.min(y1,y2)-26} ${x2} ${y2}`} fill="none" stroke="#c77e59" strokeWidth="3" strokeDasharray="8 6"/><circle cx={x1} cy={y1} r="4" fill="#c77e59"/><circle cx={x2} cy={y2} r="4" fill="#c77e59"/><title>{m.hive_ids?.length || 0} hives · {m.notes || 'Movement'}</title></g>; })}
    {points.map(({ a }, i) => { const [x,y] = project(coords(a.location)); return <g key={a._id} transform={`translate(${x} ${y})`}><circle r={selected === a._id ? 22 : 17} fill={selected === a._id ? '#0f604b' : '#fff'} opacity=".18"/><circle r={selected === a._id ? 12 : 9} fill={selected === a._id ? '#0f604b' : '#fff'} stroke="#0f604b" strokeWidth="2.5"/><circle r="3" fill={selected === a._id ? '#fff' : '#0f604b'}/>{!compact && <text x="16" y="4" className="map-label">{a.name || `Apiary ${i + 1}`}</text>}</g>; })}
    {!points.length && <g><text x="400" y="225" textAnchor="middle" className="map-empty-title">No apiary coordinates found</text><text x="400" y="251" textAnchor="middle" className="map-empty-sub">Add a GeoJSON location to an apiary to plot its site</text></g>}<g transform="translate(752 42)"><circle r="19" fill="#fff"/><path d="M0-12l5 13-5-3-5 3z" fill="#0f604b"/><text x="0" y="35" textAnchor="middle" className="north">N</text></g>{selectedPoint && !compact && (() => { const [x,y]=project(selectedPoint.p); return <g transform={`translate(${Math.max(10,Math.min(660,x+20))} ${Math.max(10,y-39)})`}><rect width="130" height="29" rx="8" fill="#102b25"/><text x="65" y="19" textAnchor="middle" className="map-tip">{selectedPoint.a.name}</text></g>; })()}</svg>;
}

function ConflictQueue({ conflicts, resolve, refresh }) {
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState('');
  const [customValues, setCustomValues] = useState({});
  const filtered = conflicts.filter((c) => `${c.record_id} ${c.technician_id} ${(c.fields || []).join(' ')}`.toLowerCase().includes(search.toLowerCase()));
  const run = async (c, action) => { setBusyId(c._id); await resolve(c._id, action, action === 'CUSTOM_MERGE' ? customValues[c._id] : undefined); setBusyId(''); };
  return <><div className="queue-summary"><div className="queue-summary-icon"><ShieldAlert size={19}/></div><div><b>{conflicts.length} open conflicts</b><small>Conflicts are retained for review; incoming edits do not silently overwrite server data.</small></div><div className="queue-summary-right"><span className="pulse offline"/>Review required</div></div><section className="panel conflict-panel"><div className="panel-head"><div><h2>Needs a decision</h2><p>Compare incoming field edits against the current server record.</p></div><div className="search-box"><Search size={15}/><input placeholder="Find hive or field" value={search} onChange={(e) => setSearch(e.target.value)}/></div></div>
    {!filtered.length ? <Empty title={conflicts.length ? 'No matching conflicts' : 'Queue is clear'} text={conflicts.length ? 'Try another hive ID, technician, or field.' : 'New offline edit conflicts will be listed here.'}/> : filtered.map((c) => <div className="conflict-card" key={c._id}><div className="conflict-title"><div className="hive-avatar"><Bug size={18}/></div><div><span className="eyebrow">HIVE RECORD · {c.record_id}</span><h3>Same-field edit needs review</h3></div><span className="status-pill pending">OPEN</span></div><div className="conflict-meta"><span>Field agent <b>{c.technician_id || 'Unknown'}</b></span><span>Conflict ID <b>{c.client_tx_id}</b></span><span>Changed fields <b>{(c.fields || []).join(', ') || '—'}</b></span><span>Detected <b>{date(c.createdAt)}</b></span></div><div className="diff-grid"><ValueCard label="CURRENT SERVER VALUE" value={c.server_value} tone="server"/><div className="diff-arrow">↔</div><ValueCard label="INCOMING OFFLINE VALUE" value={c.client_value} tone="incoming"/></div>
      {c.record_type === 'hive' && (c.fields || []).length > 0 && <div className="custom-merge"><label htmlFor={`merge-${c._id}`}>Custom merge <small>Set a value for one or more conflicting fields (JSON)</small></label><textarea id={`merge-${c._id}`} spellCheck="false" placeholder={`Example: { "${c.fields[0]}": "your value" }`} onChange={(e) => { try { setCustomValues((v) => ({ ...v, [c._id]: JSON.parse(e.target.value) })); } catch { setCustomValues((v) => ({ ...v, [c._id]: null })); } }}/></div>}
      <div className="conflict-actions"><button className="button button-secondary" disabled={busyId === c._id} onClick={() => run(c, 'KEEP_SERVER')}>Keep server</button><button className="button button-outline" disabled={busyId === c._id} onClick={() => run(c, 'ACCEPT_INCOMING')}>Accept incoming</button>{c.record_type === 'hive' && <button className="button button-dark" disabled={busyId === c._id || !customValues[c._id] || !Object.keys(customValues[c._id] || {}).length} onClick={() => run(c, 'CUSTOM_MERGE')}>{busyId === c._id ? 'Saving…' : 'Save custom merge'}</button>}</div></div>)}</section><div className="info-strip"><CircleHelp size={16}/><span>Resolving incoming or custom values advances the hive version. Keeping server closes the conflict and preserves its current values.</span><button onClick={refresh}><RefreshCw size={14}/> Refresh</button></div></>;
}

function ValueCard({ label, value, tone }) { const entries = value && typeof value === 'object' ? Object.entries(value) : [['value', value]]; return <div className={`value-card ${tone}`}><span>{label}</span>{entries.length ? entries.map(([k, v]) => <div className="value-entry" key={k}><small>{k}</small><b>{Array.isArray(v) ? v.join(', ') : typeof v === 'object' ? JSON.stringify(v) : String(v ?? '—')}</b></div>) : <b>—</b>}</div>; }

function HarvestLedger({ harvest, audits, apiaries, hives, inspections, hiveActivity, refresh, request }) {
  const [filter, setFilter] = useState('all');
  const [agent, setAgent] = useState('all');
  const [query, setQuery] = useState('');
  const [range, setRange] = useState('all');
  const [ledger, setLedger] = useState(harvest);
  const [ledgerError, setLedgerError] = useState('');
  useEffect(() => { setLedger(harvest); }, [harvest]);
  useEffect(() => {
    const params = new URLSearchParams();
    if (filter !== 'all') params.set('apiary_id', filter);
    if (range !== 'all') { const from = new Date(); from.setDate(from.getDate() - Number(range)); params.set('from', from.toISOString()); }
    request(`/api/harvest${params.size ? `?${params}` : ''}`).then((data) => { setLedger(data); setLedgerError(''); }).catch((e) => setLedgerError(e.message));
  }, [filter, range, request]);
  const totals = ledger.totals || [];
  const apiaryMap = Object.fromEntries(apiaries.map((a) => [a._id, a.name]));
  const agents = [...new Set([
    ...totals.map((x) => x._id.technician_id), ...inspections.map((x) => x.technician_id), ...hiveActivity.map((x) => x.technician_id),
    ...hives.map((x) => x.updated_by), ...(audits.suspicious_inspections || []).map((x) => x.technician_id),
  ].filter(Boolean))].sort();
  const filtered = totals.filter((x) => (agent === 'all' || x._id.technician_id === agent) && `${apiaryMap[x._id.apiary_id] || x._id.apiary_id} ${x._id.technician_id}`.toLowerCase().includes(query.toLowerCase()));
  const cutoff = range === 'all' ? null : new Date(Date.now() - Number(range) * 86400000);
  const withinFilters = (row) => (filter === 'all' || row.apiary_id === filter || row.source_apiary_id === filter || row.target_apiary_id === filter) && (agent === 'all' || row.technician_id === agent) && (!cutoff || new Date(row.client_timestamp || row.updatedAt) >= cutoff);
  const suspicious = [...(audits.suspicious_inspections || []), ...(audits.flagged_movements || [])].filter(withinFilters);
  const activityRows = [
    ...inspections.map((item) => ({ id: `inspection-${item._id}`, type: 'Inspection', record: item.hive_id, apiary_id: item.apiary_id, technician_id: item.technician_id, timestamp: item.client_timestamp, detail: `${money(item.honey_harvest_kg)} harvested${item.notes ? ` · ${item.notes}` : ''}`, flags: item.flags || [] })),
    ...hiveActivity.map((item) => {
      const fields = (item.changed_fields || []).filter((field) => field !== 'created');
      const values = item.values || {};
      const detail = fields.length ? fields.map((field) => `${field.replaceAll('_', ' ')}: ${Array.isArray(values[field]) ? values[field].join(', ') : values[field] ?? 'updated'}`).join(' · ') : 'New hive record';
      return { id: `hive-${item._id}`, type: item.action === 'CREATE' ? 'Hive added' : 'Hive update', record: item.hive_id, apiary_id: item.apiary_id, technician_id: item.technician_id, timestamp: item.client_timestamp, detail, flags: [] };
    }),
    ...hives.filter((item) => item.updated_by && !hiveActivity.some((event) => event.hive_id === item._id)).map((item) => ({ id: `hive-latest-${item._id}`, type: item.updated_fields?.includes('created') ? 'Hive added' : 'Hive update', record: item._id, apiary_id: item.apiary_id, technician_id: item.updated_by, timestamp: item.updatedAt, detail: item.updated_fields?.filter((field) => field !== 'created').join(', ') || 'New hive record', flags: [] })),
  ].filter((row) => withinFilters({ ...row, client_timestamp: row.timestamp }) && (agent === 'all' || row.technician_id === agent)).sort((a, b) => new Date(b.timestamp || 0) - new Date(a.timestamp || 0));
  const gross = filtered.reduce((s, x) => s + Number(x.honey_kg || 0), 0);
  const inspectionCount = filtered.reduce((s, x) => s + Number(x.inspection_count || 0), 0);
  const rangeLabel = range === 'all' ? 'All available records' : `Last ${range} days`;
  return <><section className="ledger-toolbar"><div className="filter-title"><SlidersHorizontal size={16}/><span>Filters</span></div><div className="filter-control"><label>Apiary</label><select value={filter} onChange={(e) => setFilter(e.target.value)}><option value="all">All apiaries</option>{apiaries.map((a) => <option key={a._id} value={a._id}>{a.name}</option>)}</select></div><div className="filter-control"><label>Field agent</label><select value={agent} onChange={(e) => setAgent(e.target.value)}><option value="all">All agents</option>{agents.map((name) => <option key={name} value={name}>{name}</option>)}</select></div><div className="filter-control"><label>Date range</label><select value={range} onChange={(e) => setRange(e.target.value)}><option value="all">All available</option><option value="7">Last 7 days</option><option value="30">Last 30 days</option></select></div><div className="search-box ledger-search"><Search size={15}/><input placeholder="Search agent or apiary" value={query} onChange={(e) => setQuery(e.target.value)}/></div><button className="icon-button ledger-refresh" onClick={refresh} aria-label="Refresh field data"><RefreshCw size={16}/></button></section>
    <div className="ledger-stats"><Stat icon={Leaf} label="Filtered harvest" value={money(gross)} sub={rangeLabel} tone="green"/><Stat icon={ClipboardCheck} label="Inspections" value={inspectionCount} sub="Synced field records" tone="blue"/><Stat icon={AlertTriangle} label="Flagged records" value={suspicious.length} sub="Requires review" tone="rose"/></div>
    <section className="panel ledger-panel"><div className="panel-head"><div><h2>Harvest totals</h2><p>Grouped by apiary and field agent.</p></div><span className="source-tag"><Cloud size={13}/> SERVER DATA</span></div>{ledgerError && <div className="alert error-alert"><AlertTriangle size={15}/><span>{ledgerError}</span></div>}<div className="table-wrap"><table><thead><tr><th>APIARY</th><th>FIELD AGENT</th><th>INSPECTIONS</th><th>HARVEST</th><th>SHARE</th></tr></thead><tbody>{filtered.map((x) => { const share = gross ? Number(x.honey_kg || 0) / gross * 100 : 0; return <tr key={`${x._id.apiary_id}-${x._id.technician_id}`}><td><div className="table-primary"><Flower2 size={13}/>{apiaryMap[x._id.apiary_id] || x._id.apiary_id}</div></td><td>{x._id.technician_id}</td><td>{x.inspection_count}</td><td><b>{money(x.honey_kg)}</b></td><td><div className="share-cell"><span className="share-track"><i style={{ width: `${share}%` }}/></span><small>{share.toFixed(0)}%</small></div></td></tr>; })}{!filtered.length && <tr><td colSpan="5" className="empty-cell">No harvest totals match these filters.</td></tr>}</tbody></table></div></section>
    <section className="panel audit-panel"><div className="panel-head"><div><h2>Field activity</h2><p>Inspections and hive changes synced from the mobile app.</p></div><span className="soft-badge">{activityRows.length} records</span></div>{activityRows.length ? <div className="table-wrap"><table><thead><tr><th>ACTIVITY</th><th>APIARY</th><th>FIELD AGENT</th><th>DETAILS</th><th>UPDATED · IST</th></tr></thead><tbody>{activityRows.slice(0, 100).map((row) => <tr key={row.id}><td><div className="activity-record">{row.type === 'Inspection' ? <ClipboardCheck size={15}/> : <Bug size={15}/>}<span>{row.type}<b>{row.record}</b></span></div></td><td><div className="table-primary"><Flower2 size={13}/>{apiaryMap[row.apiary_id] || row.apiary_id || '—'}</div></td><td>{row.technician_id || 'Unknown agent'}</td><td>{row.detail || '—'}{row.flags.length > 0 && <div className="flag-list">{row.flags.map((flag) => <span className="flag-chip" key={flag}>{flag}</span>)}</div>}</td><td>{date(row.timestamp)}</td></tr>)}</tbody></table></div> : <Empty title="No matching field activity" text="Synced inspections and attributed hive updates will appear here."/>}</section>
    <section className="panel audit-panel"><div className="panel-head"><div><h2>Flagged records</h2><p>Inspections and hive movements marked for review.</p></div><span className="soft-badge red-badge"><AlertTriangle size={13}/>{suspicious.length} flagged</span></div>{suspicious.length ? <div className="table-wrap"><table><thead><tr><th>RECORD</th><th>TYPE</th><th>FIELD AGENT</th><th>FLAGS</th><th>CLIENT TIME</th></tr></thead><tbody>{suspicious.map((x) => <tr key={x._id}><td><b>{x.hive_id || (x.hive_ids || []).join(', ') || x._id}</b><small className="sub-id">{x._id}</small></td><td>{x.hive_ids ? 'Movement' : 'Inspection'}</td><td>{x.technician_id || '—'}</td><td><div className="flag-list">{(x.flags || []).map((f) => <span className="flag-chip" key={f}>{f}</span>)}</div></td><td>{date(x.client_timestamp)}</td></tr>)}</tbody></table></div> : <Empty title="No flagged records" text="Records flagged by server checks will appear here."/>}</section>
  </>;
}

function Empty({ title, text }) { return <div className="empty-state"><div className="empty-icon"><Flower2 size={18}/></div><b>{title}</b><p>{text}</p></div>; }

export default App;
