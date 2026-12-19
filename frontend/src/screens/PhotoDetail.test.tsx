import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import Screen from "./PhotoDetail";
import { api } from "@/api/client";

function renderPhoto(id = "ph-1") {
  return render(
    <MemoryRouter initialEntries={[`/photo-detail?id=${id}`]}>
      <Screen />
    </MemoryRouter>,
  );
}

function makePhoto(overrides = {}) {
  return {
    id: "ph-1",
    ownerUsername: "mara.v",
    caption: "Clear night over Jotunheimen.",
    status: "ready",
    photoUrl: "https://cdn.example.com/ph-1.jpg",
    thumbnailUrl: "https://cdn.example.com/ph-1-thumb.jpg",
    likesCount: 143,
    commentsCount: 2,
    createdAt: "16 Dec 2026, 14:22",
    canDelete: false,
    ...overrides,
  };
}

describe("Photo: like control (AC-031, AC-032, AC-033)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("[AC-031] tapping Like on an unliked photo records the like and shows the increased count", async () => {
    vi.spyOn(api, "GET").mockResolvedValue({
      data: makePhoto({ likesCount: 143, likedByMe: false }),
      error: undefined,
      response: new Response(),
    });
    const post = vi.spyOn(api, "POST").mockResolvedValue({
      data: { id: "ph-1", liked: true, likesCount: 144 },
      error: undefined,
      response: new Response(),
    });

    renderPhoto();
    const user = userEvent.setup();

    const likeBtn = await screen.findByRole("button", { name: /Like 143/ });
    await user.click(likeBtn);

    expect(post).toHaveBeenCalledWith("/photos/{id}/like", {
      params: { path: { id: "ph-1" } },
    });
    expect(await screen.findByRole("button", { name: /Liked 144/ })).toBeInTheDocument();
  });

  it("[AC-032] tapping Like again on an already-liked photo removes the like and decreases the count by one", async () => {
    vi.spyOn(api, "GET").mockResolvedValue({
      data: makePhoto({ likesCount: 144, likedByMe: true }),
      error: undefined,
      response: new Response(),
    });
    const post = vi.spyOn(api, "POST").mockResolvedValue({
      data: { id: "ph-1", liked: false, likesCount: 143 },
      error: undefined,
      response: new Response(),
    });

    renderPhoto();
    const user = userEvent.setup();

    const likeBtn = await screen.findByRole("button", { name: /Liked 144/ });
    await user.click(likeBtn);

    expect(post).toHaveBeenCalledWith("/photos/{id}/like", {
      params: { path: { id: "ph-1" } },
    });
    expect(await screen.findByRole("button", { name: /Like 143/ })).toBeInTheDocument();
  });

  it("[AC-033] tapping Like multiple times only counts one like from me, reflecting the server's response each time", async () => {
    vi.spyOn(api, "GET").mockResolvedValue({
      data: makePhoto({ likesCount: 143, likedByMe: false }),
      error: undefined,
      response: new Response(),
    });
    const post = vi
      .spyOn(api, "POST")
      .mockResolvedValueOnce({
        data: { id: "ph-1", liked: true, likesCount: 144 },
        error: undefined,
        response: new Response(),
      })
      .mockResolvedValueOnce({
        data: { id: "ph-1", liked: false, likesCount: 143 },
        error: undefined,
        response: new Response(),
      });

    renderPhoto();
    const user = userEvent.setup();

    await user.click(await screen.findByRole("button", { name: /Like 143/ }));
    await screen.findByRole("button", { name: /Liked 144/ });
    await user.click(screen.getByRole("button", { name: /Liked 144/ }));
    await screen.findByRole("button", { name: /Like 143/ });

    expect(post).toHaveBeenCalledTimes(2);
  });

  it("shows the server's error message when the like fails to save", async () => {
    vi.spyOn(api, "GET").mockResolvedValue({
      data: makePhoto({ likesCount: 143, likedByMe: false }),
      error: undefined,
      response: new Response(),
    });
    vi.spyOn(api, "POST").mockResolvedValue({
      data: undefined,
      error: { code: "not_found", message: "This photo does not exist." },
      response: new Response(),
    });

    renderPhoto();
    const user = userEvent.setup();

    await user.click(await screen.findByRole("button", { name: /Like 143/ }));

    expect(await screen.findByText("This photo does not exist.")).toBeInTheDocument();
  });
});

