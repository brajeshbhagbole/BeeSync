import { PermissionsAndroid, Platform } from 'react-native';
import Geolocation from 'react-native-geolocation-service';
import { launchCamera } from 'react-native-image-picker';
import RNFS from 'react-native-fs';

export type Coordinate = { latitude: number; longitude: number };

export async function captureCurrentLocation(): Promise<Coordinate> {
  if (Platform.OS === 'android') {
    const permission = await PermissionsAndroid.requestMultiple([
      PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
      PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION,
    ]);
    const granted = permission[PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION] === PermissionsAndroid.RESULTS.GRANTED
      || permission[PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION] === PermissionsAndroid.RESULTS.GRANTED;
    if (!granted) throw new Error('Location permission was not granted.');
  }
  return new Promise((resolve, reject) => {
    Geolocation.getCurrentPosition(
      position => resolve({ latitude: position.coords.latitude, longitude: position.coords.longitude }),
      error => reject(new Error(error.message || 'Could not read the device location.')),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0, forceRequestLocation: true },
    );
  });
}

export async function captureCompressedPhoto(): Promise<string | null> {
  if (Platform.OS === 'android') {
    const permission = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.CAMERA);
    if (permission !== PermissionsAndroid.RESULTS.GRANTED) throw new Error('Camera permission was not granted.');
  }
  const result = await launchCamera({
    mediaType: 'photo', cameraType: 'back', quality: 0.7, maxWidth: 1600, maxHeight: 1600,
    saveToPhotos: false, includeBase64: false,
  });
  if (result.didCancel) return null;
  if (result.errorCode) throw new Error(result.errorMessage || 'Camera could not capture the photo.');
  const asset = result.assets?.[0];
  if (!asset?.uri) throw new Error('Camera returned no photo.');
  const directory = `${RNFS.DocumentDirectoryPath}/inspection-media`;
  await RNFS.mkdir(directory);
  const extension = asset.type?.includes('png') ? 'png' : 'jpg';
  const destination = `${directory}/inspection-${Date.now()}.${extension}`;
  const source = asset.uri.startsWith('file://') ? asset.uri.slice(7) : asset.uri;
  await RNFS.copyFile(source, destination);
  return `file://${destination}`;
}
