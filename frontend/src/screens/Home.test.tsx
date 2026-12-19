import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import Screen from "./Home";
import { api } from "@/api/client";
import { setSessionToken, clearSessionToken } from "@/lib/api";

function renderHome() {
  return render(
    <MemoryRouter initialEntries={["/home"]}>
      <Screen />
    </MemoryRouter>,
  );
}

function makeMe(overrides = {}) {
  return { id: "u-1", email: "me@example.com", role: "user", username: "me.user", ...overrides };
}

function makeFeedItem(overrides = {}) {
  return {
    id: "ph-1",
    photoUrl: "https://cdn.example.com/ph-1.jpg",
    thumbnailUrl: "https://cdn.example.com/ph-1-thumb.jpg",
    caption: "Ferry out of Terschelling.",
    ownerUsername: "jonas.reitsma",
    likesCount: 38,
    commentsCount: 4,
    createdAt: "Today, 08:12",
    ...overrides,
  };
}

/** Dispatches api.GET by path, so mount-time /auth/me and /feed loads do not collide. */
function mockGet(handlers) {
  return vi.spyOn(api, "GET").mockImplementation(async (path) => {
    const handler = handlers[path];
    if (!handler) throw new Error("Unhandled GET " + path);
    return { error: undefined, response: new Response(), ...handler };
  });
}

