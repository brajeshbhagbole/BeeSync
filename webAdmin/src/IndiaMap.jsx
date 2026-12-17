import { createElement, useEffect, useMemo } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Bug, Flower2, Leaf, Plane } from 'lucide-react';
import L from 'leaflet';
import { GeoJSON, MapContainer, TileLayer, useMap } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';

const feature = (geometry, properties) => geometry ? ({ type: 'Feature', geometry, properties }) : null;
const pointOf = (value) => value?.type === 'Point' && Array.isArray(value.coordinates) ? value.coordinates : null;

export default function IndiaMap({ apiaries = [], hivesByApiary = {}, selected = '', movements = [], crops = [], flights = [], layers, onSelect }) {
  const selectedApiary = apiaries.find((apiary) => apiary._id === selected);
  const selectedCoordinates = pointOf(selectedApiary?.location);

  const apiaryFeatures = useMemo(() => apiaries.flatMap((apiary) => [
    feature(apiary.location, { kind: 'apiary', id: apiary._id, name: apiary.name, selected: apiary._id === selected, hive_count: hivesByApiary[apiary._id] || 0 }),
    feature(apiary.boundary, { kind: 'apiary-boundary', id: apiary._id, name: `${apiary.name} boundary` }),
  ].filter(Boolean)), [apiaries, selected, hivesByApiary]);

  const cropFeatures = useMemo(() => crops.flatMap((crop) => {
    const geometry = crop.geometry;
    const label = crop.crop_type || crop.source || 'Crop observation';
    if (!geometry) return [];
    const rows = [feature(geometry, { kind: 'crop', id: crop._id, name: label, risk: crop.risk })];
    if (geometry.type !== 'Point') {
      const center = L.geoJSON(geometry).getBounds().getCenter();
      if (Number.isFinite(center.lat) && Number.isFinite(center.lng)) rows.push(feature({ type: 'Point', coordinates: [center.lng, center.lat] }, { kind: 'crop-marker', id: crop._id, name: label }));
    }
    return rows;
  }), [crops]);

  const droneFeatures = useMemo(() => flights.flatMap((flight) => {
    const geometry = flight.bounding_box;
    if (!geometry) return [];
    const rows = [feature(geometry, { kind: 'drone', id: flight._id, name: 'Drone survey' })];
    if (geometry.type !== 'Point') {
      const center = L.geoJSON(geometry).getBounds().getCenter();
      if (Number.isFinite(center.lat) && Number.isFinite(center.lng)) rows.push(feature({ type: 'Point', coordinates: [center.lng, center.lat] }, { kind: 'drone-marker', id: flight._id, name: 'Drone survey' }));
    }
    return rows;
  }), [flights]);

  const movementFeatures = useMemo(() => movements.map((movement) => {
    const from = pointOf(movement.departure); const to = pointOf(movement.arrival);
    return from && to ? feature({ type: 'LineString', coordinates: [from, to] }, { kind: 'movement', id: movement._id, name: `${movement.hive_ids?.length || 0} hives transferred` }) : null;
  }).filter(Boolean), [movements]);

  const allFeatures = useMemo(() => [
    ...(layers.apiaries ? apiaryFeatures : []), ...(layers.crops ? cropFeatures : []),
    ...(layers.drone ? droneFeatures : []), ...(layers.movements ? movementFeatures : []),
  ], [layers, apiaryFeatures, cropFeatures, droneFeatures, movementFeatures]);
  const collection = useMemo(() => ({ type: 'FeatureCollection', features: allFeatures }), [allFeatures]);
  const collectionKey = JSON.stringify(collection);

  return <MapContainer className="india-leaflet" center={selectedCoordinates ? [selectedCoordinates[1], selectedCoordinates[0]] : [22.8, 79]} zoom={selectedCoordinates ? 11 : 5} scrollWheelZoom>
    <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"/>
    <FitIndiaViewport collection={collection} selectedCoordinates={selectedCoordinates}/>
    <GeoJSON key={collectionKey} data={collection} style={styleFor} pointToLayer={(item, latlng) => pointToLayer(item, latlng, hivesByApiary)} onEachFeature={(item, layer) => {
      const label = item.properties?.name;
      if (label) layer.bindTooltip(label, { direction: 'top', sticky: true });
      if (item.properties?.kind === 'apiary') layer.on('click', () => onSelect?.(item.properties.id));
    }}/>
  </MapContainer>;
}

function pointToLayer(item, latlng, hivesByApiary) {
  const props = item.properties || {};
  const kind = props.kind;
  const selected = props.selected;
  if (!['apiary', 'crop-marker', 'drone-marker'].includes(kind)) return L.circleMarker(latlng, { radius: 7, color: '#fff', weight: 2, fillColor: '#0d9488', fillOpacity: 1 });
  const Icon = kind === 'apiary' ? Flower2 : kind === 'crop-marker' ? Leaf : Plane;
  const tone = kind === 'apiary' ? 'apiary' : kind === 'crop-marker' ? 'crop' : 'drone';
  const count = kind === 'apiary' && Object.prototype.hasOwnProperty.call(hivesByApiary, props.id) ? hivesByApiary[props.id] : null;
  const markup = renderToStaticMarkup(createElement(Icon, { size: 18, strokeWidth: 2.2, 'aria-hidden': true }));
  const hiveMarkup = renderToStaticMarkup(createElement(Bug, { size: 10, strokeWidth: 2.2, 'aria-hidden': true }));
  const html = `<span class="map-marker ${tone}${selected ? ' selected' : ''}">${markup}${count !== null ? `<small>${hiveMarkup}${count}</small>` : ''}</span>`;
  return L.marker(latlng, { icon: L.divIcon({ className: 'map-icon-shell', html, iconSize: [40, 44], iconAnchor: [20, 22] }), keyboard: true, title: props.name || 'Map feature' });
}

function styleFor(item) {
  const kind = item.properties?.kind;
  if (kind === 'apiary-boundary') return { color: '#0d9488', weight: 2, fillColor: '#45a79c', fillOpacity: 0.1 };
  if (kind === 'crop') return { color: '#0f766e', weight: 2, fillColor: '#76b7a2', fillOpacity: 0.28, dashArray: '5 4' };
  if (kind === 'drone') return { color: '#e8540a', weight: 2, fillColor: '#f5a16d', fillOpacity: 0.2, dashArray: '6 4' };
  if (kind === 'movement') return { color: '#c45c32', weight: 4, opacity: 0.85, dashArray: '7 6' };
  return {};
}

function FitIndiaViewport({ collection, selectedCoordinates }) {
  const map = useMap();
  useEffect(() => {
    if (selectedCoordinates) { map.setView([selectedCoordinates[1], selectedCoordinates[0]], 11); return; }
    const bounds = L.geoJSON(collection).getBounds();
    if (bounds.isValid()) map.fitBounds(bounds.pad(0.18), { maxZoom: 7 });
    else map.setView([22.8, 79], 5);
  }, [map, collection, selectedCoordinates]);
  return null;
}
