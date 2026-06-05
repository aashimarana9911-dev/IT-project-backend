export type FlightStatus = "en-route" | "spoofed" | "rejected" | "arrived";

export interface FlightState {
  id: string;
  callsign: string;
  lat: number;
  lng: number;
  altitude: number;
  speed: number;
  heading: number;
  status: FlightStatus;
  destination: {
    lat: number;
    lng: number;
  };
  spoofed?: boolean;
  history?: {
    lat: number;
    lng: number;
    altitude: number;
    speed: number;
  }[];
}
