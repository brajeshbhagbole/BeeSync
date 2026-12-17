import React from 'react';
import { Text, TextInput, View } from 'react-native';
import { Apiary, Hive, HiveMovementRecord, Inspection } from '../database';
import { Button, Field } from '../components/FormControls';
import { styles } from '../theme/styles';
import { BeeIcon } from '../components/BeeGraphics';

type Props = { apiaries: Apiary[]; hives: Hive[]; queue: number; busy: boolean;
  runSync: () => void; inspections: Inspection[]; movements: HiveMovementRecord[];
  apiUrl: string; setApiUrl: (value: string) => void; };

export function OverviewScreen(props: Props) {
  const { apiaries, hives, queue, busy, runSync, inspections, movements, apiUrl, setApiUrl } = props;
  return <><View style={styles.hero}>
  <Text style={styles.heroEyebrow}>FIELD SUMMARY</Text>
  <Text style={styles.heroTitle}>Today at the apiary</Text>
  <Text style={styles.heroBody}>Field records stay available offline and refresh from the server when connected.</Text>
  <View style={styles.heroAction}><Button icon="cloud" title={busy ? 'Syncing and refreshing…' : queue > 0 ? `Sync ${queue} queued ${queue === 1 ? 'update' : 'updates'}` : 'Refresh from server'} onPress={runSync} disabled={busy} /></View>
</View>
<View style={styles.statsRow}>
  <View style={styles.statCard}><Text style={styles.statValue}>{apiaries.length}</Text><Text style={styles.statLabel}>APIARIES</Text></View>
  <View style={styles.statCard}><Text style={styles.statValue}>{hives.length}</Text><Text style={styles.statLabel}>HIVES</Text></View>
  <View style={styles.statCard}><Text style={styles.statValue}>{queue}</Text><Text style={styles.statLabel}>TO SYNC</Text></View>
</View>
<Text style={styles.sectionTitle}>Apiaries</Text>
{apiaries.map(item => {
  const count = hives.filter(hive => hive.apiary_id === item.id).length;
  return <View key={item.id} style={styles.apiaryCard}>
    <View style={styles.apiaryIcon}><BeeIcon name="apiary" size={20} color="#276447" /></View>
    <View style={styles.flex}><Text style={styles.cardTitle}>{item.name}</Text><Text style={styles.cardMeta}>{count} hives · Server-synced field site</Text></View>
    <Text style={styles.chevron}>›</Text>
  </View>;
})}
<Text style={styles.sectionTitle}>Recent inspections</Text>
{inspections.length === 0 ? <View style={styles.emptyCard}><Text style={styles.cardTitle}>No inspections recorded</Text><Text style={styles.cardMeta}>Saved inspections will appear here.</Text></View> : inspections.map(item => (
  <View key={item.id} style={styles.activityCard}>
    <View style={styles.activityMark}><Text style={styles.apiaryIconText}>✓</Text></View>
    <View style={styles.flex}>
      <Text style={styles.cardTitle}>{item.hive_id}</Text>
      <Text style={styles.cardMeta}>{new Date(item.client_timestamp).toLocaleString()} · {item.sync_state}</Text>
      <Text style={styles.activityNote} numberOfLines={2}>{item.notes || `${item.honey_kg.toFixed(1)} kg harvested`}</Text>
    </View>
    {item.media.length > 0 && <Text style={styles.photoCount}>{item.media.length} photos</Text>}
  </View>
))}
<Text style={styles.sectionTitle}>Recent movements</Text>
{movements.length === 0 ? <View style={styles.emptyCard}><Text style={styles.cardMeta}>Saved transfers will appear here.</Text></View> : movements.map(item => (
  <View key={item.id} style={styles.activityCard}>
    <View style={styles.moveMark}><Text style={styles.moveMarkText}>↗</Text></View>
    <View style={styles.flex}>
      <Text style={styles.cardTitle}>{item.source_apiary_name} → {item.target_apiary_name}</Text>
      <Text style={styles.cardMeta}>{item.hive_ids.length} hive{item.hive_ids.length === 1 ? "" : "s"} · {item.sync_state}</Text>
      <Text style={styles.activityNote} numberOfLines={2}>{item.notes || new Date(item.client_timestamp).toLocaleString()}</Text>
    </View>
  </View>
))}
<View style={styles.urlCard}>
  <Text style={styles.fieldLabel}>SERVER CONNECTION</Text>
  <TextInput value={apiUrl} onChangeText={setApiUrl} autoCapitalize="none" keyboardType="url" style={styles.urlInput} />
  <Text style={styles.hint}>USB phone: forward port 4000. Emulator: use 10.0.2.2:4000.</Text>
</View>
  </>;
}
