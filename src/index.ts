import { Hono } from "hono";
import { cors } from "hono/cors";
import { logger } from "hono/logger"
import flightsApp from "./routes/flights";
import { store } from "./services/store";
import { INITIAL_PLANES } from "./constants/planes";
import { runPilot } from "./services/pilot";

const app = new Hono();

app.use("*", cors());
app.use(logger())

app.get("/", (c) => {
  return c.html(`
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <title>Flight Tracker Map</title>
      <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" integrity="sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=" crossorigin=""/>
      <style>
        body, html { margin: 0; padding: 0; height: 100%; font-family: system-ui, sans-serif; }
        #map { width: 100vw; height: 100vh; }
        .nav { position: absolute; top: 10px; right: 10px; z-index: 1000; background: white; padding: 10px; border-radius: 8px; box-shadow: 0 2px 10px rgba(0,0,0,0.2); }
        .nav a { margin-left: 10px; text-decoration: none; color: #007bff; font-weight: bold; }
        .nav a:hover { text-decoration: underline; }
      </style>
    </head>
    <body>
      <div class="nav">
        <a href="/control">Control Panel</a>
        <a href="/docs">API Docs</a>
      </div>
      <div id="map"></div>

      <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js" integrity="sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=" crossorigin=""></script>
      <script>
        const map = L.map('map').setView([20, 0], 2);
        L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
          attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
          subdomains: 'abcd',
          maxZoom: 20
        }).addTo(map);

        // Custom plane icon (SVG)
        const planeIconHtml = \`
          <svg viewBox="0 0 24 24" width="24" height="24" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round" class="css-i6dzq1">
            <path d="M17.8 19.2L16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.2-1.1.6l-1 2.5L9 14l-4.5 4.5-2.8-.9c-.4-.1-.8.1-1 .5l-.5 1.5 4 1.5 1.5 4 1.5-.5.5-1c.4-.2.6-.6.5-1l-.9-2.8 4.5-4.5 4.7 6.3 2.5-1c.4-.2.7-.6.6-1.1z"></path>
          </svg>\`;

        const createIcon = (heading, color) => L.divIcon({
          html: \`<div style="transform: rotate(\${heading - 45}deg); color: \${color};">\${planeIconHtml}</div>\`,
          className: 'plane-icon',
          iconSize: [24, 24],
          iconAnchor: [12, 12]
        });

        const markers = new Map();

        const evtSource = new EventSource('/flights/stream');
        evtSource.addEventListener('flights', (e) => {
          const flights = JSON.parse(e.data);
          
          const currentIds = new Set(flights.map(f => f.id));
          
          // Remove old markers
          for (const [id, marker] of markers.entries()) {
            if (!currentIds.has(id)) {
              map.removeLayer(marker);
              markers.delete(id);
            }
          }

          // Update or add markers
          flights.forEach(f => {
            const color = f.status === 'arrived' ? '#10b981' : '#3b82f6'; // Green for arrived, blue for en-route
            const icon = createIcon(f.heading, color);
            const popupContent = \`
              <b>\${f.callsign}</b><br/>
              Status: \${f.status}<br/>
              Alt: \${f.altitude} ft<br/>
              Speed: \${f.speed} kts
            \`;

            if (markers.has(f.id)) {
              const marker = markers.get(f.id);
              marker.setLatLng([f.lat, f.lng]);
              marker.setIcon(icon);
              marker._popup.setContent(popupContent);
            } else {
              const marker = L.marker([f.lat, f.lng], { icon })
                .bindPopup(popupContent)
                .addTo(map);
              markers.set(f.id, marker);
            }
          });
        });
      </script>
    </body>
    </html>
  `);
});

