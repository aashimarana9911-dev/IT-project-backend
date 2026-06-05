import { FlightState } from "../types/flight";

const R = 3440.065; // Radius of Earth in nautical miles
const TIME_MULTIPLIER = 120; // 1 second real-time = 2 minutes simulated
const LOOP_INTERVAL_SEC = 2;

function toRad(degrees: number): number {
  return degrees * (Math.PI / 180);
}

function toDeg(radians: number): number {
  return radians * (180 / Math.PI);
}

export function calculateNextPosition(plane: FlightState) {
  // Speed is in knots (nautical miles per hour)
  const distanceCoveredNm = plane.speed * ((LOOP_INTERVAL_SEC * TIME_MULTIPLIER) / 3600);
  
  const lat1 = toRad(plane.lat);
  const lng1 = toRad(plane.lng);
  const lat2 = toRad(plane.destination.lat);
  const lng2 = toRad(plane.destination.lng);

  const dLat = lat2 - lat1;
  const dLng = lng2 - lng1;

  // Haversine formula for distance
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const distanceToDestNm = R * c;

  // Check if arrived
  if (distanceToDestNm <= distanceCoveredNm) {
    return {
      lat: plane.destination.lat,
      lng: plane.destination.lng,
      heading: plane.heading,
      speed: plane.speed,
      altitude: plane.altitude,
      status: "arrived" as const,
    };
  }
  

  // Calculate bearing (heading)
  const y = Math.sin(dLng) * Math.cos(lat2);
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  let bearingRad = Math.atan2(y, x);
  const heading = (toDeg(bearingRad) + 360) % 360;

  // Calculate next position
  const angularDist = distanceCoveredNm / R;
  const nextLatRad = Math.asin(
    Math.sin(lat1) * Math.cos(angularDist) +
    Math.cos(lat1) * Math.sin(angularDist) * Math.cos(bearingRad)
  );
  
  const nextLngRad = lng1 + Math.atan2(
    Math.sin(bearingRad) * Math.sin(angularDist) * Math.cos(lat1),
    Math.cos(angularDist) - Math.sin(lat1) * Math.sin(nextLatRad)
  );

  return {
    lat: toDeg(nextLatRad),
    // Normalize lng between -180 and 180
    lng: ((toDeg(nextLngRad) + 540) % 360) - 180,
    heading: heading,
    speed: plane.speed,
    altitude: plane.altitude,
    status: "en-route" as const,
  };
}
