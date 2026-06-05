import { Hono } from "hono";
import { streamSSE } from "hono/streaming";
import { store } from "../services/store";
import { runPilot } from "../services/pilot";
import { FlightState } from "../types/flight";
import { hmacMiddleware } from "../middleware/hmac";

const flightsApp = new Hono();

flightsApp.get("/", (c) => {
  return c.json(store.getAll());
});

flightsApp.post("/", async (c) => {
  const body = await c.req.json().catch(() => ({}));
  
  const id = body.id || String(Date.now());
  const newPlane: FlightState = {
    id,
    callsign: body.callsign || `FL${Math.floor(Math.random() * 1000)}`,
    lat: Number(body.lat) || 0,
    lng: Number(body.lng) || 0,
    altitude: Number(body.altitude) || 30000,
    speed: Number(body.speed) || 800,
    heading: Number(body.heading) || 0,
    status: body.status || "en-route",
    destination: {
      lat: Number(body.destination?.lat) || 10,
      lng: Number(body.destination?.lng) || 10,
    }
  };

  store.update(id, newPlane);
  runPilot(id);

  return c.json(newPlane, 201);
});

flightsApp.get("/stream", (c) => {
  return streamSSE(c, async (stream) => {
    while (true) {
      if (stream.aborted) {
        break;
      }
      await stream.writeSSE({
        event: "flights",
        data: JSON.stringify(store.getAll()),
      });
      await Bun.sleep(2000);
    }
  });
});

flightsApp.get("/:id", (c) => {
  const flight = store.get(c.req.param("id"));
  if (!flight) {
    return c.json({ error: "Flight not found" }, 404);
  }
  return c.json(flight);
});

flightsApp.delete("/:id", (c) => {
  const id = c.req.param("id");
  store.remove(id);
  return c.json({ success: true });
});

// uncomment the below line to protect the endpoint
// flightsApp.use("/:id/position", hmacMiddleware);
// HMAC disabled for spoof demo
flightsApp.post("/:id/position", async (c) => {
  const id = c.req.param("id");
  const plane = store.get(id);
  
  if (!plane) {
    return c.json({ error: "Flight not found" }, 404);
  }

  const body = await c.req.json().catch(() => ({}));
  
  const isAuthenticated = c.get("authenticated");
  const newStatus = isAuthenticated ? "en-route" : "spoofed";

  const updatedPlane: FlightState = {
    ...plane,
    lat: typeof body.lat === "number" ? body.lat : plane.lat,
    lng: typeof body.lng === "number" ? body.lng : plane.lng,
    altitude: typeof body.altitude === "number" ? body.altitude : plane.altitude,
    speed: typeof body.speed === "number" ? body.speed : plane.speed,
    heading: typeof body.heading === "number" ? body.heading : plane.heading,
    status: newStatus,
    spoofed: !isAuthenticated,
  };

  store.update(id, updatedPlane);

  return c.json(updatedPlane);
});

export default flightsApp;