app.get("/docs", (c) => {
  return c.html(`
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <title>Flight Tracker API</title>
      <style>
        body { font-family: system-ui, sans-serif; max-width: 800px; margin: 0 auto; padding: 2rem; line-height: 1.5; }
        .endpoint { background: #f4f4f5; padding: 1rem; border-radius: 8px; margin-bottom: 1rem; border: 1px solid #e4e4e7; }
        code { background: #e4e4e7; padding: 0.2rem 0.4rem; border-radius: 4px; font-size: 0.9em; }
        h3 { margin-top: 0; color: #27272a; }
      </style>
    </head>
    <body>
      <h1>Flight Tracker API Documentation</h1>
      <p>Base URL: <code>http://localhost:8080/flights</code></p>
      
      <div class="endpoint">
        <h3><code>GET /flights</code></h3>
        <p>Returns a JSON array of all current flight states.</p>
      </div>

      <div class="endpoint">
        <h3><code>GET /flights/:id</code></h3>
        <p>Returns the state of a specific flight by its ID, or a 404 error if not found.</p>
      </div>

      <div class="endpoint">
        <h3><code>GET /flights/stream</code></h3>
        <p>Server-Sent Events (SSE) endpoint. Streams all flight states every 10 seconds.</p>
        <p><strong>Event Name:</strong> <code>flights</code></p>
        <p><strong>Data Format:</strong> JSON stringified array of flights.</p>
      </div>
    </body>
    </html>
  `);
});

