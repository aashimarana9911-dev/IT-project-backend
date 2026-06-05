import { FlightState } from "../types/flight";

const map = new Map<string, FlightState>();

export const store = {
  get: (id: string): FlightState | undefined => {
    return map.get(id);
  },
  getAll: (): FlightState[] => {
    return Array.from(map.values());
  },
  update: (id: string, plane: FlightState): void => {
    map.set(id, plane);
  },
  remove: (id: string): void => {
    map.delete(id);
  },
  init: (planes: FlightState[]): void => {
    map.clear();
    for (const plane of planes) {
      map.set(plane.id, plane);
    }
  }
};
