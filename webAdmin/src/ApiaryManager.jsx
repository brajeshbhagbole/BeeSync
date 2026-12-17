import { useMemo, useState } from 'react';
import { Archive, Bug, Flower2, MapPin, Pencil, Plus, Search, X } from 'lucide-react';

const statesAndUTs = [
  'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh',
  'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland',
  'Odisha', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
  'Andaman and Nicobar Islands', 'Chandigarh', 'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Jammu and Kashmir',
  'Ladakh', 'Lakshadweep', 'Puducherry',
];

const emptyForm = { name: '', state: 'Delhi', district: '', village: '', pincode: '', latitude: '', longitude: '', boundary: '' };
const indiaDate = (value) => value ? new Date(value).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric' }) : '—';

export default function ApiaryManager({ apiaries = [], hives = [], request, refresh, onNotice }) {
  const [search, setSearch] = useState('');
  const [stateFilter, setStateFilter] = useState('All states');
  const [editing, setEditing] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const filtered = useMemo(() => apiaries.filter((a) => {
    const matchesState = stateFilter === 'All states' || a.state === stateFilter;
    const needle = `${a.name} ${a.village} ${a.district} ${a.state} ${a.pincode}`.toLowerCase();
    return matchesState && needle.includes(search.trim().toLowerCase());
  }), [apiaries, search, stateFilter]);

  function openNew() { setEditing(null); setForm(emptyForm); setFormError(''); setFormOpen(true); }
  function openEdit(apiary) {
    const [longitude = '', latitude = ''] = apiary.location?.coordinates || [];
    setEditing(apiary);
    setForm({ name: apiary.name || '', state: apiary.state || 'Delhi', district: apiary.district || '', village: apiary.village || '', pincode: apiary.pincode || '', latitude: String(latitude || ''), longitude: String(longitude || ''), boundary: apiary.boundary ? JSON.stringify(apiary.boundary, null, 2) : '' });
    setFormError('');
    setFormOpen(true);
  }

  async function save(event) {
    event.preventDefault(); setSaving(true); setFormError('');
    try {
      let boundary;
      if (form.boundary.trim()) {
        boundary = JSON.parse(form.boundary);
        if (!['Polygon', 'MultiPolygon'].includes(boundary.type)) throw new Error('Boundary must be a GeoJSON Polygon or MultiPolygon.');
      }
      const payload = {
        name: form.name.trim(), state: form.state, district: form.district.trim(), village: form.village.trim(),
        pincode: form.pincode.trim(), location: { type: 'Point', coordinates: [Number(form.longitude), Number(form.latitude)] }, boundary,
      };
      await request(editing ? `/api/apiaries/${encodeURIComponent(editing._id)}` : '/api/apiaries', {
        method: editing ? 'PATCH' : 'POST', body: JSON.stringify(payload),
      });
      setEditing(null); setForm(emptyForm); setFormOpen(false); onNotice(editing ? 'Apiary details updated' : 'Apiary added'); await refresh();
    } catch (error) { setFormError(error.message || 'Could not save apiary.'); }
    finally { setSaving(false); }
  }

  async function archive(apiary) {
    const count = hives.filter((hive) => hive.apiary_id === apiary._id).length;
    if (count) { onNotice(`Move ${count} ${count === 1 ? 'hive' : 'hives'} to another apiary before removing this site.`); return; }
    if (!window.confirm(`Remove ${apiary.name} from the active apiary list? Inspection and movement history will be kept.`)) return;
    try {
      await request(`/api/apiaries/${encodeURIComponent(apiary._id)}`, { method: 'DELETE' });
      onNotice('Apiary removed from the active list. Its history is retained.'); await refresh();
    } catch (error) { onNotice(error.message || 'Could not remove apiary.'); }
  }

  return <>
    <div className="apiary-toolbar panel">
      <div className="apiary-count"><span className="apiary-count-mark"><Flower2 size={16}/></span><div><b>{apiaries.length} active apiary{apiaries.length === 1 ? '' : 'ies'}</b><small>India field register · IST (UTC+5:30)</small></div></div>
      <div className="apiary-filters"><label className="apiary-search"><Search size={15}/><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Name, village, or district" aria-label="Search apiaries"/></label><select value={stateFilter} onChange={(e) => setStateFilter(e.target.value)} aria-label="Filter by state"><option>All states</option>{statesAndUTs.map((state) => <option key={state}>{state}</option>)}</select><button className="button button-primary" onClick={openNew}><Plus size={15}/> Add apiary</button></div>
    </div>

    <section className="panel apiary-register">
      <div className="panel-head"><div><h2>Apiary register</h2><p>Field sites by state, district and village</p></div><span className="india-chip"><i/> India · {filtered.length} shown</span></div>
      {filtered.length ? <div className="apiary-grid">{filtered.map((apiary) => {
        const hiveCount = hives.filter((hive) => hive.apiary_id === apiary._id).length;
        const [lng, lat] = apiary.location?.coordinates || [];
        return <article className="apiary-card" key={apiary._id}>
          <div className="apiary-card-top"><div className="apiary-emblem"><Flower2 size={17}/></div><div className="apiary-card-actions"><button className="icon-button" onClick={() => openEdit(apiary)} aria-label={`Edit ${apiary.name}`} title="Edit"><Pencil size={14}/></button><button className="icon-button archive-action" onClick={() => archive(apiary)} aria-label={`Remove ${apiary.name}`} title="Remove from active list"><Archive size={14}/></button></div></div>
          <h3>{apiary.name}</h3><p className="apiary-place">{[apiary.village, apiary.district, apiary.state].filter(Boolean).join(', ') || 'India · address details not added'}</p>
          <div className="apiary-card-facts"><div><b className="hive-total"><Bug size={12}/>{hiveCount}</b><small>Hives</small></div><div><b>{lat != null && lng != null ? `${Number(lat).toFixed(3)}° N` : '—'}</b><small>Latitude</small></div><div><b>{lat != null && lng != null ? `${Number(lng).toFixed(3)}° E` : '—'}</b><small>Longitude</small></div></div>
          <div className="apiary-card-foot"><span>{apiary.pincode ? `PIN ${apiary.pincode}` : 'India'} · Site updated {indiaDate(apiary.updatedAt || apiary.createdAt)}</span><span className="active-site"><i/> Active</span></div>
        </article>;
      })}</div> : <div className="apiary-empty"><div className="apiary-empty-icon"><Flower2 size={20}/></div><b>{apiaries.length ? 'No apiaries match this search' : 'No apiaries registered'}</b><p>{apiaries.length ? 'Change the search or state filter.' : 'Add a field site with its state, district, village, and GPS location.'}</p>{!apiaries.length && <button className="button button-primary" onClick={openNew}><Plus size={15}/> Add first apiary</button>}</div>}
    </section>

    <ApiaryForm open={formOpen} editing={editing} form={form} setForm={setForm} formError={formError} saving={saving} onClose={() => { setEditing(null); setForm(emptyForm); setFormError(''); setFormOpen(false); }} onSave={save}/>
  </>;
}

