import { createHash, randomBytes } from "node:crypto";
import { Router } from "express";
import { prisma } from "../database/prisma.js";

export function hashShareToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function createShareRouter() {
  const router = Router();

  router.get("/shares", async (_request, response, next) => {
    try {
      const shareLink = await prisma.shareLink.findUnique({
        where: { userId: response.locals.userId as string },
        select: { createdAt: true },
      });

      response.json({
        active: Boolean(shareLink),
        createdAt: shareLink?.createdAt.toISOString() ?? null,
      });
    } catch (error) {
      next(error);
    }
  });

  router.post("/shares", async (_request, response, next) => {
    try {
      const userId = response.locals.userId as string;
      const token = randomBytes(32).toString("base64url");
      const tokenHash = hashShareToken(token);
      const createdAt = new Date();
      const shareLink = await prisma.shareLink.upsert({
        where: { userId },
        update: { tokenHash, createdAt },
        create: { userId, tokenHash, createdAt },
        select: { createdAt: true },
      });

      response.status(201).json({
        active: true,
        createdAt: shareLink.createdAt.toISOString(),
        token,
      });
    } catch (error) {
      next(error);
    }
  });

  router.delete("/shares", async (_request, response, next) => {
    try {
      await prisma.shareLink.deleteMany({
        where: { userId: response.locals.userId as string },
      });
      response.status(204).send();
    } catch (error) {
      next(error);
    }
  });

  return router;
}
