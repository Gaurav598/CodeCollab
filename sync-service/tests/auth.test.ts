import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import type { IncomingMessage } from "node:http";

process.env.JWT_SECRET = "0123456789abcdef0123456789abcdef0123456789abcdef";
process.env.SERVICE_JWT_SECRET = "service-secret-0123456789abcdef0123456789abcdef";
process.env.BACKEND_INTERNAL_URL = "http://localhost:8080/api/v1/internal";

const require = createRequire(import.meta.url);
const jwt = require("jsonwebtoken") as {
  sign(payload: Record<string, unknown>, secret: string, opts?: Record<string, unknown>): string;
};

describe("sync-service auth helpers", async () => {
  const { extractTicket, extractToken, verifyJwt } = await import("../src/auth.js");

  it("extracts one-time ticket from query string", () => {
    const req = {
      url: "/sync?roomId=r1&fileId=f1&ticket=abc123",
      headers: {},
    } as IncomingMessage;
    assert.equal(extractTicket(req), "abc123");
  });

  it("extracts bearer token from query string or Authorization header", () => {
    const qReq = { url: "/sync?token=tok1", headers: {} } as IncomingMessage;
    assert.equal(extractToken(qReq), "tok1");

    const hReq = {
      url: "/sync",
      headers: { authorization: "Bearer tok2" },
    } as IncomingMessage;
    assert.equal(extractToken(hReq), "tok2");
  });

  it("accepts valid email-free JWT and rejects forged or expired JWTs", () => {
    const valid = jwt.sign(
      { sub: "user-123", username: "alice" },
      process.env.JWT_SECRET!,
      { algorithm: "HS256", expiresIn: "15m" }
    );
    const claims = verifyJwt(valid);
    assert.ok(claims);
    assert.equal(claims.sub, "user-123");

    const forged = jwt.sign(
      { sub: "user-123" },
      "wrong-secret-0123456789abcdef0123456789abcdef",
      { algorithm: "HS256", expiresIn: "15m" }
    );
    assert.equal(verifyJwt(forged), null);

    const expired = jwt.sign(
      { sub: "user-123" },
      process.env.JWT_SECRET!,
      { algorithm: "HS256", expiresIn: -60 }
    );
    assert.equal(verifyJwt(expired), null);
  });
});