describe("Photo: delete control (AC-023, AC-024)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("[AC-024] shows no delete control when viewing another user's photo", async () => {
    vi.spyOn(api, "GET").mockResolvedValue({
      data: makePhoto({ canDelete: false }),
      error: undefined,
      response: new Response(),
    });

    renderPhoto();

    await screen.findByText("Clear night over Jotunheimen.");
    expect(screen.queryByTestId("delete-photo-btn")).not.toBeInTheDocument();
  });

  it("[AC-023] shows the delete control when viewing my own photo", async () => {
    vi.spyOn(api, "GET").mockResolvedValue({
      data: makePhoto({ canDelete: true }),
      error: undefined,
      response: new Response(),
    });

    renderPhoto();

    expect(await screen.findByTestId("delete-photo-btn")).toBeInTheDocument();
  });

  it("[AC-023] confirms, calls delete, and shows the deleted confirmation from the server's response", async () => {
    vi.spyOn(api, "GET").mockResolvedValue({
      data: makePhoto({ canDelete: true }),
      error: undefined,
      response: new Response(),
    });
    const del = vi.spyOn(api, "DELETE").mockResolvedValue({
      data: { id: "ph-1", message: "Photo deleted." },
      error: undefined,
      response: new Response(),
    });

    renderPhoto();
    const user = userEvent.setup();

    await user.click(await screen.findByTestId("delete-photo-btn"));
    expect(
      screen.getByText(
        "The photo, its thumbnail, likes and comments are removed from your grid, the feed and explore. This cannot be undone.",
      ),
    ).toBeInTheDocument();

    await user.click(screen.getByTestId("confirm-delete-btn"));

    expect(del).toHaveBeenCalledWith("/photos/{id}", {
      params: { path: { id: "ph-1" } },
    });

    expect(await screen.findByText("Photo deleted")).toBeInTheDocument();
    expect(
      screen.getByText(
        "This photo, its thumbnail, likes and comments are off your grid, the home feed and explore.",
      ),
    ).toBeInTheDocument();
  });

  it("[AC-023] keeps the photo and shows the server's error message when deletion is refused", async () => {
    vi.spyOn(api, "GET").mockResolvedValue({
      data: makePhoto({ canDelete: true }),
      error: undefined,
      response: new Response(),
    });
    vi.spyOn(api, "DELETE").mockResolvedValue({
      data: undefined,
      error: { code: "forbidden", message: "You can only delete your own photos." },
      response: new Response(),
    });

    renderPhoto();
    const user = userEvent.setup();

    await user.click(await screen.findByTestId("delete-photo-btn"));
    await user.click(screen.getByTestId("confirm-delete-btn"));

    expect(await screen.findByText("You can only delete your own photos.")).toBeInTheDocument();
    expect(screen.getByText("Clear night over Jotunheimen.")).toBeInTheDocument();
  });

  it("[AC-023] shows the server's error message when the photo fails to load", async () => {
    vi.spyOn(api, "GET").mockResolvedValue({
      data: undefined,
      error: { code: "not_found", message: "This photo does not exist." },
      response: new Response(),
    });

    renderPhoto();

    expect(await screen.findByText("This photo does not exist.")).toBeInTheDocument();
  });

  it("[AC-023] closes the confirmation without deleting when Keep photo is chosen", async () => {
    vi.spyOn(api, "GET").mockResolvedValue({
      data: makePhoto({ canDelete: true }),
      error: undefined,
      response: new Response(),
    });
    const del = vi.spyOn(api, "DELETE");

    renderPhoto();
    const user = userEvent.setup();

    await user.click(await screen.findByTestId("delete-photo-btn"));
    await user.click(screen.getByRole("button", { name: /Keep photo/i }));

    await waitFor(() =>
      expect(
        screen.queryByRole("alertdialog", { name: /Confirm photo deletion/i }),
      ).not.toBeInTheDocument(),
    );
    expect(del).not.toHaveBeenCalled();
  });
});
