import { store } from "./store";
import { calculateNextPosition } from "./mathPilot";

export async function runPilot(planeId: string) {
  while (true) {
    const plane = store.get(planeId);
    if (!plane) {
      break; // plane deleted
    }

    if (plane.status === "arrived") {
      break; // already arrived, stop simulation
    }

    try {
      const nextState = calculateNextPosition(plane);

      const currentHistoryItem = {
        lat: plane.lat,
        lng: plane.lng,
        altitude: plane.altitude,
        speed: plane.speed,
      };

      const updatedHistory = [...(plane.history || []), currentHistoryItem].slice(-5);

      const updatedPlane = {
        ...plane,
        ...nextState,
        history: updatedHistory,
      };

      store.update(planeId, updatedPlane);

      if (updatedPlane.status === "arrived") {
        break; // stop loop
      }
    } catch (error) {
      console.error(`Failed to get next position for plane ${planeId}:`, error);
    }

    await Bun.sleep(2000);
  }
}

