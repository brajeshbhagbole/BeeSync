import React, { useEffect, useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { Apiary, Hive, HiveMovementRecord } from '../database';
import { Button, Field } from '../components/FormControls';
import { styles } from '../theme/styles';
import { SectionIntro } from '../components/SectionIntro';

type Props = { apiaries: Apiary[]; hives: Hive[]; moveHiveIds: string[]; toggleMoveHive: (hive: Hive) => void;
  targetApiaryId: string; setTargetApiaryId: (id: string) => void; movementNotes: string;
  captureLocation: (purpose: 'departure' | 'arrival') => void | Promise<void>;
  setMovementNotes: (value: string) => void; departureLatitude: string; setDepartureLatitude: (value: string) => void;
  departureLongitude: string; setDepartureLongitude: (value: string) => void; arrivalLatitude: string;
  setArrivalLatitude: (value: string) => void; arrivalLongitude: string; setArrivalLongitude: (value: string) => void;
  submitMovement: (points: { departure_lat: number; departure_lng: number; arrival_lat: number; arrival_lng: number }) => void; };

export function MoveScreen(props: Props) {
  const { apiaries, hives, moveHiveIds, toggleMoveHive, targetApiaryId, setTargetApiaryId, movementNotes, setMovementNotes, captureLocation, departureLatitude, setDepartureLatitude, departureLongitude, setDepartureLongitude, arrivalLatitude, setArrivalLatitude, arrivalLongitude, setArrivalLongitude, submitMovement } = props;
  const [capturingPurpose, setCapturingPurpose] = useState<'departure' | 'arrival' | null>(null);
  const sourceApiaryId = hives.find(hive => moveHiveIds.includes(hive.id))?.apiary_id;
  const sourceApiary = apiaries.find(apiary => apiary.id === sourceApiaryId);
  const destinations = apiaries.filter(apiary => !sourceApiaryId || apiary.id !== sourceApiaryId);

  useEffect(() => {
    if (!destinations.some(apiary => apiary.id === targetApiaryId)) setTargetApiaryId(destinations[0]?.id || '');
  }, [sourceApiaryId, apiaries, targetApiaryId, setTargetApiaryId]);
  const destinationApiary = apiaries.find(apiary => apiary.id === targetApiaryId);
  useEffect(() => {
    setDepartureLatitude(sourceApiary?.latitude == null ? '' : String(sourceApiary.latitude));
    setDepartureLongitude(sourceApiary?.longitude == null ? '' : String(sourceApiary.longitude));
  }, [sourceApiary?.id, sourceApiary?.latitude, sourceApiary?.longitude, setDepartureLatitude, setDepartureLongitude]);
  useEffect(() => {
    setArrivalLatitude(destinationApiary?.latitude == null ? '' : String(destinationApiary.latitude));
    setArrivalLongitude(destinationApiary?.longitude == null ? '' : String(destinationApiary.longitude));
  }, [destinationApiary?.id, destinationApiary?.latitude, destinationApiary?.longitude, setArrivalLatitude, setArrivalLongitude]);
  const captureMovementGps = async (purpose: 'departure' | 'arrival') => {
    if (capturingPurpose) return;
    setCapturingPurpose(purpose);
    try {
      await captureLocation(purpose);
    } finally {
      setCapturingPurpose(null);
    }
  };

  const saveMovement = () => {
    const points = {
      departure_lat: Number(departureLatitude),
      departure_lng: Number(departureLongitude),
      arrival_lat: Number(arrivalLatitude),
      arrival_lng: Number(arrivalLongitude),
    };
    const validIndiaPoint = (lat: number, lng: number) => Number.isFinite(lat) && Number.isFinite(lng) && lat >= 6 && lat <= 38.6 && lng >= 68 && lng <= 98;
    if (!validIndiaPoint(points.departure_lat, points.departure_lng)) return Alert.alert('Check departure GPS', 'Capture the phone GPS at departure or enter valid coordinates in India.');
    if (!validIndiaPoint(points.arrival_lat, points.arrival_lng)) return Alert.alert('Check arrival GPS', 'Capture the phone GPS at arrival or enter valid coordinates in India.');
    submitMovement(points);
  };
  return <><SectionIntro icon="move" title="Move hives" description="Record a transfer. The local register updates immediately." />
<View style={styles.formCard}>
  <Text style={styles.fieldLabel}>HIVES TO MOVE</Text>
  <View style={styles.choiceRow}>{hives.map(hive =>
    <Pressable key={hive.id} onPress={() => toggleMoveHive(hive)} style={[styles.choice, moveHiveIds.includes(hive.id) && styles.choiceActive]}>
      <Text style={[styles.choiceText, moveHiveIds.includes(hive.id) && styles.choiceActiveText]}>{moveHiveIds.includes(hive.id) ? '✓ ' : ''}{hive.id} · {hive.apiary_name}</Text>
    </Pressable>,
  )}</View>
  <Text style={styles.sectionHint}>{moveHiveIds.length} hive{moveHiveIds.length === 1 ? "" : "s"} selected</Text>
  <Text style={styles.fieldLabel}>MOVE FROM</Text>
  <Text style={styles.sectionHint}>{sourceApiary?.name || 'Select hives above to set the source apiary.'}</Text>
  <Text style={styles.fieldLabel}>MOVE TO · {destinations.length} AVAILABLE</Text>
  <View style={styles.choiceRow}>{destinations.map(item =>
    <Pressable key={item.id} onPress={() => setTargetApiaryId(item.id)} style={[styles.choice, targetApiaryId === item.id && styles.choiceActive]}>
      <Text style={[styles.choiceText, targetApiaryId === item.id && styles.choiceActiveText]}>{item.name}</Text>
    </Pressable>,
  )}{destinations.length === 0 && <Text style={styles.sectionHint}>Add another apiary before moving hives.</Text>}</View>
  <Field label="Transit notes" value={movementNotes} onChangeText={setMovementNotes} multiline />
  <Text style={styles.fieldLabel}>GPS CHECKPOINTS</Text>
  <Text style={styles.sectionHint}>Selected apiary coordinates fill automatically. Use GPS to replace them with the phone's current location, or edit the fields.</Text>
  <View style={styles.actionRow}>
    <View style={styles.flex}>
      <Button title={capturingPurpose === 'departure' ? 'Getting source GPS…' : 'Use source GPS'} icon="pin" onPress={() => captureMovementGps('departure')} secondary disabled={capturingPurpose !== null} />
    </View>
  </View>
  <View style={styles.actionRow}>
    <View style={styles.flex}>
      <Button title={capturingPurpose === 'arrival' ? 'Getting arrival GPS…' : 'Use destination GPS'} icon="pin" onPress={() => captureMovementGps('arrival')} secondary disabled={capturingPurpose !== null} />
    </View>
  </View>
  <View style={styles.inlineFields}>
    <View style={styles.flex}><Field label="Departure latitude" value={departureLatitude} onChangeText={setDepartureLatitude} keyboardType="decimal-pad" /></View>
    <View style={styles.flex}><Field label="Departure longitude" value={departureLongitude} onChangeText={setDepartureLongitude} keyboardType="decimal-pad" /></View>
  </View>
  <View style={styles.inlineFields}>
    <View style={styles.flex}><Field label="Arrival latitude" value={arrivalLatitude} onChangeText={setArrivalLatitude} keyboardType="decimal-pad" /></View>
    <View style={styles.flex}><Field label="Arrival longitude" value={arrivalLongitude} onChangeText={setArrivalLongitude} keyboardType="decimal-pad" /></View>
  </View>
  <Button title="Save movement offline" icon="arrow" onPress={saveMovement} />
</View>
  </>;
}
