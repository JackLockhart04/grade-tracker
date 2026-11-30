import type { Server } from "node:http";
import type { Express } from "express";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../database/prisma.js", () => ({
  prisma: {
    shareLink: {
      findUnique: vi.fn(),
      upsert: vi.fn(),
      deleteMany: vi.fn(),
    },
    course: {
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
  },
}));

import { createApp } from "../app.js";
import { prisma } from "../database/prisma.js";
import { maskEmail } from "./guest-router.js";
import { hashShareToken } from "./router.js";

const token = "a".repeat(43);
const shareLinkMethods = prisma.shareLink as unknown as Record<
  string,
  ReturnType<typeof vi.fn>
>;
const courseMethods = prisma.course as unknown as Record<string, ReturnType<typeof vi.fn>>;

// Prisma returns Decimal objects; anything with toString() works the same way
const decimal = (value: number) => ({ toString: () => String(value) });

const sharedUser = {
  email: "student@example.com",
  courses: [
    {
      name: "Software Engineering",
      term: "Fall 2026",
      creditHours: decimal(3),
      categories: [
        {
          weightPercentage: decimal(30),
          assignments: [{ earnedPoints: decimal(8), possiblePoints: decimal(10) }],
        },
        { weightPercentage: decimal(50), assignments: [] },
      ],
    },
    {
      name: "History",
      term: "Fall 2026",
      creditHours: decimal(3),
      categories: [],
    },
  ],
};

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

describe("guest viewing", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns a read-only summary without a login", async () => {
    shareLinkMethods.findUnique.mockResolvedValue({ user: sharedUser });

    const response = await request(createApp(), `/api/shared/${token}`);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      student: "s***@example.com",
      courses: [
        {
          name: "Software Engineering",
          term: "Fall 2026",
          creditHours: 3,
          currentAveragePercentage: 80,
          letterGrade: "B",
        },
        {
          name: "History",
          term: "Fall 2026",
          creditHours: 3,
          currentAveragePercentage: null,
          letterGrade: null,
        },
      ],
      cumulativeGpa: 3,
      gradedCreditHours: 3,
    });
  });

  it("looks the link up by the token hash only", async () => {
    shareLinkMethods.findUnique.mockResolvedValue({ user: sharedUser });

    await request(createApp(), `/api/shared/${token}`);
    const call = shareLinkMethods.findUnique.mock.calls[0]?.[0];

    expect(call.where).toEqual({ tokenHash: hashShareToken(token) });
    expect(JSON.stringify(call)).not.toContain(token);
  });

  it("returns 404 for a revoked or unknown link", async () => {
    shareLinkMethods.findUnique.mockResolvedValue(null);

    const response = await request(createApp(), `/api/shared/${token}`);

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "This sharing link is not valid." });
  });

  it("returns 404 for a malformed token without querying the database", async () => {
    const response = await request(createApp(), "/api/shared/not-a-token");

    expect(response.status).toBe(404);
    expect(shareLinkMethods.findUnique).not.toHaveBeenCalled();
  });

  it("passes database errors to the error handler", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    shareLinkMethods.findUnique.mockRejectedValue(new Error("database down"));

    const response = await request(createApp(), `/api/shared/${token}`);

    expect(response.status).toBe(500);
    consoleError.mockRestore();
  });

  it.each(["POST", "PATCH", "PUT", "DELETE"])(
    "does not allow %s on a shared link",
    async (method) => {
      const response = await request(createApp(), `/api/shared/${token}`, method);

      expect([401, 404, 405]).toContain(response.status);
      expect(shareLinkMethods.findUnique).not.toHaveBeenCalled();
      expect(shareLinkMethods.upsert).not.toHaveBeenCalled();
      expect(shareLinkMethods.deleteMany).not.toHaveBeenCalled();
      expect(courseMethods.create).not.toHaveBeenCalled();
      expect(courseMethods.update).not.toHaveBeenCalled();
      expect(courseMethods.delete).not.toHaveBeenCalled();
    },
  );

  it("does not let a guest without a session read the student routes", async () => {
    const response = await request(createApp(), "/api/courses");

    expect(response.status).toBe(401);
    expect(courseMethods.findMany).not.toHaveBeenCalled();
  });

  it("masks the student's email", () => {
    expect(maskEmail("demo@example.com")).toBe("d***@example.com");
  });
});