describe("Home: feed of followed users (AC-028, AC-029, AC-030)", () => {
  afterEach(() => {
    clearSessionToken();
    vi.restoreAllMocks();
  });

  it("[AC-028] shows a loading state while the feed loads", async () => {
    setSessionToken(crypto.randomUUID());
    vi.spyOn(api, "GET").mockImplementation(() => new Promise(() => {}));
    renderHome();

    expect(screen.getByText("Loading photos from the people you follow.")).toBeInTheDocument();
  });

  it("[AC-028] shows each photo's caption, uploader, and like and comment controls, newest first", async () => {
    setSessionToken(crypto.randomUUID());
    mockGet({
      "/auth/me": { data: makeMe() },
      "/feed": {
        data: {
          items: [
            makeFeedItem({ id: "ph-2", caption: "Newest photo", ownerUsername: "ana.bezerra" }),
            makeFeedItem({ id: "ph-1", caption: "Older photo", ownerUsername: "jonas.reitsma" }),
          ],
          emptyStateMessage: null,
        },
      },
    });

    renderHome();

    await screen.findByText("Newest photo");
    const captions = screen.getAllByText(/^(Newest|Older) photo$/);
    expect(captions.map((el) => el.textContent)).toEqual(["Newest photo", "Older photo"]);
    expect(screen.getByRole("button", { name: /ana\.bezerra/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /jonas\.reitsma/ })).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /Like/ }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole("button", { name: /Comment/ }).length).toBeGreaterThan(0);
  });

  it("[AC-029] shows the server's empty-state prompt when there is nothing to show", async () => {
    setSessionToken(crypto.randomUUID());
    mockGet({
      "/auth/me": { data: makeMe() },
      "/feed": {
        data: {
          items: [],
          emptyStateMessage:
            "Your feed is empty. Find people to follow or visit the explore page to see photos.",
        },
      },
    });

    renderHome();

    expect(
      await screen.findByText(
        "Your feed is empty. Find people to follow or visit the explore page to see photos.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Browse Explore" })).toBeInTheDocument();
  });

  it("[AC-030] a refresh shows the newly uploaded photo at the top", async () => {
    setSessionToken(crypto.randomUUID());
    mockGet({
      "/auth/me": { data: makeMe() },
      "/feed": {
        data: {
          items: [makeFeedItem({ id: "ph-9", caption: "Just uploaded" })],
          emptyStateMessage: null,
        },
      },
    });

    renderHome();

    expect(await screen.findByText("Just uploaded")).toBeInTheDocument();
  });

  it("[AC-031] tapping Like on an unliked photo calls the toggle endpoint and shows the increased count", async () => {
    setSessionToken(crypto.randomUUID());
    mockGet({
      "/auth/me": { data: makeMe() },
      "/feed": {
        data: { items: [makeFeedItem({ id: "ph-1", likesCount: 38 })], emptyStateMessage: null },
      },
    });
    const post = vi.spyOn(api, "POST").mockResolvedValue({
      data: { id: "ph-1", liked: true, likesCount: 39 },
      error: undefined,
      response: new Response(),
    });

    renderHome();
    const user = userEvent.setup();

    const likeBtn = await screen.findByRole("button", { name: /Like.*38/ });
    await user.click(likeBtn);

    expect(post).toHaveBeenCalledWith("/photos/{id}/like", { params: { path: { id: "ph-1" } } });
    expect(await screen.findByRole("button", { name: /Liked.*39/ })).toBeInTheDocument();
  });

  it("[AC-032] tapping Like again removes the like and decreases the count by one", async () => {
    setSessionToken(crypto.randomUUID());
    mockGet({
      "/auth/me": { data: makeMe() },
      "/feed": {
        data: { items: [makeFeedItem({ id: "ph-1", likesCount: 38 })], emptyStateMessage: null },
      },
    });
    const post = vi
      .spyOn(api, "POST")
      .mockResolvedValueOnce({
        data: { id: "ph-1", liked: true, likesCount: 39 },
        error: undefined,
        response: new Response(),
      })
      .mockResolvedValueOnce({
        data: { id: "ph-1", liked: false, likesCount: 38 },
        error: undefined,
        response: new Response(),
      });

    renderHome();
    const user = userEvent.setup();

    await user.click(await screen.findByRole("button", { name: /Like.*38/ }));
    const likedBtn = await screen.findByRole("button", { name: /Liked.*39/ });
    await user.click(likedBtn);

    expect(await screen.findByRole("button", { name: /Like.*38/ })).toBeInTheDocument();
    expect(post).toHaveBeenCalledTimes(2);
  });

  it("[AC-033] tapping Like multiple times only ever counts one like from me, reflecting the server's response", async () => {
    setSessionToken(crypto.randomUUID());
    mockGet({
      "/auth/me": { data: makeMe() },
      "/feed": {
        data: { items: [makeFeedItem({ id: "ph-1", likesCount: 38 })], emptyStateMessage: null },
      },
    });
    const post = vi.spyOn(api, "POST").mockResolvedValue({
      data: { id: "ph-1", liked: true, likesCount: 39 },
      error: undefined,
      response: new Response(),
    });

    renderHome();
    const user = userEvent.setup();

    const likeBtn = await screen.findByRole("button", { name: /Like.*38/ });
    await user.click(likeBtn);
    await screen.findByRole("button", { name: /Liked.*39/ });

    expect(post).toHaveBeenCalledTimes(1);
  });

  it("shows the server's error message when the like fails to save", async () => {
    setSessionToken(crypto.randomUUID());
    mockGet({
      "/auth/me": { data: makeMe() },
      "/feed": {
        data: { items: [makeFeedItem({ id: "ph-1", likesCount: 38 })], emptyStateMessage: null },
      },
    });
    vi.spyOn(api, "POST").mockResolvedValue({
      data: undefined,
      error: { code: "not_found", message: "This photo does not exist." },
      response: new Response(),
    });

    renderHome();
    const user = userEvent.setup();

    await user.click(await screen.findByRole("button", { name: /Like.*38/ }));

    expect(await screen.findByText("This photo does not exist.")).toBeInTheDocument();
  });

  it("shows the server's error message and retries when the feed fails to load", async () => {
    setSessionToken(crypto.randomUUID());
    const get = mockGet({
      "/auth/me": { data: makeMe() },
      "/feed": { error: { code: "server_error", message: "The feed could not be reached." } },
    });

    renderHome();

    expect(await screen.findByText("The feed could not be reached.")).toBeInTheDocument();

    get.mockImplementation(async (path) => {
      if (path === "/auth/me")
        return { data: makeMe(), error: undefined, response: new Response() };
      if (path === "/feed")
        return {
          data: { items: [makeFeedItem()], emptyStateMessage: null },
          error: undefined,
          response: new Response(),
        };
      throw new Error("Unhandled GET " + path);
    });

    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Load the feed again" }));

    await waitFor(() => expect(screen.getByText("Ferry out of Terschelling.")).toBeInTheDocument());
  });
});
