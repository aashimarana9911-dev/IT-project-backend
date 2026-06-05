import { createHmac } from "crypto";
import { Context, Next } from "hono";

export function sign(body: string, secret: string): string {
  return createHmac("sha256", secret).update(body).digest("hex");
}

export function verify(body: string, secret: string, signature: string): boolean {
  const computedSignature = sign(body, secret);
  return computedSignature === signature;
}

export const hmacMiddleware = async (c: Context, next: Next) => {
  const secret = process.env.HMAC_SECRET;
  if (!secret) {
    return c.json({ error: "Server misconfiguration: missing HMAC_SECRET" }, 500);
  }

  const signature = c.req.header("x-signature");
  if (!signature) {
    return c.json({ error: "invalid signature" }, 401);
  }

  const rawBody = await c.req.text();
  const isValid = verify(rawBody, secret, signature);

  if (!isValid) {
    return c.json({ error: "invalid signature" }, 401);
  }

  // Restore the body back into the request so c.req.json() works down the line
  c.req.raw = new Request(c.req.url, {
    method: c.req.method,
    headers: c.req.raw.headers,
    body: rawBody,
  });

  c.set("authenticated", true);

  await next();
};
