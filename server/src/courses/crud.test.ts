import type { Server } from "node:http";
import express, { type Express } from "express";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../database/prisma.js", () => ({
  prisma: {
    course: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    category: {
      findFirst: vi.fn(),
      delete: vi.fn(),
    },
  },
}));

import { prisma } from "../database/prisma.js";
import { createCourseRouter } from "./router.js";

const courseId = "8cff8f02-9455-47f7-8e56-683d43481ee1";
const now = new Date("2026-11-29T12:00:00.000Z");
const courseMethods = prisma.course as unknown as Record<string, ReturnType<typeof vi.fn>>;

function decimal(value: number) {
  return { toString: () => String(value) };
}

function courseData(overrides: Record<string, unknown> = {}) {
  return {
    id: courseId,
    name: "Software Engineering",
    term: "Fall 2026",
    creditHours: decimal(3),
    createdAt: now,
    updatedAt: now,
    categories: [],
    ...overrides,
  };
}

function authenticatedApp() {
  const app = express();
  app.use(express.json());
  app.use((_request, response, next) => {
    response.locals.userId = "signed-in-user";
    next();
  });
  app.use("/api", createCourseRouter());
  app.use((_error: unknown, _request: express.Request, response: express.Response, _next: express.NextFunction) => {
    response.status(500).json({ error: "Unexpected test error." });
  });
  return app;
}

async function request(
  app: Express,
  path: string,
  method = "GET",
  body?: unknown,
) {
  let server: Server | undefined;
  await new Promise<void>((resolve) => {
    server = app.listen(0, "127.0.0.1", resolve);
  });
  const address = server.address();
  if (!address || typeof address === "string") {
    throw new Error("Test server did not bind to a TCP port.");
  }

  try {
    return await fetch(`http://127.0.0.1:${address.port}${path}`, {
      method,
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } finally {
    await new Promise<void>((resolve, reject) => {
      server?.close((error) => (error ? reject(error) : resolve()));
    });
  }
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("course CRUD routes", () => {
  it("lists owned courses and calculates the cumulative GPA", async () => {
    courseMethods.findMany.mockResolvedValue([courseData()]);

    const response = await request(authenticatedApp(), "/api/courses");

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      courses: [expect.objectContaining({ id: courseId, name: "Software Engineering" })],
      cumulativeGpa: null,
      gradedCreditHours: 0,
    });
    expect(courseMethods.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: "signed-in-user" } }),
    );
  });

  it.each([
    [{ name: "", term: "Fall 2026", creditHours: 3 }],
    [{ name: "Course", term: "", creditHours: 3 }],
    [{ name: "Course", term: "Fall 2026", creditHours: 0 }],
    [{ name: "Course", term: "Fall 2026", creditHours: 3.25 }],
    [{ name: "Course", term: "Fall 2026", creditHours: Number.NaN }],
  ])("rejects invalid course creation input: %o", async (body) => {
    const response = await request(authenticatedApp(), "/api/courses", "POST", body);

    expect(response.status).toBe(400);
    expect(courseMethods.create).not.toHaveBeenCalled();
  });

  it("creates a trimmed course for the signed-in user", async () => {
    courseMethods.create.mockResolvedValue(courseData());

    const response = await request(authenticatedApp(), "/api/courses", "POST", {
      name: "  Software Engineering  ",
      term: "  Fall 2026  ",
      creditHours: 3,
    });

    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({
      course: expect.objectContaining({ id: courseId, creditHours: 3, totalWeight: 0 }),
    });
    expect(courseMethods.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          userId: "signed-in-user",
          name: "Software Engineering",
          term: "Fall 2026",
          creditHours: 3,
        },
      }),
    );
  });

  it("rejects an invalid course ID without querying Prisma", async () => {
    const response = await request(authenticatedApp(), "/api/courses/not-a-uuid");

    expect(response.status).toBe(404);
    expect(courseMethods.findFirst).not.toHaveBeenCalled();
  });

  it("returns 404 for a missing or unowned course", async () => {
    courseMethods.findFirst.mockResolvedValue(null);

    const response = await request(authenticatedApp(), `/api/courses/${courseId}`);

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "Course not found." });
  });

  it("gets an owned course", async () => {
    courseMethods.findFirst.mockResolvedValue(courseData());

    const response = await request(authenticatedApp(), `/api/courses/${courseId}`);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      course: expect.objectContaining({ id: courseId, name: "Software Engineering" }),
    });
    expect(courseMethods.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: courseId, userId: "signed-in-user" },
      }),
    );
  });

  it("rejects invalid course update input", async () => {
    courseMethods.findFirst.mockResolvedValue({ id: courseId });

    const response = await request(authenticatedApp(), `/api/courses/${courseId}`, "PATCH", {
      name: "Course",
      term: "Fall 2026",
      creditHours: 31,
    });

    expect(response.status).toBe(400);
    expect(courseMethods.update).not.toHaveBeenCalled();
  });

  it("does not update a missing or unowned course", async () => {
    courseMethods.findFirst.mockResolvedValue(null);

    const response = await request(authenticatedApp(), `/api/courses/${courseId}`, "PATCH", {
      name: "Course",
      term: "Fall 2026",
      creditHours: 3,
    });

    expect(response.status).toBe(404);
    expect(courseMethods.update).not.toHaveBeenCalled();
  });

  it("updates an owned course", async () => {
    courseMethods.findFirst.mockResolvedValue({ id: courseId });
    courseMethods.update.mockResolvedValue(courseData({ name: "Software Design" }));

    const response = await request(authenticatedApp(), `/api/courses/${courseId}`, "PATCH", {
      name: "Software Design",
      term: "Fall 2026",
      creditHours: 3,
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      course: expect.objectContaining({ name: "Software Design" }),
    });
    expect(courseMethods.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: courseId },
        data: { name: "Software Design", term: "Fall 2026", creditHours: 3 },
      }),
    );
  });

  it("does not delete a missing or unowned course", async () => {
    courseMethods.findFirst.mockResolvedValue(null);

    const response = await request(authenticatedApp(), `/api/courses/${courseId}`, "DELETE");

    expect(response.status).toBe(404);
    expect(courseMethods.delete).not.toHaveBeenCalled();
  });

  it("deletes an owned course", async () => {
    courseMethods.findFirst.mockResolvedValue({ id: courseId });
    courseMethods.delete.mockResolvedValue({ id: courseId });

    const response = await request(authenticatedApp(), `/api/courses/${courseId}`, "DELETE");

    expect(response.status).toBe(204);
    expect(courseMethods.delete).toHaveBeenCalledWith({ where: { id: courseId } });
  });

  it("passes database failures to the application error handler", async () => {
    courseMethods.findMany.mockRejectedValue(new Error("database unavailable"));

    const response = await request(authenticatedApp(), "/api/courses");

    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: "Unexpected test error." });
  });
});

