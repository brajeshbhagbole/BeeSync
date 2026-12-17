import { useEffect, useState } from 'react';
import { Activity, Bug, ChevronDown, Flower2, Leaf, Plane, Truck } from 'lucide-react';
import IndiaMap from './IndiaMap.jsx';

const getPoint = (point) => point?.type === 'Point' && point.coordinates?.length === 2 ? point.coordinates : [];
const stamp = (value) => value ? new Date(value).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' }) : '—';

export default function OperationsMap({ dashboard, detail, apiaries, selected, setSelected, selectedName, lastUpdated, request }) {
  const [radius, setRadius] = useState(3000);
  const [nearby, setNearby] = useState(null);
  const [layers, setLayers] = useState({ apiaries: true, hives: true, crops: true, drone: true, movements: true });
  const selectedApiary = apiaries.find((apiary) => apiary._id === selected);
  const coordinates = getPoint(selectedApiary?.location);

  useEffect(() => {
    if (coordinates.length !== 2) { setNearby(null); return undefined; }
    let active = true;
    request(`/api/geospatial/nearby?longitude=${encodeURIComponent(coordinates[0])}&latitude=${encodeURIComponent(coordinates[1])}&radius_m=${radius}`)
      .then((data) => { if (active) setNearby(data.observations || []); })
      .catch(() => { if (active) setNearby(null); });
    return () => { active = false; };
  }, [request, selected, radius, coordinates[0], coordinates[1]]);

  const movements = detail?.movements || [];
  const crops = nearby ?? dashboard.crop_observations ?? [];
  const flights = dashboard.drone_flights || [];
  const hiveCount = (dashboard.hives || []).filter((hive) => !selected || hive.apiary_id === selected).length;
  const toggle = (key) => setLayers((value) => ({ ...value, [key]: !value[key] }));
  const apiaryName = (id) => apiaries.find((apiary) => apiary._id === id)?.name || id;

  const hivesByApiary = Object.fromEntries(apiaries.map((apiary) => [apiary._id, (dashboard.hives || []).filter((hive) => hive.apiary_id === apiary._id).length]));
  return <div className="map-page-grid">
    <section className="panel big-map-panel">
      <div className="panel-head map-controls"><div><h2>India operations map</h2><p>Apiary locations, colony counts, crop records, and drone coverage.</p></div>
        <div className="map-filter-group"><label className="select-wrap"><Flower2 size={15}/><select value={selected} onChange={(event) => setSelected(event.target.value)}><option value="">All apiaries · India</option>{apiaries.map((apiary) => <option key={apiary._id} value={apiary._id}>{apiary.name}</option>)}</select><ChevronDown size={14}/></label>
          <label className="select-wrap radius-select"><span className="radius-label">RADIUS</span><select value={radius} onChange={(event) => setRadius(Number(event.target.value))}><option value={1000}>1 km</option><option value={3000}>3 km</option><option value={5000}>5 km</option></select><ChevronDown size={14}/></label></div>
      </div>
      <div className="map-canvas"><IndiaMap apiaries={apiaries} hivesByApiary={layers.hives ? hivesByApiary : {}} selected={selected} movements={movements} crops={crops} flights={flights} layers={layers} onSelect={setSelected}/>
        <div className="map-legend"><span><Flower2 size={15}/>Apiary</span><span><Bug size={15}/>Hives</span><span><i className="legend-transfer"/>Transfer</span><span><Leaf size={15}/>Crop record</span><span><Plane size={15}/>Drone</span></div>
        {!apiaries.some((apiary) => getPoint(apiary.location).length === 2) && <div className="map-no-sites"><Flower2 size={16}/>Add GPS coordinates to an apiary to show it on the map.</div>}
      </div>
      <div className="map-footer"><span>OpenStreetMap · GPS / GeoJSON</span><span>{lastUpdated ? `Updated ${lastUpdated.toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' })} IST` : 'Waiting for API data'}</span></div>
    </section>

    <aside className="map-side">
      <section className="panel selected-site"><div className="panel-head"><div><span className="eyebrow">SELECTED APIARY</span><h2>{selected ? selectedName : 'India · all apiaries'}</h2></div><div className="site-icon"><Flower2 size={19}/></div></div>
        <div className="site-stats"><div><b>{hiveCount}</b><small><Bug size={11}/> Bee colonies</small></div><div><b>{movements.length}</b><small><Truck size={11}/> Transfers</small></div><div><b>{crops.length}</b><small><Leaf size={11}/> Crop records · {radius / 1000} km</small></div></div>
        <div className="coordinates"><span>GPS COORDINATES</span><b>{coordinates.length === 2 ? `${coordinates[1].toFixed(5)}° N, ${coordinates[0].toFixed(5)}° E` : 'No location saved'}</b><small>{[selectedApiary?.village, selectedApiary?.district, selectedApiary?.state].filter(Boolean).join(', ')}</small></div>
      </section>

      <section className="panel timeline-panel"><div className="panel-head"><div><h2>Hive transfer history</h2><p>Recent movements linked to this apiary</p></div><Truck size={17} className="muted"/></div>
        {movements.length ? <div className="timeline">{movements.slice(0, 6).map((movement) => <div className="timeline-row" key={movement._id}><div className="timeline-mark"><Truck size={13}/></div><div><b>{apiaryName(movement.source_apiary_id)} <span aria-hidden>→</span> {apiaryName(movement.target_apiary_id)}</b><small><Bug size={12}/> {movement.hive_ids?.length || 0} hives · {stamp(movement.client_timestamp)}</small>{movement.flags?.length > 0 && <span className="flag-chip">{movement.flags.join(', ')}</span>}</div></div>)}</div> : <div className="map-empty-copy"><b>No hive transfers recorded</b><span>Synced transfers from the mobile app will appear here.</span></div>}
      </section>

      <section className="panel layer-panel"><div className="panel-head"><div><h2>Map layers</h2><p>Show or hide map data</p></div></div>
        <Layer label="Apiary sites" detail={`${apiaries.length} active sites`} icon={<Flower2 size={15}/>} active={layers.apiaries} onClick={() => toggle('apiaries')}/>
        <Layer label="Hive colonies" detail={`${hiveCount} colonies · located at apiary`} icon={<Bug size={15}/>} active={layers.hives} onClick={() => toggle('hives')}/>
        <Layer label="Crop observations" detail={`${crops.length} records · ${radius / 1000} km`} icon={<Leaf size={15}/>} active={layers.crops} onClick={() => toggle('crops')}/>
        <Layer label="Drone surveys" detail={`${flights.length} flight records`} icon={<Plane size={15}/>} active={layers.drone} onClick={() => toggle('drone')}/>
        <Layer label="Hive transfers" detail={`${movements.length} selected-site movements`} icon={<Truck size={15}/>} active={layers.movements} onClick={() => toggle('movements')}/>
      </section>
    </aside>
  </div>;
}

function Layer({ label, detail, icon, active, onClick }) {
  return <button className="layer-row layer-button" type="button" aria-pressed={active} onClick={onClick}><span className={`layer-icon ${label.includes('Sentinel') ? 'crop' : label.includes('Drone') ? 'drone' : 'move'}`}>{icon}</span><span className="layer-copy"><b>{label}</b><small>{detail}</small></span><span className={`layer-toggle ${active ? 'on' : ''}`} aria-hidden="true"/></button>;
}
