import type { Server } from "node:http";
import type { Express } from "express";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../database/prisma.js", () => ({
  prisma: {
    user: {
      findUnique: vi.fn(),
      create: vi.fn(),
    },
  },
}));

vi.mock("argon2", () => ({
  argon2id: 2,
  hash: vi.fn(),
  verify: vi.fn(),
}));

import { hash, verify } from "argon2";
import { createApp } from "../app.js";
import { prisma } from "../database/prisma.js";
import { tooManyAttemptsMessage } from "./rate-limit.js";

const userMethods = prisma.user as unknown as Record<string, ReturnType<typeof vi.fn>>;
const hashMock = hash as unknown as ReturnType<typeof vi.fn>;
const verifyMock = verify as unknown as ReturnType<typeof vi.fn>;
const attemptLimit = 10;
const now = new Date("2026-11-29T12:00:00.000Z");
const user = {
  id: "8cff8f02-9455-47f7-8e56-683d43481ee1",
  email: "student@example.com",
  passwordHash: "stored-password-hash",
  createdAt: now,
};

async function withServer<T>(app: Express, run: (baseUrl: string) => Promise<T>) {
  let server: Server | undefined;
  await new Promise<void>((resolve) => {
    server = app.listen(0, "127.0.0.1", resolve);
  });
  const address = server.address();
  if (!address || typeof address === "string") {
    throw new Error("Test server did not bind to a TCP port.");
  }

  try {
    return await run(`http://127.0.0.1:${address.port}`);
  } finally {
    await new Promise<void>((resolve, reject) => {
      server?.close((error) => (error ? reject(error) : resolve()));
    });
  }
}

