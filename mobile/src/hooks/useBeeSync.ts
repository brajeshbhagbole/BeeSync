import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert } from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import { captureCompressedPhoto, captureCurrentLocation } from '../media';
import {
  createHive,
  createInspection,
  createMovement,
  initializeDatabase,
  listApiaries,
  listHives,
  listInspections,
  listMovements,
  pendingCount,
  updateHive,
} from '../database';
import type { Apiary, Hive, HiveMovementRecord, Inspection } from '../database';
import { syncPending } from '../sync';
import type { BeeSyncTab } from '../components/BottomTabBar';

type LocationPurpose = 'inspection' | 'departure' | 'arrival';
type MovementCoordinates = {
  departure_lat: number;
  departure_lng: number;
  arrival_lat: number;
  arrival_lng: number;
};

export function useBeeSync() {
  const [ready, setReady] = useState(false);
  const [tab, setTab] = useState<BeeSyncTab>('Overview');
  const [apiaries, setApiaries] = useState<Apiary[]>([]);
  const [hives, setHives] = useState<Hive[]>([]);
  const [inspections, setInspections] = useState<Inspection[]>([]);
  const [movements, setMovements] = useState<HiveMovementRecord[]>([]);
  const [queue, setQueue] = useState(0);
  const [busy, setBusy] = useState(false);
  const [apiUrl, setApiUrl] = useState('http://localhost:4000');

  const [apiaryId, setApiaryId] = useState('');
  const [hiveId, setHiveId] = useState('');
  const [editingHiveId, setEditingHiveId] = useState<string | null>(null);
  const [editQueen, setEditQueen] = useState('');
  const [editFrames, setEditFrames] = useState('');
  const [editBrood, setEditBrood] = useState('');
  const [editHoney, setEditHoney] = useState('');
  const [editPests, setEditPests] = useState('');
  const [queenStatus, setQueenStatus] = useState('ACTIVE');
  const [frames, setFrames] = useState('8');
  const [brood, setBrood] = useState('3');
  const [honey, setHoney] = useState('0');
  const [pests, setPests] = useState('');

  const [inspectionHoney, setInspectionHoney] = useState('');
  const [inspectionNotes, setInspectionNotes] = useState('');
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);

  const [moveHiveIds, setMoveHiveIds] = useState<string[]>([]);
  const [targetApiaryId, setTargetApiaryId] = useState('');
  const [movementNotes, setMovementNotes] = useState('');
  const [departureLatitude, setDepartureLatitude] = useState('');
  const [departureLongitude, setDepartureLongitude] = useState('');
  const [arrivalLatitude, setArrivalLatitude] = useState('');
  const [arrivalLongitude, setArrivalLongitude] = useState('');

  const [online, setOnline] = useState(false);
  const [locationBusy, setLocationBusy] = useState(false);
  const autoSyncing = useRef(false);

  const refresh = useCallback(() => {
    const nextApiaries = listApiaries();
    const nextHives = listHives();

    setApiaries(nextApiaries);
    setHives(nextHives);
    setInspections(listInspections());
    setMovements(listMovements());
    setQueue(pendingCount());
    setApiaryId(current => nextApiaries.some(item => item.id === current) ? current : nextApiaries[0]?.id || '');
    setHiveId(current => nextHives.some(item => item.id === current) ? current : nextHives[0]?.id || '');
    setTargetApiaryId(current => nextApiaries.some(item => item.id === current)
      ? current
      : nextApiaries.find(item => item.id !== nextApiaries[0]?.id)?.id || '');
  }, []);

  useEffect(() => {
    initializeDatabase()
      .then(() => {
        refresh();
        setReady(true);
      })
      .catch(error => Alert.alert('Local database error', String(error)));
  }, [refresh]);

  useEffect(() => NetInfo.addEventListener(state => {
    const connected = state.isConnected === true && state.isInternetReachable !== false;
    setOnline(connected);

    if (connected && ready && !autoSyncing.current) {
      autoSyncing.current = true;
      syncPending(apiUrl.trim())
        .then(refresh)
        .catch(() => undefined)
        .finally(() => { autoSyncing.current = false; });
    }
  }), [ready, apiUrl, refresh]);

  const captureLocation = async (purpose: LocationPurpose = 'inspection') => {
    setLocationBusy(true);
    try {
      const point = await captureCurrentLocation();
      const lat = point.latitude.toFixed(6);
      const lng = point.longitude.toFixed(6);

      if (purpose === 'departure') {
        setDepartureLatitude(lat);
        setDepartureLongitude(lng);
      } else if (purpose === 'arrival') {
        setArrivalLatitude(lat);
        setArrivalLongitude(lng);
      } else {
        setLatitude(lat);
        setLongitude(lng);
      }

      const label = purpose === 'departure' ? 'Departure GPS captured'
        : purpose === 'arrival' ? 'Arrival GPS captured' : 'Location captured';
      Alert.alert(label, `${point.latitude.toFixed(5)}, ${point.longitude.toFixed(5)}`);
    } catch (error) {
      Alert.alert('Location unavailable', error instanceof Error ? error.message : 'Try again when GPS is available.');
    } finally {
      setLocationBusy(false);
    }
  };

  const capturePhoto = async () => {
    if (photos.length >= 3) {
      Alert.alert('Photo limit reached', 'An inspection can have up to 3 photos.');
      return;
    }

    try {
      const path = await captureCompressedPhoto();
      if (path) setPhotos(current => [...current, path]);
    } catch (error) {
      Alert.alert('Camera unavailable', error instanceof Error ? error.message : 'Try again.');
    }
  };

  const runSync = async () => {
    setBusy(true);
    try {
      const result = await syncPending(apiUrl.trim());
      refresh();
      Alert.alert('Sync complete', `${result.synced} uploaded · ${result.pulled} server records refreshed · ${result.conflicts} conflicts · ${result.failed} failed`);
    } catch (error) {
      Alert.alert('Sync is waiting', error instanceof Error ? error.message : 'Check your connection and server URL.');
    } finally {
      setBusy(false);
    }
  };

  const submitHive = () => {
    if (!apiaryId) return;

    createHive({
      apiary_id: apiaryId,
      queen_status: queenStatus.trim() || 'UNKNOWN',
      frame_count: Math.max(0, Number(frames) || 0),
      brood_score: Math.min(5, Math.max(0, Number(brood) || 0)),
      honey_kg: Math.max(0, Number(honey) || 0),
      pest_flags: pests.split(',').map(value => value.trim()).filter(Boolean),
    });
    setHoney('0');
    setPests('');
    refresh();
    setTab('Hives');
  };

  const submitInspection = () => {
    if (!hiveId) {
      Alert.alert('Choose a hive', 'Select a hive before saving the inspection.');
      return;
    }

    try {
      createInspection({
        hive_id: hiveId,
        honey_kg: Math.max(0, Number(inspectionHoney) || 0),
        notes: inspectionNotes.trim(),
        latitude: latitude ? Number(latitude) : null,
        longitude: longitude ? Number(longitude) : null,
        media: photos,
      });
      setInspectionHoney('');
      setInspectionNotes('');
      setPhotos([]);
      refresh();
      Alert.alert('Saved on this device', 'The inspection is in the offline sync queue.');
      setTab('Overview');
    } catch (error) {
      Alert.alert('Could not save', error instanceof Error ? error.message : 'Try again.');
    }
  };

  const openHiveEditor = (hive: Hive) => {
    setEditingHiveId(hive.id);
    setEditQueen(hive.queen_status);
    setEditFrames(String(hive.frame_count));
    setEditBrood(String(hive.brood_score));
    setEditHoney(String(hive.honey_kg));
    setEditPests(hive.pest_flags.join(', '));
  };

  const saveHiveEdits = (hive: Hive) => {
    updateHive({
      ...hive,
      queen_status: editQueen.trim() || 'UNKNOWN',
      frame_count: Math.max(0, Number(editFrames) || 0),
      brood_score: Math.min(5, Math.max(0, Number(editBrood) || 0)),
      honey_kg: Math.max(0, Number(editHoney) || 0),
      pest_flags: editPests.split(',').map(value => value.trim()).filter(Boolean),
      sync_state: 'PENDING',
    });
    setEditingHiveId(null);
    refresh();
  };

  const toggleMoveHive = (hive: Hive) => {
    setMoveHiveIds(current => {
      if (current.includes(hive.id)) return current.filter(id => id !== hive.id);

      const firstHive = hives.find(item => item.id === current[0]);
      if (firstHive && firstHive.apiary_id !== hive.apiary_id) {
        Alert.alert('One source apiary at a time', 'Select hives from the same apiary for this movement.');
        return current;
      }

      return [...current, hive.id];
    });
  };

  const submitMovement = (points: MovementCoordinates) => {
    const selectedHives = hives.filter(item => moveHiveIds.includes(item.id));
    const sourceApiaryId = selectedHives[0]?.apiary_id;

    if (selectedHives.length === 0 || !sourceApiaryId) {
      Alert.alert('Choose hives', 'Select one or more hives to move.');
      return;
    }
    if (!targetApiaryId || targetApiaryId === sourceApiaryId) {
      Alert.alert('Choose destination', 'Select a different apiary as the destination.');
      return;
    }

    try {
      createMovement({
        source_apiary_id: sourceApiaryId,
        target_apiary_id: targetApiaryId,
        hive_ids: moveHiveIds,
        notes: movementNotes.trim(),
        departure_lat: points.departure_lat,
        departure_lng: points.departure_lng,
        arrival_lat: points.arrival_lat,
        arrival_lng: points.arrival_lng,
      });
      setMovementNotes('');
      setMoveHiveIds([]);
      setDepartureLatitude('');
      setDepartureLongitude('');
      setArrivalLatitude('');
      setArrivalLongitude('');
      refresh();
      Alert.alert('Movement saved', 'The hive location changed locally and is queued for sync.');
      setTab('Hives');
    } catch (error) {
      Alert.alert('Could not save', error instanceof Error ? error.message : 'Try again.');
    }
  };

  return {
    ready, tab, setTab, apiaries, hives, inspections, movements, queue, busy, apiUrl, setApiUrl,
    apiaryId, setApiaryId, hiveId, setHiveId, editingHiveId, setEditingHiveId,
    editQueen, setEditQueen, editFrames, setEditFrames, editBrood, setEditBrood, editHoney, setEditHoney,
    editPests, setEditPests, queenStatus, setQueenStatus, frames, setFrames, brood, setBrood,
    honey, setHoney, pests, setPests, inspectionHoney, setInspectionHoney, inspectionNotes, setInspectionNotes,
    latitude, setLatitude, longitude, setLongitude, photos, setPhotos, online, locationBusy,
    moveHiveIds, targetApiaryId, setTargetApiaryId, movementNotes, setMovementNotes,
    departureLatitude, setDepartureLatitude, departureLongitude, setDepartureLongitude,
    arrivalLatitude, setArrivalLatitude, arrivalLongitude, setArrivalLongitude,
    refresh, captureLocation, capturePhoto, runSync, submitHive, submitInspection,
    openHiveEditor, saveHiveEdits, toggleMoveHive, submitMovement,
  };
}
