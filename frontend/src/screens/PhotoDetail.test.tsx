import { render, screen, waitFor, within } from "@testing-library/react";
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

function makeComment(overrides = {}) {
  return {
    id: "cm-1",
    photoId: "ph-1",
    authorUsername: "jonasrh",
    text: "Great shot!",
    createdAt: "16 Dec 2026, 15:00",
    canDelete: false,
    ...overrides,
  };
}

function mockGetFor({ photo, comments }) {
  return vi.spyOn(api, "GET").mockImplementation(async (path) => {
    if (path === "/photos/{id}/comments") {
      return { data: { items: comments }, error: undefined, response: new Response() };
    }
    return { data: photo, error: undefined, response: new Response() };
  });
}

describe("Photo: comments (AC-034, AC-035, AC-036)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("[AC-034] submitting a comment within the length limit posts it and shows it with my username", async () => {
    mockGetFor({ photo: makePhoto(), comments: [] });
    const post = vi.spyOn(api, "POST").mockResolvedValue({
      data: makeComment({ id: "cm-new", authorUsername: "me.user", text: "Lovely light." }),
      error: undefined,
      response: new Response(),
    });

    renderPhoto();
    const user = userEvent.setup();

    const textbox = await screen.findByLabelText("Add a comment");
    await user.type(textbox, "Lovely light.");
    await user.click(screen.getByRole("button", { name: /Post comment/i }));

    await waitFor(() =>
      expect(post).toHaveBeenCalledWith("/photos/{id}/comments", {
        params: { path: { id: "ph-1" } },
        body: { text: "Lovely light." },
      }),
    );
    expect(await screen.findByText("Lovely light.")).toBeInTheDocument();
    expect(screen.getByText("me.user")).toBeInTheDocument();
  });

  it("[AC-035] submitting an empty comment shows a validation message and does not post", async () => {
    mockGetFor({ photo: makePhoto(), comments: [] });
    const post = vi.spyOn(api, "POST");

    renderPhoto();
    const user = userEvent.setup();

    await screen.findByLabelText("Add a comment");
    await user.click(screen.getByRole("button", { name: /Post comment/i }));

    expect(await screen.findByText("Write something before posting.")).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  });

  it("[AC-035] submitting a comment over the length limit shows a validation message and does not post", async () => {
    mockGetFor({ photo: makePhoto(), comments: [] });
    const post = vi.spyOn(api, "POST");

    renderPhoto();
    const user = userEvent.setup();

    const textbox = await screen.findByLabelText("Add a comment");
    const tooLong = "a".repeat(501);
    await user.type(textbox, tooLong, { delay: null });
    await user.click(screen.getByRole("button", { name: /Post comment/i }));

    expect(
      await screen.findByText("Comments stop at 500 characters. Remove 1."),
    ).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  });

  it("[AC-036] shows no delete control on a comment I cannot delete", async () => {
    mockGetFor({
      photo: makePhoto(),
      comments: [makeComment({ canDelete: false })],
    });

    renderPhoto();

    await screen.findByText("Great shot!");
    expect(screen.queryByRole("button", { name: /Delete comment/i })).not.toBeInTheDocument();
  });

  it("[AC-036] deletes a comment I am the author of, or the owner of the photo, and it is removed from the photo", async () => {
    mockGetFor({
      photo: makePhoto(),
      comments: [makeComment({ id: "cm-1", canDelete: true })],
    });
    const del = vi.spyOn(api, "DELETE").mockResolvedValue({
      data: { id: "cm-1", message: "Comment deleted." },
      error: undefined,
      response: new Response(),
    });

    renderPhoto();
    const user = userEvent.setup();

    await screen.findByText("Great shot!");
    await user.click(screen.getByRole("button", { name: "Delete comment" }));
    const dialog = screen.getByRole("alertdialog", { name: /Confirm comment deletion/i });
    await user.click(within(dialog).getByRole("button", { name: "Delete comment" }));

    await waitFor(() =>
      expect(del).toHaveBeenCalledWith("/comments/{id}", {
        params: { path: { id: "cm-1" } },
      }),
    );
    await waitFor(() => expect(screen.queryByText("Great shot!")).not.toBeInTheDocument());
  });

  it("shows the server's error message when deleting a comment is refused", async () => {
    mockGetFor({
      photo: makePhoto(),
      comments: [makeComment({ id: "cm-1", canDelete: true })],
    });
    vi.spyOn(api, "DELETE").mockResolvedValue({
      data: undefined,
      error: { code: "forbidden", message: "You can only delete your own comments." },
      response: new Response(),
    });

    renderPhoto();
    const user = userEvent.setup();

    await screen.findByText("Great shot!");
    await user.click(screen.getByRole("button", { name: "Delete comment" }));
    const dialog = screen.getByRole("alertdialog", { name: /Confirm comment deletion/i });
    await user.click(within(dialog).getByRole("button", { name: "Delete comment" }));

    expect(await screen.findByText("You can only delete your own comments.")).toBeInTheDocument();
    expect(screen.getByText("Great shot!")).toBeInTheDocument();
  });
});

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