function post(baseUrl: string, path: string, body: unknown) {
  return fetch(`${baseUrl}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("authentication rate limiting", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("rejects the eleventh login attempt from one client within the window", async () => {
    userMethods.findUnique.mockResolvedValue(null);

    await withServer(createApp(), async (baseUrl) => {
      const credentials = { email: "student@example.com", password: "wrong-password-123" };

      for (let attempt = 1; attempt <= attemptLimit; attempt += 1) {
        const response = await post(baseUrl, "/api/auth/login", credentials);

        expect(response.status).toBe(401);
        expect(await response.json()).toEqual({ error: "Invalid email or password." });
        expect(response.headers.get("ratelimit-limit")).toBe(String(attemptLimit));
        expect(response.headers.get("ratelimit-remaining")).toBe(String(attemptLimit - attempt));
      }

      const blocked = await post(baseUrl, "/api/auth/login", credentials);

      expect(blocked.status).toBe(429);
      expect(await blocked.json()).toEqual({ error: tooManyAttemptsMessage });
      expect(blocked.headers.get("ratelimit-remaining")).toBe("0");
      expect(blocked.headers.get("retry-after")).toBeTruthy();
      expect(blocked.headers.get("x-ratelimit-limit")).toBeNull();
    });

    expect(userMethods.findUnique).toHaveBeenCalledTimes(attemptLimit);
  });

  it("limits registration attempts separately from login attempts", async () => {
    userMethods.findUnique.mockResolvedValue({ id: "existing-user" });

    await withServer(createApp(), async (baseUrl) => {
      const credentials = { email: "taken@example.com", password: "a-valid-length-password" };

      for (let attempt = 1; attempt <= attemptLimit; attempt += 1) {
        const response = await post(baseUrl, "/api/auth/register", credentials);

        expect(response.status).toBe(409);
        expect(response.headers.get("ratelimit-remaining")).toBe(String(attemptLimit - attempt));
      }

      const blocked = await post(baseUrl, "/api/auth/register", credentials);

      expect(blocked.status).toBe(429);
      expect(await blocked.json()).toEqual({ error: tooManyAttemptsMessage });

      const login = await post(baseUrl, "/api/auth/login", {
        email: "taken@example.com",
        password: "wrong-password-123",
      });

      expect(login.status).not.toBe(429);
      expect(login.headers.get("ratelimit-remaining")).toBe(String(attemptLimit - 1));
    });

    expect(userMethods.create).not.toHaveBeenCalled();
  });

  it("does not rate limit logout or the current-user lookup", async () => {
    await withServer(createApp(), async (baseUrl) => {
      const me = await fetch(`${baseUrl}/api/auth/me`);

      expect(me.status).toBe(401);
      expect(me.headers.get("ratelimit-limit")).toBeNull();

      const logout = await fetch(`${baseUrl}/api/auth/logout`, { method: "POST" });

      expect(logout.status).toBe(204);
      expect(logout.headers.get("ratelimit-limit")).toBeNull();
    });
  });
});

describe("authentication workflow", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it.each([
    [{ email: "invalid", password: "a-valid-password" }, "Enter a valid email address."],
    [
      { email: "student@example.com", password: "short" },
      "Password must be between 12 and 128 characters.",
    ],
  ])("rejects invalid registration credentials: %o", async (credentials, message) => {
    await withServer(createApp(), async (baseUrl) => {
      const response = await post(baseUrl, "/api/auth/register", credentials);

      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({ error: message });
    });
    expect(userMethods.findUnique).not.toHaveBeenCalled();
  });

  it("registers a new user with a normalized email and password hash", async () => {
    userMethods.findUnique.mockResolvedValue(null);
    hashMock.mockResolvedValue("new-password-hash");
    userMethods.create.mockResolvedValue(user);

    await withServer(createApp(), async (baseUrl) => {
      const response = await post(baseUrl, "/api/auth/register", {
        email: "  STUDENT@example.com  ",
        password: "a-valid-password",
      });

      expect(response.status).toBe(201);
      expect(await response.json()).toEqual({
        user: { id: user.id, email: user.email, createdAt: now.toISOString() },
      });
      expect(response.headers.get("set-cookie")).toContain("grade_tracker.sid=");
    });
    expect(hashMock).toHaveBeenCalledWith("a-valid-password", { type: 2 });
    expect(userMethods.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { email: user.email, passwordHash: "new-password-hash" },
      }),
    );
  });

  it("returns a duplicate-account response for a create race", async () => {
    userMethods.findUnique.mockResolvedValue(null);
    hashMock.mockResolvedValue("new-password-hash");
    userMethods.create.mockRejectedValue({ code: "P2002" });

    await withServer(createApp(), async (baseUrl) => {
      const response = await post(baseUrl, "/api/auth/register", {
        email: user.email,
        password: "a-valid-password",
      });

      expect(response.status).toBe(409);
      expect(await response.json()).toEqual({
        error: "An account with that email already exists.",
      });
    });
  });

  it("logs in, restores the session, and logs out", async () => {
    userMethods.findUnique.mockResolvedValue(user);
    verifyMock.mockResolvedValue(true);

    await withServer(createApp(), async (baseUrl) => {
      const login = await post(baseUrl, "/api/auth/login", {
        email: user.email,
        password: "a-valid-password",
      });
      const cookie = login.headers.get("set-cookie")?.split(";", 1)[0];

      expect(login.status).toBe(200);
      expect(cookie).toContain("grade_tracker.sid=");
      expect(await login.json()).toEqual({
        user: { id: user.id, email: user.email, createdAt: now.toISOString() },
      });

      const me = await fetch(`${baseUrl}/api/auth/me`, {
        headers: { Cookie: cookie ?? "" },
      });
      expect(me.status).toBe(200);
      expect(await me.json()).toEqual({
        user: { id: user.id, email: user.email, createdAt: now.toISOString() },
      });

      const logout = await fetch(`${baseUrl}/api/auth/logout`, {
        method: "POST",
        headers: { Cookie: cookie ?? "" },
      });
      expect(logout.status).toBe(204);
      expect(logout.headers.get("set-cookie")).toContain("grade_tracker.sid=");
    });
    expect(verifyMock).toHaveBeenCalledWith(user.passwordHash, "a-valid-password");
  });

  it("rejects a login when the password does not match", async () => {
    userMethods.findUnique.mockResolvedValue(user);
    verifyMock.mockResolvedValue(false);

    await withServer(createApp(), async (baseUrl) => {
      const response = await post(baseUrl, "/api/auth/login", {
        email: user.email,
        password: "wrong-password",
      });

      expect(response.status).toBe(401);
      expect(await response.json()).toEqual({ error: "Invalid email or password." });
    });
  });
});
