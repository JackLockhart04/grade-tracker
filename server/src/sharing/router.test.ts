import type { Server } from "node:http";
import express, { type Express } from "express";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../database/prisma.js", () => ({
  prisma: {
    shareLink: {
      findUnique: vi.fn(),
      upsert: vi.fn(),
      deleteMany: vi.fn(),
    },
  },
}));

import { createApp } from "../app.js";
import { prisma } from "../database/prisma.js";
import { createShareRouter, hashShareToken } from "./router.js";

const userId = "8cff8f02-9455-47f7-8e56-683d43481ee1";
const now = new Date("2026-11-30T12:00:00.000Z");
const shareLinkMethods = prisma.shareLink as unknown as Record<
  string,
  ReturnType<typeof vi.fn>
>;

function authenticatedApp() {
  const app = express();
  app.use((_request, response, next) => {
    response.locals.userId = userId;
    next();
  });
  app.use("/api", createShareRouter());
  return app;
}

async function request(app: Express, path: string, method = "GET") {
  let server: Server | undefined;
  await new Promise<void>((resolve) => {
    server = app.listen(0, "127.0.0.1", resolve);
  });
  const address = server.address();
  if (!address || typeof address === "string") {
    throw new Error("Test server did not bind to a TCP port.");
  }

  try {
    return await fetch(`http://127.0.0.1:${address.port}${path}`, { method });
  } finally {
    await new Promise<void>((resolve, reject) => {
      server?.close((error) => (error ? reject(error) : resolve()));
    });
  }
}

describe("share link management", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("requires authentication", async () => {
    const response = await request(createApp(), "/api/shares");

    expect(response.status).toBe(401);
    expect(shareLinkMethods.findUnique).not.toHaveBeenCalled();
  });

  it("reports whether sharing is active", async () => {
    shareLinkMethods.findUnique.mockResolvedValue({ createdAt: now });

    const response = await request(authenticatedApp(), "/api/shares");

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ active: true, createdAt: now.toISOString() });
    expect(shareLinkMethods.findUnique).toHaveBeenCalledWith({
      where: { userId },
      select: { createdAt: true },
    });
  });

  it("returns an inactive status when no link exists", async () => {
    shareLinkMethods.findUnique.mockResolvedValue(null);

    const response = await request(authenticatedApp(), "/api/shares");

    expect(await response.json()).toEqual({ active: false, createdAt: null });
  });

  it("returns a random token but stores only its hash", async () => {
    shareLinkMethods.upsert.mockResolvedValue({ createdAt: now });

    const response = await request(authenticatedApp(), "/api/shares", "POST");
    const body = (await response.json()) as { token: string };
    const call = shareLinkMethods.upsert.mock.calls[0]?.[0];

    expect(response.status).toBe(201);
    expect(body.token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(call).toEqual({
      where: { userId },
      update: {
        tokenHash: hashShareToken(body.token),
        createdAt: expect.any(Date),
      },
      create: {
        userId,
        tokenHash: hashShareToken(body.token),
        createdAt: expect.any(Date),
      },
      select: { createdAt: true },
    });
    expect(JSON.stringify(call)).not.toContain(body.token);
  });

  it("revokes only the signed-in student's link", async () => {
    shareLinkMethods.deleteMany.mockResolvedValue({ count: 1 });

    const response = await request(authenticatedApp(), "/api/shares", "DELETE");

    expect(response.status).toBe(204);
    expect(shareLinkMethods.deleteMany).toHaveBeenCalledWith({ where: { userId } });
  });
});
