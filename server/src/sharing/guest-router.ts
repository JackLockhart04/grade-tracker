import { Router } from "express";
import { prisma } from "../database/prisma.js";
import {
  calculateCategoryGrade,
  calculateCourseGrade,
  calculateCumulativeGpa,
} from "../grades/calculations.js";
import { hashShareToken } from "./router.js";

// tokens from POST /api/shares are 32 random bytes in base64url (43 characters)
const tokenPattern = /^[A-Za-z0-9_-]{43}$/;

function numberValue(value: { toString(): string }): number {
  return Number(value.toString());
}

// "student@example.com" becomes "s***@example.com" so the guest page
// does not show the full address
export function maskEmail(email: string): string {
  const [name, domain] = email.split("@");
  return `${name.slice(0, 1)}***@${domain}`;
}

export function createGuestRouter() {
  const router = Router();

  // no login needed: the secret token in the URL is the permission
  router.get("/shared/:token", async (request, response, next) => {
    try {
      const token = request.params.token;
      if (!tokenPattern.test(token)) {
        response.status(404).json({ error: "This sharing link is not valid." });
        return;
      }

      const shareLink = await prisma.shareLink.findUnique({
        where: { tokenHash: hashShareToken(token) },
        select: {
          user: {
            select: {
              email: true,
              courses: {
                orderBy: { createdAt: "asc" },
                select: {
                  name: true,
                  term: true,
                  creditHours: true,
                  categories: {
                    select: {
                      weightPercentage: true,
                      assignments: {
                        select: { earnedPoints: true, possiblePoints: true },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      });

      if (!shareLink) {
        response.status(404).json({ error: "This sharing link is not valid." });
        return;
      }

      const courses = shareLink.user.courses.map((course) => {
        const grade = calculateCourseGrade(
          course.categories.map((category) => ({
            weightPercentage: numberValue(category.weightPercentage),
            averagePercentage: calculateCategoryGrade(
              category.assignments.map((assignment) => ({
                earnedPoints: numberValue(assignment.earnedPoints),
                possiblePoints: numberValue(assignment.possiblePoints),
              })),
            ).averagePercentage,
          })),
        );

        return {
          name: course.name,
          term: course.term,
          creditHours: numberValue(course.creditHours),
          currentAveragePercentage: grade.currentAveragePercentage,
          letterGrade: grade.letterGrade,
          gradePoints: grade.gradePoints,
        };
      });

      response.json({
        student: maskEmail(shareLink.user.email),
        courses: courses.map(({ gradePoints: _gradePoints, ...course }) => course),
        ...calculateCumulativeGpa(courses),
      });
    } catch (error) {
      next(error);
    }
  });

  return router;
}