function ApiaryForm({ open, editing, form, setForm, formError, saving, onClose, onSave }) {
  if (!open) return null;
  const update = (key) => (event) => setForm((value) => ({ ...value, [key]: event.target.value }));
  return <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><section className="apiary-modal" role="dialog" aria-modal="true" aria-labelledby="apiary-modal-title">
    <header className="apiary-modal-head"><div><span className="form-eyebrow">INDIA FIELD REGISTER</span><h2 id="apiary-modal-title">{editing ? 'Edit apiary' : 'Add apiary'}</h2><p>Enter the site details and GPS location.</p></div><button className="icon-button" onClick={onClose} aria-label="Close form"><X size={18}/></button></header>
    <form onSubmit={onSave}>
      <div className="form-grid"><label className="field wide"><span>Apiary name <b>*</b></span><input required maxLength={80} value={form.name} onChange={update('name')} placeholder="Example: Najafgarh Apiary"/></label><label className="field"><span>State / UT <b>*</b></span><select required value={form.state} onChange={update('state')}>{statesAndUTs.map((state) => <option key={state}>{state}</option>)}</select></label><label className="field"><span>District <b>*</b></span><input required maxLength={80} value={form.district} onChange={update('district')} placeholder="South West Delhi"/></label><label className="field"><span>Village / locality <b>*</b></span><input required maxLength={80} value={form.village} onChange={update('village')} placeholder="Najafgarh"/></label><label className="field"><span>PIN code</span><input inputMode="numeric" maxLength={6} pattern="[0-9]{6}" value={form.pincode} onChange={update('pincode')} placeholder="110043"/></label></div>
      <div className="gps-heading"><div className="gps-icon"><MapPin size={16}/></div><div><b>GPS coordinates</b><small>Latitude and longitude in decimal degrees</small></div></div>
      <div className="form-grid gps-grid"><label className="field"><span>Latitude <b>*</b></span><input required type="number" step="any" min="6" max="38.6" value={form.latitude} onChange={update('latitude')} placeholder="28.6139"/></label><label className="field"><span>Longitude <b>*</b></span><input required type="number" step="any" min="68" max="98" value={form.longitude} onChange={update('longitude')} placeholder="76.9800"/></label></div>
      <details className="boundary-details"><summary>Optional: site boundary GeoJSON</summary><textarea value={form.boundary} onChange={update('boundary')} spellCheck="false" placeholder={'{"type":"Polygon","coordinates":[[[76.97,28.60],[76.99,28.60],[76.99,28.62],[76.97,28.60]]]}'}/><small>Enter a Polygon or MultiPolygon to display the site boundary on the map.</small></details>
      {formError && <div className="form-error">{formError}</div>}
      <footer className="apiary-form-actions"><button type="button" className="button button-secondary" onClick={onClose}>Cancel</button><button type="submit" className="button button-primary" disabled={saving}>{saving ? 'Saving…' : editing ? 'Save changes' : 'Add apiary'}</button></footer>
    </form>
  </section></div>;
}
