import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("./Dashboard", () => ({
  Dashboard: ({
    user,
    onLogout,
  }: {
    user: { email: string };
    onLogout: () => Promise<void>;
  }) => (
    <main>
      <p>Dashboard for {user.email}</p>
      <button type="button" onClick={() => void onLogout()}>
        Log out
      </button>
    </main>
  ),
}));

vi.mock("./GuestSummary", () => ({
  GuestSummary: ({ token }: { token: string }) => <p>Guest summary for {token}</p>,
}));

import App from "./App";

type MockResponse = Pick<Response, "ok" | "status" | "json">;

const user = {
  id: "user-1",
  email: "student@example.com",
  createdAt: "2026-11-29T12:00:00.000Z",
};

function jsonResponse(body: unknown, status = 200): MockResponse {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  };
}

function enterCredentials(email = user.email, password = "valid-password-123") {
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: email } });
  fireEvent.change(screen.getByLabelText("Password"), { target: { value: password } });
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  window.location.hash = "";
});

describe("App authentication", () => {
  it("restores an existing session", async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ user }));
    vi.stubGlobal("fetch", fetchMock);

    render(<App />);

    expect(screen.getByText("Loading...")).toBeTruthy();
    expect(await screen.findByText(`Dashboard for ${user.email}`)).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledWith("/api/auth/me");
  });

  it("shows the login form when no session exists", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => jsonResponse({ error: "Authentication required." }, 401)));

    render(<App />);

    expect(await screen.findByRole("heading", { name: "Log in" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Log in" })).toBeTruthy();
  });

  it("logs in and sends normalized form data to the API", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ error: "Authentication required." }, 401))
      .mockResolvedValueOnce(jsonResponse({ user }));
    vi.stubGlobal("fetch", fetchMock);

    render(<App />);
    await screen.findByRole("heading", { name: "Log in" });
    enterCredentials();
    fireEvent.click(screen.getByRole("button", { name: "Log in" }));

    expect(await screen.findByText(`Dashboard for ${user.email}`)).toBeTruthy();
    expect(fetchMock).toHaveBeenLastCalledWith("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: user.email, password: "valid-password-123" }),
    });
  });

  it("switches to registration and displays a server validation error", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ error: "Authentication required." }, 401))
      .mockResolvedValueOnce(jsonResponse({ error: "Email is already registered." }, 409));
    vi.stubGlobal("fetch", fetchMock);

    render(<App />);
    await screen.findByRole("heading", { name: "Log in" });
    fireEvent.click(screen.getByRole("button", { name: "Need an account? Register" }));

    expect(screen.getByRole("heading", { name: "Create an account" })).toBeTruthy();
    expect(screen.getByText("Use at least 12 characters.")).toBeTruthy();
    expect((screen.getByLabelText("Password") as HTMLInputElement).minLength).toBe(12);

    enterCredentials();
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));

    expect(await screen.findByRole("alert")).toHaveProperty(
      "textContent",
      "Email is already registered.",
    );
    expect(fetchMock.mock.calls[1]?.[0]).toBe("/api/auth/register");

    fireEvent.click(screen.getByRole("button", { name: "Already have an account? Log in" }));
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("uses a generic authentication error when the response has no message", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({}, 401))
      .mockResolvedValueOnce(jsonResponse({}, 401));
    vi.stubGlobal("fetch", fetchMock);

    render(<App />);
    await screen.findByRole("heading", { name: "Log in" });
    enterCredentials();
    fireEvent.click(screen.getByRole("button", { name: "Log in" }));

    expect(await screen.findByRole("alert")).toHaveProperty(
      "textContent",
      "Authentication failed.",
    );
  });

  it("reports a network failure during authentication", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({}, 401))
      .mockRejectedValueOnce(new Error("offline"));
    vi.stubGlobal("fetch", fetchMock);

    render(<App />);
    await screen.findByRole("heading", { name: "Log in" });
    enterCredentials();
    fireEvent.click(screen.getByRole("button", { name: "Log in" }));

    expect(await screen.findByRole("alert")).toHaveProperty(
      "textContent",
      "Unable to reach the server. Please try again.",
    );
  });

  it("logs out an authenticated user", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ user }))
      .mockResolvedValueOnce(jsonResponse({}, 204));
    vi.stubGlobal("fetch", fetchMock);

    render(<App />);
    await screen.findByText(`Dashboard for ${user.email}`);
    fireEvent.click(screen.getByRole("button", { name: "Log out" }));

    expect(await screen.findByRole("heading", { name: "Log in" })).toBeTruthy();
    expect(fetchMock).toHaveBeenLastCalledWith("/api/auth/logout", { method: "POST" });
  });

  it("keeps the dashboard visible when logout cannot reach the server", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ user }))
      .mockRejectedValueOnce(new Error("offline"));
    vi.stubGlobal("fetch", fetchMock);

    render(<App />);
    await screen.findByText(`Dashboard for ${user.email}`);
    fireEvent.click(screen.getByRole("button", { name: "Log out" }));

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    expect(screen.getByText(`Dashboard for ${user.email}`)).toBeTruthy();
  });
});


describe("App guest links", () => {
  it("shows the guest summary for a sharing link instead of the login form", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => jsonResponse({}, 401)));
    window.location.hash = "#/share/abc123";

    render(<App />);

    expect(await screen.findByText("Guest summary for abc123")).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "Log in" })).toBeNull();
  });

  it("switches to the guest summary when the hash changes", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => jsonResponse({}, 401)));

    render(<App />);
    await screen.findByRole("heading", { name: "Log in" });

    act(() => {
      window.location.hash = "#/share/xyz789";
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    });

    expect(await screen.findByText("Guest summary for xyz789")).toBeTruthy();
  });
});
