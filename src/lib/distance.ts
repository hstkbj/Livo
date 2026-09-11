// Distance and delivery fee calculation utilities

export interface Coordinates {
  lat: number;
  lng: number;
}

// Haversine formula to compute great-circle distance between two GPS coordinates in kilometers
export function calculateDistanceKm(point1: Coordinates, point2: Coordinates): number {
  const R = 6371; // Earth radius in km
  const dLat = ((point2.lat - point1.lat) * Math.PI) / 180;
  const dLon = ((point2.lng - point1.lng) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((point1.lat * Math.PI) / 180) *
      Math.cos((point2.lat * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const distance = R * c;
  return Math.round(distance * 10) / 10; // 1 decimal place
}

// Estimate delivery time in minutes based on distance (average urban transit 25 km/h + 10 min pickup buffer)
export function estimateDurationMinutes(distanceKm: number): number {
  if (distanceKm <= 0) return 15;
  const transitMinutes = Math.round((distanceKm / 25) * 60);
  return Math.max(15, 10 + transitMinutes);
}

// Compute delivery fee from settings
export function computeDeliveryFee(
  distanceKm: number,
  baseFee: number = 500,
  pricePerKm: number = 150,
  minFee: number = 500
): number {
  const calculated = baseFee + distanceKm * pricePerKm;
  // Round to nearest 50 or 100 for FCFA cash convenience
  const rounded = Math.ceil(Math.max(calculated, minFee) / 50) * 50;
  return rounded;
}

// Default center coordinates for Cotonou, Benin
export const COTONOU_COORDS: Coordinates = {
  lat: 6.3703,
  lng: 2.3912,
};
