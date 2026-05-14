import * as ImageManipulator from 'expo-image-manipulator';

// Resize to max 1200px and compress to ~80% quality
// Input: uri string. Output: { uri, type: 'image/jpeg' }
export async function compressImage(uri) {
  const result = await ImageManipulator.manipulateAsync(
    uri,
    [{ resize: { width: 1200 } }],
    { compress: 0.82, format: ImageManipulator.SaveFormat.JPEG }
  );
  return result.uri;
}

export async function compressAll(uris) {
  return Promise.all(uris.map(compressImage));
}