app.get("/control", (c) => {
  return c.html(`
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <title>Flight Tracker Control</title>
      <style>
        body { font-family: system-ui, sans-serif; max-width: 900px; margin: 0 auto; padding: 2rem; }
        .grid { display: grid; grid-template-columns: 1fr 2fr; gap: 2rem; }
        .card { background: #f4f4f5; padding: 1.5rem; border-radius: 8px; border: 1px solid #e4e4e7; }
        form { display: grid; gap: 1rem; }
        label { font-weight: bold; display: block; margin-bottom: 0.25rem; font-size: 0.9em; }
        input { width: 100%; padding: 0.5rem; border: 1px solid #ccc; border-radius: 4px; box-sizing: border-box; }
        button { background: #000; color: #fff; border: none; padding: 0.75rem; border-radius: 4px; cursor: pointer; font-weight: bold; }
        button:hover { background: #333; }
        .delete-btn { background: #ef4444; padding: 0.25rem 0.5rem; font-size: 0.8em; margin-left: auto; }
        .delete-btn:hover { background: #dc2626; }
        .flight-item { background: #fff; padding: 1rem; border-radius: 4px; border: 1px solid #ddd; margin-bottom: 0.5rem; display: flex; justify-content: space-between; align-items: center; }
        .flight-info { display: flex; flex-direction: column; gap: 0.25rem; }
      </style>
    </head>
    <body>
      <h1>Flight Control Panel</h1>
      
      <div class="grid">
        <div class="card">
          <h2>Add Plane</h2>
          <div style="margin-bottom: 1rem; padding-bottom: 1rem; border-bottom: 1px solid #ccc;">
            <label>Use a Preset</label>
            <select id="preset-selector" style="width: 100%; padding: 0.5rem; border-radius: 4px; border: 1px solid #ccc;">
              <option value="">-- Custom --</option>
              <option value="transatlantic">Trans-Atlantic (LHR to JFK)</option>
              <option value="europe">European Short Haul (CDG to BER)</option>
              <option value="asia">Asian Regional (HND to GMP)</option>
            </select>
          </div>
          <form id="add-plane-form">
            <div>
              <label>Callsign (e.g. AA123)</label>
              <input type="text" name="callsign" placeholder="Random if empty">
            </div>
            <div style="display: flex; gap: 1rem;">
              <div>
                <label>Current Lat</label>
                <input type="number" step="any" name="lat" placeholder="0">
              </div>
              <div>
                <label>Current Lng</label>
                <input type="number" step="any" name="lng" placeholder="0">
              </div>
            </div>
            <div style="display: flex; gap: 1rem;">
              <div>
                <label>Dest Lat</label>
                <input type="number" step="any" name="destLat" placeholder="10">
              </div>
              <div>
                <label>Dest Lng</label>
                <input type="number" step="any" name="destLng" placeholder="10">
              </div>
            </div>
            <div style="display: flex; gap: 1rem;">
              <div>
                <label>Altitude (ft)</label>
                <input type="number" name="altitude" placeholder="30000">
              </div>
              <div>
                <label>Speed (kts)</label>
                <input type="number" name="speed" placeholder="800">
              </div>
            </div>
            <div>
              <label>Heading</label>
              <input type="number" name="heading" placeholder="0">
            </div>
            <button type="submit">Spawn Plane</button>
          </form>
        </div>

        <div class="card">
          <h2>Active Planes</h2>
          <div id="flights-list">Loading...</div>
        </div>
      </div>

      <script>
        const presets = {
          transatlantic: { callsign: 'BA11', lat: 51.47, lng: -0.45, destLat: 40.64, destLng: -73.77, altitude: 36000, speed: 480, heading: 260 },
          europe: { callsign: 'AF123', lat: 49.00, lng: 2.55, destLat: 52.55, destLng: 13.28, altitude: 28000, speed: 420, heading: 45 },
          asia: { callsign: 'JL45', lat: 35.55, lng: 139.77, destLat: 37.55, destLng: 126.79, altitude: 32000, speed: 450, heading: 275 }
        };

        document.getElementById('preset-selector').addEventListener('change', (e) => {
          const val = e.target.value;
          const form = document.getElementById('add-plane-form');
          if (val && presets[val]) {
            const data = presets[val];
            form.elements['callsign'].value = data.callsign;
            form.elements['lat'].value = data.lat;
            form.elements['lng'].value = data.lng;
            form.elements['destLat'].value = data.destLat;
            form.elements['destLng'].value = data.destLng;
            form.elements['altitude'].value = data.altitude;
            form.elements['speed'].value = data.speed;
            form.elements['heading'].value = data.heading;
          } else {
            form.reset();
          }
        });

        // Form submission
        document.getElementById('add-plane-form').addEventListener('submit', async (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          const body = {
            callsign: fd.get('callsign') || undefined,
            lat: fd.get('lat') || undefined,
            lng: fd.get('lng') || undefined,
            altitude: fd.get('altitude') || undefined,
            speed: fd.get('speed') || undefined,
            heading: fd.get('heading') || undefined,
            destination: {
              lat: fd.get('destLat') || undefined,
              lng: fd.get('destLng') || undefined
            }
          };

          await fetch('/flights', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
          });
          e.target.reset();
          document.getElementById('preset-selector').value = "";
        });

        // Delete flight
        async function deleteFlight(id) {
          if (!confirm('Are you sure you want to delete this plane?')) return;
          await fetch('/flights/' + id, { method: 'DELETE' });
        }

        // Live updates via SSE
        const evtSource = new EventSource('/flights/stream');
        evtSource.addEventListener('flights', (e) => {
          const flights = JSON.parse(e.data);
          const list = document.getElementById('flights-list');
          
          if (flights.length === 0) {
            list.innerHTML = '<p>No active planes.</p>';
            return;
          }

          list.innerHTML = flights.map(f => \`
            <div class="flight-item">
              <div class="flight-info">
                <strong>\${f.callsign} (\${f.id})</strong>
                <span style="font-size: 0.85em; color: #555;">
                  Pos: \${f.lat.toFixed(2)}, \${f.lng.toFixed(2)} &rarr; Dest: \${f.destination.lat.toFixed(2)}, \${f.destination.lng.toFixed(2)}
                </span>
                <span style="font-size: 0.85em; color: #555;">
                  Alt: \${f.altitude} | Spd: \${f.speed} | Hdg: \${f.heading}&deg; | Status: \${f.status}
                </span>
              </div>
              <button class="delete-btn" onclick="deleteFlight('\${f.id}')">Delete</button>
            </div>
          \`).join('');
        });
      </script>
    </body>
    </html>
  `);
});

store.init(INITIAL_PLANES);

for (const plane of INITIAL_PLANES) {
  runPilot(plane.id);
}

app.route("/flights", flightsApp);

export default {
  port: 8080,
  fetch: app.fetch,
};
