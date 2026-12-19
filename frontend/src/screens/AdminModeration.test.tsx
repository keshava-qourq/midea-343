import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import Screen from "./AdminModeration";
import { api } from "@/api/client";

function renderModeration() {
  return render(
    <MemoryRouter initialEntries={["/admin-moderation"]}>
      <Screen />
    </MemoryRouter>,
  );
}

function makeQueueItem(overrides = {}) {
  return {
    reportId: "rep-1",
    targetType: "photo",
    photoId: "ph-1",
    commentId: null,
    reason: "Spam or scam",
    reporterCount: 3,
    createdAt: "18 Dec, 08:41",
    ...overrides,
  };
}

describe("AdminModeration: review the moderation queue and remove content", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("[AC-047] shows a loading state while the queue loads", async () => {
    vi.spyOn(api, "GET").mockImplementation(() => new Promise(() => {}));
    renderModeration();

    expect(screen.getByText("Loading the moderation queue")).toBeInTheDocument();
  });

  it("[AC-047] shows reported items with their reason and reporter count", async () => {
    vi.spyOn(api, "GET").mockResolvedValue({
      data: {
        items: [
          makeQueueItem(),
          makeQueueItem({
            reportId: "rep-2",
            targetType: "comment",
            photoId: null,
            commentId: "cm-1",
            reason: "Harassment",
            reporterCount: 1,
          }),
        ],
      },
      error: undefined,
      response: new Response(),
    });

    renderModeration();

    expect(await screen.findByText("Spam or scam")).toBeInTheDocument();
    expect(screen.getByText(/3 reports/)).toBeInTheDocument();
    expect(screen.getByText("Harassment")).toBeInTheDocument();
    expect(screen.getByText(/1 report\b/)).toBeInTheDocument();
    expect(screen.getByText("Photo")).toBeInTheDocument();
    expect(screen.getByText("Comment")).toBeInTheDocument();
  });

  it("[AC-047] shows an empty queue message when there is nothing to review", async () => {
    vi.spyOn(api, "GET").mockResolvedValue({
      data: { items: [] },
      error: undefined,
      response: new Response(),
    });

    renderModeration();

    expect(await screen.findByText("Queue clear")).toBeInTheDocument();
  });

  it("[AC-047] shows an error and a retry when the queue fails to load", async () => {
    vi.spyOn(api, "GET").mockResolvedValue({
      data: undefined,
      error: { code: "SERVER_ERROR", message: "Something went wrong loading the queue." },
      response: new Response(null, { status: 500 }),
    });

    renderModeration();

    expect(await screen.findByText("Something went wrong loading the queue.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
  });

  it("[AC-048] denies access to a non-admin user", async () => {
    vi.spyOn(api, "GET").mockResolvedValue({
      data: undefined,
      error: { detail: "Admins only." },
      response: new Response(null, { status: 403 }),
    });

    renderModeration();

    expect(await screen.findByText("Admins only")).toBeInTheDocument();
    expect(screen.getByText(/Moderation is limited to admins\./)).toBeInTheDocument();
    expect(screen.queryByText("Queue clear")).not.toBeInTheDocument();
  });

  it("[AC-049] removes a reported item and resolves its report", async () => {
    const getSpy = vi.spyOn(api, "GET").mockResolvedValue({
      data: { items: [makeQueueItem()] },
      error: undefined,
      response: new Response(),
    });
    const postSpy = vi.spyOn(api, "POST").mockResolvedValue({
      data: { reportId: "rep-1", message: "Content removed and report resolved." },
      error: undefined,
      response: new Response(),
    });

    renderModeration();
    expect(await screen.findByText("Spam or scam")).toBeInTheDocument();

    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Remove photo" }));
    await user.click(screen.getByRole("button", { name: "Yes, remove it" }));

    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith("/admin/moderation/{report_id}/remove", {
        params: { path: { report_id: "rep-1" } },
      });
    });

    expect(await screen.findByText("Content removed and report resolved.")).toBeInTheDocument();
    expect(screen.queryByText("Spam or scam")).not.toBeInTheDocument();
    expect(getSpy).toHaveBeenCalledTimes(1);
  });

  it("[AC-049] shows the server's error and keeps the item when removal fails", async () => {
    vi.spyOn(api, "GET").mockResolvedValue({
      data: { items: [makeQueueItem()] },
      error: undefined,
      response: new Response(),
    });
    vi.spyOn(api, "POST").mockResolvedValue({
      data: undefined,
      error: {
        code: "REPORT_NOT_FOUND",
        message: "This report does not exist or has already been resolved.",
      },
      response: new Response(null, { status: 404 }),
    });

    renderModeration();
    expect(await screen.findByText("Spam or scam")).toBeInTheDocument();

    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Remove photo" }));
    await user.click(screen.getByRole("button", { name: "Yes, remove it" }));

    expect(
      await screen.findByText("This report does not exist or has already been resolved."),
    ).toBeInTheDocument();
    expect(screen.getByText("Spam or scam")).toBeInTheDocument();
  });

  it("[AC-050] bans a user from the moderation queue and shows the confirmation", async () => {
    vi.spyOn(api, "GET").mockResolvedValue({
      data: { items: [makeQueueItem()] },
      error: undefined,
      response: new Response(),
    });
    const postSpy = vi.spyOn(api, "POST").mockResolvedValue({
      data: { message: "User banned." },
      error: undefined,
      response: new Response(),
    });

    renderModeration();
    expect(await screen.findByText("Spam or scam")).toBeInTheDocument();

    const user = userEvent.setup();
    await user.type(screen.getByLabelText("Ban a user"), "user-42");
    await user.click(screen.getByRole("button", { name: "Ban user" }));

    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith("/admin/users/{id}/ban", {
        params: { path: { id: "user-42" } },
      });
    });

    expect(await screen.findByText("User banned.")).toBeInTheDocument();
  });

  it("[AC-050] shows the server's error when banning a user fails", async () => {
    vi.spyOn(api, "GET").mockResolvedValue({
      data: { items: [makeQueueItem()] },
      error: undefined,
      response: new Response(),
    });
    vi.spyOn(api, "POST").mockResolvedValue({
      data: undefined,
      error: { code: "USER_NOT_FOUND", message: "This user does not exist." },
      response: new Response(null, { status: 404 }),
    });

    renderModeration();
    expect(await screen.findByText("Spam or scam")).toBeInTheDocument();

    const user = userEvent.setup();
    await user.type(screen.getByLabelText("Ban a user"), "user-missing");
    await user.click(screen.getByRole("button", { name: "Ban user" }));

    expect(await screen.findByText("This user does not exist.")).toBeInTheDocument();
  });

  it("[AC-052] denies the ban action to a non-admin user along with the rest of the queue", async () => {
    vi.spyOn(api, "GET").mockResolvedValue({
      data: undefined,
      error: { detail: "Admins only." },
      response: new Response(null, { status: 403 }),
    });

    renderModeration();

    expect(await screen.findByText("Admins only")).toBeInTheDocument();
    expect(screen.queryByLabelText("Ban a user")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Ban user" })).not.toBeInTheDocument();
  });
});
