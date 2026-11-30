import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GuestSummary } from "./GuestSummary";

type MockResponse = Pick<Response, "ok" | "status" | "json">;

const token = "a".repeat(43);

const summary = {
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
};

function jsonResponse(body: unknown, status = 200): MockResponse {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  };
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("GuestSummary", () => {
  it("shows the shared GPA and course averages read-only", async () => {
    const fetchMock = vi.fn(async () => jsonResponse(summary));
    vi.stubGlobal("fetch", fetchMock);

    render(<GuestSummary token={token} />);

    expect(screen.getByText("Loading summary...")).toBeTruthy();
    expect(await screen.findByText("3.00")).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledWith(`/api/shared/${token}`);
    expect(screen.getByText("Shared by s***@example.com (read-only)")).toBeTruthy();
    expect(screen.getByText("Based on 3 graded credit hours.")).toBeTruthy();
    expect(screen.getByRole("rowheader", { name: "Software Engineering" })).toBeTruthy();
    expect(screen.getByText("80.00%")).toBeTruthy();
    expect(screen.getByText("No grade")).toBeTruthy();
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.queryByRole("textbox")).toBeNull();
  });

  it("handles a student with no courses yet", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        jsonResponse({ ...summary, courses: [], cumulativeGpa: null, gradedCreditHours: 0 }),
      ),
    );

    render(<GuestSummary token={token} />);

    expect(await screen.findByText("No GPA yet")).toBeTruthy();
    expect(screen.getByText("No courses have been added yet.")).toBeTruthy();
    expect(screen.getByText("Courses without grades are not included.")).toBeTruthy();
  });

  it("explains an invalid or revoked link", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => jsonResponse({ error: "This sharing link is not valid." }, 404)),
    );

    render(<GuestSummary token={token} />);

    expect(await screen.findByRole("alert")).toHaveProperty(
      "textContent",
      "This sharing link is invalid or has been revoked.",
    );
  });

  it("reports a server error", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => jsonResponse({}, 500)));

    render(<GuestSummary token={token} />);

    expect(await screen.findByRole("alert")).toHaveProperty(
      "textContent",
      "Unable to load this summary. Please try again later.",
    );
  });

  it("reports a network failure", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));

    render(<GuestSummary token={token} />);

    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveProperty(
        "textContent",
        "Unable to reach the server. Please try again.",
      ),
    );
  });
});