describe("Photo: report a photo or comment (AC-045, AC-046)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("[AC-045] reporting a photo I did not create records the report and shows the server's confirmation", async () => {
    mockGetFor({ photo: makePhoto({ canDelete: false }), comments: [] });
    const post = vi.spyOn(api, "POST").mockResolvedValue({
      data: {
        id: "rep-1",
        targetType: "photo",
        photoId: "ph-1",
        alreadyReported: false,
        message: "Report recorded. Thank you.",
      },
      error: undefined,
      response: new Response(),
    });

    renderPhoto();
    const user = userEvent.setup();

    await user.click(await screen.findByTestId("report-photo-btn"));
    await user.click(screen.getByTestId("send-report-btn"));

    await waitFor(() =>
      expect(post).toHaveBeenCalledWith("/reports", {
        body: { photoId: "ph-1", reason: undefined },
      }),
    );
    expect(await screen.findByText("Report recorded. Thank you.")).toBeInTheDocument();
  });

  it("[AC-046] reporting the same photo again tells me it is already reported with no new action required", async () => {
    mockGetFor({ photo: makePhoto({ canDelete: false }), comments: [] });
    vi.spyOn(api, "POST").mockResolvedValue({
      data: {
        id: "rep-1",
        targetType: "photo",
        photoId: "ph-1",
        alreadyReported: true,
        message: "You already reported this. It is already in the moderation queue.",
      },
      error: undefined,
      response: new Response(),
    });

    renderPhoto();
    const user = userEvent.setup();

    await user.click(await screen.findByTestId("report-photo-btn"));
    await user.click(screen.getByTestId("send-report-btn"));

    expect(
      await screen.findByText("You already reported this. It is already in the moderation queue."),
    ).toBeInTheDocument();
    expect(screen.getByRole("dialog", { name: "Report photo" })).toBeInTheDocument();
  });

  it("[AC-045] reporting a comment I did not create records the report and shows the server's confirmation", async () => {
    mockGetFor({
      photo: makePhoto(),
      comments: [makeComment({ id: "cm-1", canDelete: false })],
    });
    const post = vi.spyOn(api, "POST").mockResolvedValue({
      data: {
        id: "rep-2",
        targetType: "comment",
        commentId: "cm-1",
        alreadyReported: false,
        message: "Report recorded. Thank you.",
      },
      error: undefined,
      response: new Response(),
    });

    renderPhoto();
    const user = userEvent.setup();

    await screen.findByText("Great shot!");
    await user.click(screen.getByRole("button", { name: "Report comment" }));
    await user.click(screen.getByTestId("send-report-btn"));

    await waitFor(() =>
      expect(post).toHaveBeenCalledWith("/reports", {
        body: { commentId: "cm-1", reason: undefined },
      }),
    );
    expect(await screen.findByText("Report recorded. Thank you.")).toBeInTheDocument();
    expect(screen.getByText("Reported")).toBeInTheDocument();
  });

  it("[AC-046] reporting the same comment again tells me it is already reported with no new action required", async () => {
    mockGetFor({
      photo: makePhoto(),
      comments: [makeComment({ id: "cm-1", canDelete: false })],
    });
    vi.spyOn(api, "POST").mockResolvedValue({
      data: {
        id: "rep-2",
        targetType: "comment",
        commentId: "cm-1",
        alreadyReported: true,
        message: "You already reported this. It is already in the moderation queue.",
      },
      error: undefined,
      response: new Response(),
    });

    renderPhoto();
    const user = userEvent.setup();

    await screen.findByText("Great shot!");
    await user.click(screen.getByRole("button", { name: "Report comment" }));
    await user.click(screen.getByTestId("send-report-btn"));

    expect(
      await screen.findByText("You already reported this. It is already in the moderation queue."),
    ).toBeInTheDocument();
  });

  it("shows the server's error message when a report cannot be sent", async () => {
    mockGetFor({ photo: makePhoto({ canDelete: false }), comments: [] });
    vi.spyOn(api, "POST").mockResolvedValue({
      data: undefined,
      error: { code: "forbidden", message: "You cannot report your own photo or comment." },
      response: new Response(),
    });

    renderPhoto();
    const user = userEvent.setup();

    await user.click(await screen.findByTestId("report-photo-btn"));
    await user.click(screen.getByTestId("send-report-btn"));

    expect(
      await screen.findByText("You cannot report your own photo or comment."),
    ).toBeInTheDocument();
  });

  it("[AC-045] shows no report control on a photo I own", async () => {
    mockGetFor({ photo: makePhoto({ canDelete: true }), comments: [] });

    renderPhoto();

    await screen.findByText("Clear night over Jotunheimen.");
    expect(screen.queryByTestId("report-photo-btn")).not.toBeInTheDocument();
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
