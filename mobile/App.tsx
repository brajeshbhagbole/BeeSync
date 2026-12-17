import React from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StatusBar,
  Text,
  View,
} from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { BeeMark } from './src/components/BeeGraphics';
import { BottomTabBar } from './src/components/BottomTabBar';
import { HivesScreen } from './src/screens/HivesScreen';
import { InspectionScreen } from './src/screens/InspectionScreen';
import { MoveScreen } from './src/screens/MoveScreen';
import { OverviewScreen } from './src/screens/OverviewScreen';
import { useBeeSync } from './src/hooks/useBeeSync';
import { styles } from './src/theme/styles';

export default function App() {
  return (
    <SafeAreaProvider>
      <AppContent />
    </SafeAreaProvider>
  );
}

function AppContent() {
  const insets = useSafeAreaInsets();
  const app = useBeeSync();

  if (!app.ready) {
    return (
      <View style={[styles.loading, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
        <Text style={styles.loadingText}>Opening local field records…</Text>
      </View>
    );
  }

  return (
    <View style={styles.safe}>
      <StatusBar barStyle="dark-content" />
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <AppHeader online={app.online} queue={app.queue} topInset={insets.top} />

        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {app.tab === 'Overview' && (
            <OverviewScreen
              apiaries={app.apiaries}
              hives={app.hives}
              queue={app.queue}
              busy={app.busy}
              runSync={app.runSync}
              inspections={app.inspections}
              movements={app.movements}
              apiUrl={app.apiUrl}
              setApiUrl={app.setApiUrl}
            />
          )}

          {app.tab === 'Hives' && (
            <HivesScreen
              apiaries={app.apiaries}
              hives={app.hives}
              refresh={app.refresh}
              editingHiveId={app.editingHiveId}
              setEditingHiveId={app.setEditingHiveId}
              editQueen={app.editQueen}
              setEditQueen={app.setEditQueen}
              editFrames={app.editFrames}
              setEditFrames={app.setEditFrames}
              editBrood={app.editBrood}
              setEditBrood={app.setEditBrood}
              editHoney={app.editHoney}
              setEditHoney={app.setEditHoney}
              editPests={app.editPests}
              setEditPests={app.setEditPests}
              saveHiveEdits={app.saveHiveEdits}
              openHiveEditor={app.openHiveEditor}
              apiaryId={app.apiaryId}
              setApiaryId={app.setApiaryId}
              queenStatus={app.queenStatus}
              setQueenStatus={app.setQueenStatus}
              frames={app.frames}
              setFrames={app.setFrames}
              brood={app.brood}
              setBrood={app.setBrood}
              honey={app.honey}
              setHoney={app.setHoney}
              pests={app.pests}
              setPests={app.setPests}
              submitHive={app.submitHive}
            />
          )}

          {app.tab === 'Inspection' && (
            <InspectionScreen
              hives={app.hives}
              hiveId={app.hiveId}
              setHiveId={app.setHiveId}
              moveHiveIds={app.moveHiveIds}
              inspectionHoney={app.inspectionHoney}
              setInspectionHoney={app.setInspectionHoney}
              inspectionNotes={app.inspectionNotes}
              setInspectionNotes={app.setInspectionNotes}
              photos={app.photos}
              setPhotos={app.setPhotos}
              capturePhoto={app.capturePhoto}
              captureLocation={app.captureLocation}
              locationBusy={app.locationBusy}
              latitude={app.latitude}
              setLatitude={app.setLatitude}
              longitude={app.longitude}
              setLongitude={app.setLongitude}
              submitInspection={app.submitInspection}
            />
          )}

          {app.tab === 'Move' && (
            <MoveScreen
              apiaries={app.apiaries}
              hives={app.hives}
              moveHiveIds={app.moveHiveIds}
              toggleMoveHive={app.toggleMoveHive}
              targetApiaryId={app.targetApiaryId}
              setTargetApiaryId={app.setTargetApiaryId}
              movementNotes={app.movementNotes}
              setMovementNotes={app.setMovementNotes}
              captureLocation={app.captureLocation}
              departureLatitude={app.departureLatitude}
              setDepartureLatitude={app.setDepartureLatitude}
              departureLongitude={app.departureLongitude}
              setDepartureLongitude={app.setDepartureLongitude}
              arrivalLatitude={app.arrivalLatitude}
              setArrivalLatitude={app.setArrivalLatitude}
              arrivalLongitude={app.arrivalLongitude}
              setArrivalLongitude={app.setArrivalLongitude}
              submitMovement={app.submitMovement}
            />
          )}
        </ScrollView>

        <BottomTabBar selected={app.tab} onSelect={app.setTab} />
      </KeyboardAvoidingView>
    </View>
  );
}

function AppHeader({ online, queue, topInset }: { online: boolean; queue: number; topInset: number }) {
  return (
    <View style={[styles.header, { paddingTop: topInset + 8 }]}>
      <View style={styles.brandRow}>
        <BeeMark size={44} />
        <View>
          <Text style={styles.kicker}>FIELD OPERATIONS</Text>
          <Text style={styles.title}>BeeSync</Text>
        </View>
      </View>

      <View style={[styles.syncPill, online && styles.syncPillOnline]}>
        <View style={[styles.dot, online && styles.onlineDot]} />
        <Text style={styles.syncPillText}>{online ? 'Online' : 'Offline'}</Text>
        {queue > 0 && (
          <View style={styles.queueBadge}>
            <Text style={styles.queueBadgeText}>{queue}</Text>
          </View>
        )}
      </View>
    </View>
  );
}
