import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import Screen from "./Explore";
import { api } from "@/api/client";

function renderExplore() {
  const utils = render(
    <MemoryRouter initialEntries={["/explore"]}>
      <Routes>
        <Route path="/explore" element={<Screen />} />
        <Route
          path="/photo-detail"
          element={<div data-testid="photo-detail-stub">Photo detail</div>}
        />
      </Routes>
    </MemoryRouter>,
  );
  return utils;
}

async function openPeopleTab() {
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: "Find people" }));
  return user;
}

function makeExplorePhoto(overrides = {}) {
  return {
    id: "ph-1",
    ownerUsername: "mara.v",
    caption: "Clear night over Jotunheimen.",
    status: "ready",
    photoUrl: "/photos/ph-1/image",
    thumbnailUrl: "/photos/ph-1/thumbnail",
    likesCount: 3,
    commentsCount: 1,
    createdAt: "16 Dec 2026, 14:22",
    canDelete: false,
    ...overrides,
  };
}

describe("Explore: recent public photos (AC-039, AC-040)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("[AC-039] shows recent public photos from all users, not limited to those I follow", async () => {
    const get = vi.spyOn(api, "GET").mockResolvedValue({
      data: {
        items: [
          makeExplorePhoto({ id: "ph-1", ownerUsername: "mara.v", caption: "Clear night." }),
          makeExplorePhoto({ id: "ph-2", ownerUsername: "lotte.v", caption: "Fog on the IJ." }),
        ],
        nextCursor: null,
      },
      error: undefined,
      response: new Response(),
    });

    renderExplore();

    await waitFor(() => expect(get).toHaveBeenCalledWith("/explore"));
    expect(await screen.findByText("Clear night.")).toBeInTheDocument();
    expect(screen.getByText("@mara.v")).toBeInTheDocument();
    expect(screen.getByText("Fog on the IJ.")).toBeInTheDocument();
    expect(screen.getByText("@lotte.v")).toBeInTheDocument();
  });

  it("[AC-040] shows only the photos the server returns, so a removed photo or a banned owner's photo never appears", async () => {
    vi.spyOn(api, "GET").mockResolvedValue({
      data: {
        items: [makeExplorePhoto({ id: "ph-3", ownerUsername: "omar.b", caption: "Mint tea." })],
        nextCursor: null,
      },
      error: undefined,
      response: new Response(),
    });

    renderExplore();

    expect(await screen.findByText("Mint tea.")).toBeInTheDocument();
    expect(screen.getAllByRole("listitem")).toHaveLength(1);
  });

  it("[AC-039] shows an empty state when no public photos exist yet", async () => {
    vi.spyOn(api, "GET").mockResolvedValue({
      data: { items: [], nextCursor: null },
      error: undefined,
      response: new Response(),
    });

    renderExplore();

    expect(await screen.findByText("No public photos yet")).toBeInTheDocument();
  });

  it("shows the server's error message when the explore feed fails to load", async () => {
    vi.spyOn(api, "GET").mockResolvedValue({
      data: undefined,
      error: { code: "server_error", message: "The explore feed is unavailable." },
      response: new Response(),
    });

    renderExplore();

    expect(await screen.findByText("The explore feed is unavailable.")).toBeInTheDocument();
  });

  it("[AC-041] tapping a photo opens it full-size on the photo detail screen", async () => {
    vi.spyOn(api, "GET").mockResolvedValue({
      data: {
        items: [makeExplorePhoto({ id: "ph-7", caption: "Harbor lights." })],
        nextCursor: null,
      },
      error: undefined,
      response: new Response(),
    });

    renderExplore();
    const user = userEvent.setup();

    const tile = await screen.findByRole("button", { name: /Open photo: Harbor lights\./ });
    await user.click(tile);

    expect(await screen.findByTestId("photo-detail-stub")).toBeInTheDocument();
  });
});

describe("Explore: user search (AC-037, AC-038)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("[AC-037] shows matching users with avatar and username, each linking to their profile", async () => {
    const get = vi.spyOn(api, "GET").mockResolvedValue({
      data: {
        items: [
          { username: "marisol.ferran", avatarUrl: "/users/marisol.ferran/avatar/image" },
          { username: "mariam.haddad", avatarUrl: null },
        ],
        emptyStateMessage: null,
      },
      error: undefined,
      response: new Response(),
    });

    renderExplore();
    const user = await openPeopleTab();
    await user.type(screen.getByLabelText("Search by username or name"), "mari");

    await waitFor(() =>
      expect(get).toHaveBeenCalledWith("/search/users", {
        params: { query: { q: "mari" } },
      }),
    );

    expect(await screen.findByText("@marisol.ferran")).toBeInTheDocument();
    expect(screen.getByText("@mariam.haddad")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Open the profile of marisol.ferran" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Open the profile of mariam.haddad" }),
    ).toBeInTheDocument();
  });

  it("[AC-038] shows the server's no-results message when no users match", async () => {
    vi.spyOn(api, "GET").mockResolvedValue({
      data: { items: [], emptyStateMessage: 'No account matches "zzzz".' },
      error: undefined,
      response: new Response(),
    });

    renderExplore();
    const user = await openPeopleTab();
    await user.type(screen.getByLabelText("Search by username or name"), "zzzz");

    expect(await screen.findByText('No account matches "zzzz".')).toBeInTheDocument();
  });

  it("shows the server's error message when the search fails", async () => {
    vi.spyOn(api, "GET").mockResolvedValue({
      data: undefined,
      error: { code: "server_error", message: "The search could not be reached." },
      response: new Response(),
    });

    renderExplore();
    const user = await openPeopleTab();
    await user.type(screen.getByLabelText("Search by username or name"), "mari");

    expect(await screen.findByText("The search could not be reached.")).toBeInTheDocument();
  });

  it("prompts for a search term before any search has run", async () => {
    renderExplore();
    await openPeopleTab();

    expect(
      screen.getByText("Enter a username or name above to find people to follow."),
    ).toBeInTheDocument();
  });
});
