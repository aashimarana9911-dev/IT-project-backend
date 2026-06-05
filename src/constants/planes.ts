import { FlightState } from "../types/flight";

export const INITIAL_PLANES: FlightState[] = [
  {
    id: "1",
    callsign: "AI302",
    lat: 28.6,
    lng: 77.2,
    altitude: 35000,
    speed: 850,
    heading: 290,
    status: "en-route",
    destination: { lat: 51.5, lng: -0.1 },
    history: []
  },
  {
    id: "2",
    callsign: "EK512",
    lat: 25.2,
    lng: 55.3,
    altitude: 33000,
    speed: 900,
    heading: 310,
    status: "en-route",
    destination: { lat: 48.8, lng: 2.3 },
    history: []
  },
  {
    id: "3",
    callsign: "QR217",
    lat: 35.6,
    lng: 139.6,
    altitude: 31000,
    speed: 820,
    heading: 60,
    status: "en-route",
    destination: { lat: 34.0, lng: -118.2 },
    history: []
  }
];
