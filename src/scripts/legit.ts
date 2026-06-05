import * as readline from 'readline/promises';
import { stdin as input, stdout as output } from 'process';
import { sign } from '../middleware/hmac';

const rl = readline.createInterface({ input, output });

async function runLegit() {
  console.log("\n=============================================");
  console.log("   ✅ SECURE GPS POSITION UPDATER ✅");
  console.log("=============================================\n");

  const secret = process.env.HMAC_SECRET;
  if (!secret) {
    console.error("[-] ERROR: HMAC_SECRET is missing from .env");
    process.exit(1);
  }

  const idAnswer = await rl.question("Enter Flight ID to update (default: 1): ");
  const flightId = idAnswer.trim() || "1";

  const latAns = await rl.question("Enter Latitude (default: 40.7128): ");
  const lngAns = await rl.question("Enter Longitude (default: -74.0060): ");
  const altAns = await rl.question("Enter Altitude (ft) (default: 35000): ");
  
  const payload = {
    lat: parseFloat(latAns) || 40.7128,
    lng: parseFloat(lngAns) || -74.0060,
    altitude: parseFloat(altAns) || 35000,
    speed: 500,
    heading: 270
  };

  const bodyString = JSON.stringify(payload);
  
  console.log(`\n[i] Generating cryptographic signature with HMAC-SHA256...`);
  const signature = sign(bodyString, secret);
  console.log(`[i] x-signature: ${signature}`);

  console.log(`\n[i] Transmitting securely to FLIGHT ${flightId}...`);

  try {
    const res = await fetch(`http://localhost:8080/flights/${flightId}/position`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-signature": signature
      },
      body: bodyString
    });

    if (res.ok) {
      console.log("\n[+] UPDATE ACCEPTED! Server validated the signature.");
      console.log(await res.json());
    } else {
      console.log(`\n[-] UPDATE REJECTED. Server responded with status: ${res.status}`);
      console.log(await res.text());
    }
  } catch (error) {
    console.error("\n[-] ERROR: Could not connect to server.", error);
  } finally {
    rl.close();
  }
}

runLegit();
