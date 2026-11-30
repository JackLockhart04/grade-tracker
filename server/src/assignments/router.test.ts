import type { Server } from "node:http";
import express, { type Express } from "express";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../database/prisma.js", () => ({
  prisma: {
    category: {
      findFirst: vi.fn(),
    },
    assignment: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
  },
}));

import { prisma } from "../database/prisma.js";
import { createAssignmentRouter } from "./router.js";

const categoryId = "935457a4-99ba-441c-b48f-d4d15159927e";
const assignmentId = "64857026-4db6-4db7-b0eb-5374cfaf96a2";
const now = new Date("2026-11-29T12:00:00.000Z");
const categoryMethods = prisma.category as unknown as Record<string, ReturnType<typeof vi.fn>>;
const assignmentMethods = prisma.assignment as unknown as Record<string, ReturnType<typeof vi.fn>>;

function decimal(value: number) {
  return { toString: () => String(value) };
}

function assignmentData(overrides: Record<string, unknown> = {}) {
  return {
    id: assignmentId,
    categoryId,
    name: "Homework 1",
    earnedPoints: decimal(8),
    possiblePoints: decimal(10),
    createdAt: now,
    updatedAt: now,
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
  app.use("/api", createAssignmentRouter());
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

describe("assignment routes", () => {
  it("rejects invalid category and assignment IDs", async () => {
    const app = authenticatedApp();

    const responses = await Promise.all([
      request(app, "/api/categories/not-a-uuid/assignments"),
      request(app, "/api/categories/not-a-uuid/assignments", "POST", {
        name: "Homework",
        earnedPoints: 8,
        possiblePoints: 10,
      }),
      request(app, "/api/assignments/not-a-uuid"),
      request(app, "/api/assignments/not-a-uuid", "PATCH", {
        name: "Homework",
        earnedPoints: 8,
        possiblePoints: 10,
      }),
      request(app, "/api/assignments/not-a-uuid", "DELETE"),
    ]);

    expect(responses.map((response) => response.status)).toEqual([404, 404, 404, 404, 404]);
    expect(categoryMethods.findFirst).not.toHaveBeenCalled();
    expect(assignmentMethods.findFirst).not.toHaveBeenCalled();
  });

  it("lists owned assignments in creation order", async () => {
    categoryMethods.findFirst.mockResolvedValue({ id: categoryId });
    assignmentMethods.findMany.mockResolvedValue([
      assignmentData(),
      assignmentData({
        id: "f4585506-5b48-4f65-bffc-4a720c9bc8c8",
        name: "Homework 2",
        earnedPoints: decimal(9.5),
      }),
    ]);

    const response = await request(authenticatedApp(), `/api/categories/${categoryId}/assignments`);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      assignments: [
        expect.objectContaining({ id: assignmentId, earnedPoints: 8, possiblePoints: 10 }),
        expect.objectContaining({ name: "Homework 2", earnedPoints: 9.5 }),
      ],
    });
    expect(categoryMethods.findFirst).toHaveBeenCalledWith({
      where: { id: categoryId, course: { userId: "signed-in-user" } },
      select: { id: true },
    });
    expect(assignmentMethods.findMany).toHaveBeenCalledWith({
      where: { categoryId },
      orderBy: { createdAt: "asc" },
    });
  });

  it("does not list assignments for a missing or unowned category", async () => {
    categoryMethods.findFirst.mockResolvedValue(null);

    const response = await request(authenticatedApp(), `/api/categories/${categoryId}/assignments`);

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "Category not found." });
    expect(assignmentMethods.findMany).not.toHaveBeenCalled();
  });

  it.each([
    [{ name: 42, earnedPoints: 8, possiblePoints: 10 }],
    [{ name: "", earnedPoints: 8, possiblePoints: 10 }],
    [{ name: "x".repeat(151), earnedPoints: 8, possiblePoints: 10 }],
    [{ name: "Homework", earnedPoints: -1, possiblePoints: 10 }],
    [{ name: "Homework", earnedPoints: 8.001, possiblePoints: 10 }],
    [{ name: "Homework", earnedPoints: 8, possiblePoints: 0 }],
    [{ name: "Homework", earnedPoints: 8, possiblePoints: Number.POSITIVE_INFINITY }],
    [{ name: "Homework", earnedPoints: 100_000_000, possiblePoints: 10 }],
  ])("rejects invalid assignment input: %o", async (body) => {
    const response = await request(
      authenticatedApp(),
      `/api/categories/${categoryId}/assignments`,
      "POST",
      body,
    );

    expect(response.status).toBe(400);
    expect(assignmentMethods.create).not.toHaveBeenCalled();
  });

  it("does not create an assignment for a missing or unowned category", async () => {
    categoryMethods.findFirst.mockResolvedValue(null);

    const response = await request(
      authenticatedApp(),
      `/api/categories/${categoryId}/assignments`,
      "POST",
      { name: "Homework", earnedPoints: 12, possiblePoints: 10 },
    );

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "Category not found." });
  });

  it("creates an assignment and permits extra credit", async () => {
    categoryMethods.findFirst.mockResolvedValue({ id: categoryId });
    assignmentMethods.create.mockResolvedValue(
      assignmentData({ name: "Homework 2", earnedPoints: decimal(12) }),
    );

    const response = await request(
      authenticatedApp(),
      `/api/categories/${categoryId}/assignments`,
      "POST",
      { name: "  Homework 2  ", earnedPoints: 12, possiblePoints: 10 },
    );

    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({
      assignment: expect.objectContaining({ name: "Homework 2", earnedPoints: 12 }),
    });
    expect(assignmentMethods.create).toHaveBeenCalledWith({
      data: { categoryId, name: "Homework 2", earnedPoints: 12, possiblePoints: 10 },
    });
  });

  it("gets an owned assignment", async () => {
    assignmentMethods.findFirst.mockResolvedValue(assignmentData());

    const response = await request(authenticatedApp(), `/api/assignments/${assignmentId}`);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      assignment: expect.objectContaining({ id: assignmentId, name: "Homework 1" }),
    });
    expect(assignmentMethods.findFirst).toHaveBeenCalledWith({
      where: {
        id: assignmentId,
        category: { course: { userId: "signed-in-user" } },
      },
    });
  });

  it("returns 404 for a missing or unowned assignment", async () => {
    assignmentMethods.findFirst.mockResolvedValue(null);

    const response = await request(authenticatedApp(), `/api/assignments/${assignmentId}`);

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "Assignment not found." });
  });

  it("rejects invalid update input", async () => {
    const response = await request(
      authenticatedApp(),
      `/api/assignments/${assignmentId}`,
      "PATCH",
      { name: "Homework", earnedPoints: 8, possiblePoints: 0 },
    );

    expect(response.status).toBe(400);
    expect(assignmentMethods.findFirst).not.toHaveBeenCalled();
  });

  it("does not update a missing or unowned assignment", async () => {
    assignmentMethods.findFirst.mockResolvedValue(null);

    const response = await request(
      authenticatedApp(),
      `/api/assignments/${assignmentId}`,
      "PATCH",
      { name: "Updated homework", earnedPoints: 9, possiblePoints: 10 },
    );

    expect(response.status).toBe(404);
    expect(assignmentMethods.update).not.toHaveBeenCalled();
  });

  it("updates an owned assignment", async () => {
    assignmentMethods.findFirst.mockResolvedValue({ id: assignmentId });
    assignmentMethods.update.mockResolvedValue(
      assignmentData({ name: "Updated homework", earnedPoints: decimal(9) }),
    );

    const response = await request(
      authenticatedApp(),
      `/api/assignments/${assignmentId}`,
      "PATCH",
      { name: "Updated homework", earnedPoints: 9, possiblePoints: 10 },
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      assignment: expect.objectContaining({ name: "Updated homework", earnedPoints: 9 }),
    });
    expect(assignmentMethods.update).toHaveBeenCalledWith({
      where: { id: assignmentId },
      data: { name: "Updated homework", earnedPoints: 9, possiblePoints: 10 },
    });
  });

  it("does not delete a missing or unowned assignment", async () => {
    assignmentMethods.findFirst.mockResolvedValue(null);

    const response = await request(
      authenticatedApp(),
      `/api/assignments/${assignmentId}`,
      "DELETE",
    );

    expect(response.status).toBe(404);
    expect(assignmentMethods.delete).not.toHaveBeenCalled();
  });

  it("deletes an owned assignment", async () => {
    assignmentMethods.findFirst.mockResolvedValue({ id: assignmentId });
    assignmentMethods.delete.mockResolvedValue({ id: assignmentId });

    const response = await request(
      authenticatedApp(),
      `/api/assignments/${assignmentId}`,
      "DELETE",
    );

    expect(response.status).toBe(204);
    expect(assignmentMethods.delete).toHaveBeenCalledWith({ where: { id: assignmentId } });
  });

  it("passes database failures to the application error handler", async () => {
    categoryMethods.findFirst.mockRejectedValue(new Error("database unavailable"));

    const response = await request(authenticatedApp(), `/api/categories/${categoryId}/assignments`);

    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: "Unexpected test error." });
  });
});

