import React from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import { Apiary, Hive, HiveMovementRecord, Inspection } from '../database';
import { Button, Field } from '../components/FormControls';
import { styles } from '../theme/styles';
import { SectionIntro } from '../components/SectionIntro';
import { BeeIcon } from '../components/BeeGraphics';

type Props = { hives: Hive[]; hiveId: string; setHiveId: (id: string) => void; moveHiveIds: string[];
  inspectionHoney: string; setInspectionHoney: (value: string) => void; inspectionNotes: string; setInspectionNotes: (value: string) => void;
  photos: string[]; setPhotos: React.Dispatch<React.SetStateAction<string[]>>; capturePhoto: () => void;
  captureLocation: (purpose?: 'inspection' | 'departure' | 'arrival') => void; locationBusy: boolean;
  latitude: string; setLatitude: (value: string) => void; longitude: string; setLongitude: (value: string) => void;
  submitInspection: () => void; };

export function InspectionScreen(props: Props) {
  const { hives, hiveId, setHiveId, moveHiveIds, inspectionHoney, setInspectionHoney, inspectionNotes, setInspectionNotes, photos, setPhotos, capturePhoto, captureLocation, locationBusy, latitude, setLatitude, longitude, setLongitude, submitInspection } = props;
  return <><SectionIntro icon="inspect" title="New inspection" description="Record colony condition, harvest, photos and GPS." />
<View style={styles.formCard}>
  <Text style={styles.fieldLabel}>SELECT A HIVE</Text>
  <View style={styles.choiceRow}>{hives.map(hive =>
    <Pressable key={hive.id} onPress={() => setHiveId(hive.id)} style={[styles.choice, hiveId === hive.id && styles.choiceActive]}>
      <Text style={[styles.choiceText, moveHiveIds.includes(hive.id) && styles.choiceActiveText]}>{hive.id}</Text>
    </Pressable>,
  )}</View>
  <Field label="Honey harvested (kg)" value={inspectionHoney} onChangeText={setInspectionHoney} keyboardType="decimal-pad" />
  <Field label="Field notes" value={inspectionNotes} onChangeText={setInspectionNotes} multiline />
  <Text style={styles.fieldLabel}>PHOTOS & LOCATION</Text>
  <Text style={styles.hint}>Photos are compressed and kept in private storage until they sync.</Text>
  <View style={styles.actionRow}>
    <View style={styles.flex}><Button title={`Add photo (${photos.length}/3)`} icon="camera" onPress={capturePhoto} secondary={photos.length >= 3} disabled={photos.length >= 3} /></View>
    <View style={styles.flex}><Button title={locationBusy ? 'Getting GPS…' : 'Capture GPS'} icon="pin" onPress={captureLocation} secondary disabled={locationBusy} /></View>
  </View>
  {photos.length > 0 && <View style={styles.photoStrip}>{photos.map((photo, index) => <View key={photo} style={styles.photoTile}><Image source={{ uri: photo }} style={styles.photoThumb} /><Pressable accessibilityLabel={`Remove photo ${index + 1}`} onPress={() => setPhotos(current => current.filter((_, itemIndex) => itemIndex !== index))} style={styles.removePhoto}><Text style={styles.removePhotoText}>×</Text></Pressable></View>)}</View>}
  <Text style={styles.fieldLabel}>VISIT COORDINATES</Text>
  <View style={styles.inlineFields}>
    <View style={styles.flex}><Field label="Latitude" value={latitude} onChangeText={setLatitude} keyboardType="decimal-pad" /></View>
    <View style={styles.flex}><Field label="Longitude" value={longitude} onChangeText={setLongitude} keyboardType="decimal-pad" /></View>
  </View>
  <Button title="Save inspection offline" icon="check" onPress={submitInspection} />
</View>
  </>;
}
