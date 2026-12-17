import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { Apiary, Hive, HiveMovementRecord, Inspection, updateHive } from '../database';
import { Button, Field } from '../components/FormControls';
import { styles } from '../theme/styles';
import { SectionIntro } from '../components/SectionIntro';
import { BeeIcon } from '../components/BeeGraphics';

type Props = { apiaries: Apiary[]; hives: Hive[]; refresh: () => void; editingHiveId: string | null; setEditingHiveId: (id: string | null) => void;
  editQueen: string; setEditQueen: (value: string) => void; editFrames: string; setEditFrames: (value: string) => void;
  editBrood: string; setEditBrood: (value: string) => void; editHoney: string; setEditHoney: (value: string) => void;
  editPests: string; setEditPests: (value: string) => void; saveHiveEdits: (hive: Hive) => void;
  openHiveEditor: (hive: Hive) => void; apiaryId: string; setApiaryId: (id: string) => void;
  queenStatus: string; setQueenStatus: (value: string) => void; frames: string; setFrames: (value: string) => void;
  brood: string; setBrood: (value: string) => void; honey: string; setHoney: (value: string) => void;
  pests: string; setPests: (value: string) => void; submitHive: () => void; };

export function HivesScreen(props: Props) {
  const { apiaries, hives, refresh, editingHiveId, setEditingHiveId, editQueen, setEditQueen, editFrames, setEditFrames, editBrood, setEditBrood, editHoney, setEditHoney, editPests, setEditPests, saveHiveEdits, openHiveEditor, apiaryId, setApiaryId, queenStatus, setQueenStatus, frames, setFrames, brood, setBrood, honey, setHoney, pests, setPests, submitHive } = props;
  return <><SectionIntro icon="hives" title="Your hives" description="Review colony health, stores and flags." />
{hives.map(hive => <View key={hive.id} style={styles.hiveCard}>
  <View style={styles.hiveTop}>
    <View style={styles.hiveBadge}><BeeIcon name="hives" size={19} color="#244634" /></View>
    <View style={styles.flex}>
      <Text style={styles.cardTitle}>{hive.id}</Text>
      <Text style={styles.cardMeta}>{hive.apiary_name} · {hive.sync_state}</Text>
    </View>
    <Text style={styles.honey}>{hive.honey_kg.toFixed(1)} kg</Text>
  </View>
  <View style={styles.hiveFacts}>
    <Text style={styles.fact}>Queen: {hive.queen_status}</Text>
    <Text style={styles.fact}>{hive.frame_count} frames</Text>
    <Text style={styles.fact}>Brood {hive.brood_score}/5</Text>
  </View>
  {hive.pest_flags.length > 0 && <Text style={styles.pest}>Watch for · {hive.pest_flags.join(', ')}</Text>}
  <View style={styles.controls}>
    <Pressable onPress={() => { updateHive({ ...hive, honey_kg: Math.max(0, hive.honey_kg - 0.5), sync_state: 'PENDING' }); refresh(); }} style={styles.stepper}><Text style={styles.stepperText}>−</Text></Pressable>
    <Text style={styles.controlLabel}>Honey (kg)</Text>
    <Pressable onPress={() => { updateHive({ ...hive, honey_kg: hive.honey_kg + 0.5, sync_state: 'PENDING' }); refresh(); }} style={styles.stepper}><Text style={styles.stepperText}>+</Text></Pressable>
  </View>
  {editingHiveId === hive.id ? <View style={styles.editPanel}>
    <Field label="Queen status" value={editQueen} onChangeText={setEditQueen} />
    <View style={styles.inlineFields}>
      <View style={styles.flex}><Field label="Frames" value={editFrames} onChangeText={setEditFrames} keyboardType="numeric" /></View>
      <View style={styles.flex}><Field label="Brood score (0–5)" value={editBrood} onChangeText={setEditBrood} keyboardType="numeric" /></View>
    </View>
    <View style={styles.inlineFields}>
      <View style={styles.flex}><Field label="Honey (kg)" value={editHoney} onChangeText={setEditHoney} keyboardType="decimal-pad" /></View>
      <View style={styles.flex}><Field label="Pest flags" value={editPests} onChangeText={setEditPests} /></View>
    </View>
    <View style={styles.actionRow}><View style={styles.flex}><Button title="Save hive changes" onPress={() => saveHiveEdits(hive)} /></View><View style={styles.flex}><Button title="Cancel" onPress={() => setEditingHiveId(null)} secondary /></View></View>
  </View> : <Pressable onPress={() => openHiveEditor(hive)} style={styles.editLink}><Text style={styles.editLinkText}>Edit hive details</Text></Pressable>}
</View>)}
<Text style={styles.sectionTitle}>Add a hive</Text>
<View style={styles.formCard}>
  <Text style={styles.fieldLabel}>CHOOSE APIARY</Text>
  <View style={styles.choiceRow}>{apiaries.map(item =>
    <Pressable key={item.id} onPress={() => setApiaryId(item.id)} style={[styles.choice, apiaryId === item.id && styles.choiceActive]}>
      <Text style={[styles.choiceText, apiaryId === item.id && styles.choiceActiveText]}>{item.name}</Text>
    </Pressable>,
  )}</View>
  <Field label="Queen status" value={queenStatus} onChangeText={setQueenStatus} />
  <View style={styles.inlineFields}>
    <View style={styles.flex}><Field label="Frames" value={frames} onChangeText={setFrames} keyboardType="numeric" /></View>
    <View style={styles.flex}><Field label="Brood score (0–5)" value={brood} onChangeText={setBrood} keyboardType="numeric" /></View>
  </View>
  <View style={styles.inlineFields}>
    <View style={styles.flex}><Field label="Honey (kg)" value={honey} onChangeText={setHoney} keyboardType="decimal-pad" /></View>
    <View style={styles.flex}><Field label="Pest flags" value={pests} onChangeText={setPests} /></View>
  </View>
  <Button title="Save hive offline" icon="check" onPress={submitHive} />
</View>
  </>;
}
