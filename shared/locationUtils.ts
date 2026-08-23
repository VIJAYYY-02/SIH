export type GeoPoint = { lat: number; lng: number };

export function formatDetectedLocation(point: GeoPoint): string {
  return `Current location: ${point.lat.toFixed(5)}, ${point.lng.toFixed(5)}`;
}

export function locationErrorMessage(code?: number): string {
  return code === 1
    ? "Location permission was denied. Please allow location access or select your location manually."
    : "Unable to detect your location. Please select your location manually.";
}
