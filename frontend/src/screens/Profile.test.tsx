import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import Screen from "./Profile";
import { api } from "@/api/client";

function renderProfile(initialEntries = ["/profile"]) {
  return render(
    <MemoryRouter initialEntries={initialEntries}>
      <Screen />
    </MemoryRouter>,
  );
}

function jpgFile(name = "photo.jpg", size = 1024) {
  return new File([new Uint8Array(size)], name, { type: "image/jpeg" });
}

function makeMe(overrides = {}) {
  return {
    id: "u-1",
    email: "priya@example.com",
    role: "user",
    username: "priya.r",
    bio: "",
    avatarUrl: null,
    ...overrides,
  };
}

function makeProfile(overrides = {}) {
  return {
    id: "u-1",
    username: "priya.r",
    bio: "",
    avatarUrl: null,
    followersCount: 0,
    followingCount: 0,
    canEditProfile: true,
    canDeletePhotos: true,
    ...overrides,
  };
}

function makePhotos(items = []) {
  return { items, nextCursor: null };
}

function photo(overrides = {}) {
  return {
    id: "ph-1",
    ownerUsername: "priya.r",
    caption: "A photo",
    status: "ready",
    photoUrl: "https://cdn.example.com/ph-1.jpg",
    thumbnailUrl: "https://cdn.example.com/ph-1-thumb.jpg",
    likesCount: 0,
    commentsCount: 0,
    createdAt: "18 Dec 2026",
    ...overrides,
  };
}

/** Dispatches api.GET by path, so mount-time profile/photos loads never collide with a
 * test's own polling expectations. A handler is either a fixed `{ data }` / `{ error }`
 * envelope or a function of the call number for that path (1-based), for sequences. */
function mockGet(handlers) {
  const calls = {};
  return vi.spyOn(api, "GET").mockImplementation(async (path) => {
    calls[path] = (calls[path] ?? 0) + 1;
    const handler = handlers[path];
    if (!handler) throw new Error("Unhandled GET " + path);
    const envelope = typeof handler === "function" ? handler(calls[path]) : handler;
    return { error: undefined, response: new Response(), ...envelope };
  });
}

function defaultHandlers(overrides = {}) {
  return {
    "/auth/me": { data: makeMe() },
    "/users/{username}": { data: makeProfile() },
    "/users/{username}/photos": { data: makePhotos([]) },
    ...overrides,
  };
}

describe("Profile: public profile and photo grid (AC-016, AC-017, AC-018)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("[AC-016] shows a loading state while the profile loads", async () => {
    vi.spyOn(api, "GET").mockImplementation(() => new Promise(() => {}));
    renderProfile();

    expect(screen.getByText("Loading profile...")).toBeInTheDocument();
  });

  it("[AC-016] shows the avatar, bio, follower/following counts and the photo grid newest first", async () => {
    mockGet(
      defaultHandlers({
        "/users/{username}": {
          data: makeProfile({
            username: "hanne.sorensen",
            bio: "Bergen. Weather, boats and the fish market.",
            avatarUrl: "https://cdn.example.com/hanne.jpg",
            followersCount: 742,
            followingCount: 611,
            canEditProfile: false,
            canDeletePhotos: false,
          }),
        },
        "/users/{username}/photos": {
          data: makePhotos([
            photo({ id: "ph-2", caption: "Newest shot", createdAt: "18 Dec 2026" }),
            photo({ id: "ph-1", caption: "Older shot", createdAt: "11 Dec 2026" }),
          ]),
        },
      }),
    );
    renderProfile(["/profile?username=hanne.sorensen"]);

    expect(
      await screen.findByText("Bergen. Weather, boats and the fish market."),
    ).toBeInTheDocument();
    expect(screen.getByText("742")).toBeInTheDocument();
    expect(screen.getByText("611")).toBeInTheDocument();

    const newest = await screen.findByText("Newest shot");
    const older = screen.getByText("Older shot");
    expect(newest.compareDocumentPosition(older) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    const avatar = screen.getByTestId("profile-avatar");
    await waitFor(() => expect(avatar.querySelector("img")).not.toBeNull());
    expect(avatar.querySelector("img")?.getAttribute("src")).toBe(
      "https://cdn.example.com/hanne.jpg",
    );
  });

  it("[AC-016] shows the server's error message when the profile fails to load", async () => {
    mockGet(
      defaultHandlers({
        "/users/{username}": {
          data: undefined,
          error: { code: "user_not_found", message: "This user does not exist." },
        },
      }),
    );
    renderProfile(["/profile?username=nobody"]);

    expect(await screen.findByText("This user does not exist.")).toBeInTheDocument();
  });

  it("[AC-017] shows an empty-state message in place of the grid when there are no photos", async () => {
    mockGet(
      defaultHandlers({
        "/users/{username}": {
          data: makeProfile({
            username: "marcus.b",
            bio: "Just joined.",
            canEditProfile: false,
            canDeletePhotos: false,
          }),
        },
        "/users/{username}/photos": { data: makePhotos([]) },
      }),
    );
    renderProfile(["/profile?username=marcus.b"]);

    expect(await screen.findByText("Just joined.")).toBeInTheDocument();
    expect(await screen.findByText("@marcus.b has not posted a photo yet.")).toBeInTheDocument();
  });

  it("[AC-017] shows the server's error message when the photo grid fails to load", async () => {
    mockGet(
      defaultHandlers({
        "/users/{username}/photos": {
          data: undefined,
          error: { code: "user_not_found", message: "This user does not exist." },
        },
      }),
    );
    renderProfile();

    expect(await screen.findByText("The photo grid did not load")).toBeInTheDocument();
  });

  it("[AC-018] shows controls to edit my profile and delete my own photos on my own profile", async () => {
    mockGet(
      defaultHandlers({
        "/users/{username}/photos": { data: makePhotos([photo({ caption: "Mine" })]) },
      }),
    );
    renderProfile();

    expect(await screen.findByRole("button", { name: /Edit profile/i })).toBeInTheDocument();
    expect(await screen.findByRole("button", { name: /Delete Mine/i })).toBeInTheDocument();
  });

  it("[AC-018] does not show edit or delete controls on someone else's profile", async () => {
    mockGet(
      defaultHandlers({
        "/users/{username}": {
          data: makeProfile({
            username: "tomas.ferreira",
            canEditProfile: false,
            canDeletePhotos: false,
          }),
        },
        "/users/{username}/photos": { data: makePhotos([photo({ caption: "Theirs" })]) },
      }),
    );
    renderProfile(["/profile?username=tomas.ferreira"]);

    await screen.findByText("Theirs");
    expect(screen.queryByRole("button", { name: /Edit profile/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Delete Theirs/i })).not.toBeInTheDocument();
  });
});

describe("Profile: follow and unfollow (AC-025, AC-026, AC-027)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("[AC-025] follows a user I do not follow and the button changes to Following", async () => {
    mockGet(
      defaultHandlers({
        "/users/{username}": {
          data: makeProfile({
            username: "tomas.ferreira",
            canEditProfile: false,
            canDeletePhotos: false,
            isFollowing: false,
            followersCount: 4,
          }),
        },
      }),
    );
    const post = vi.spyOn(api, "POST").mockResolvedValue({
      data: { username: "tomas.ferreira", isFollowing: true, followersCount: 5 },
      error: undefined,
      response: new Response(),
    });

    renderProfile(["/profile?username=tomas.ferreira"]);
    const user = userEvent.setup();

    const followBtn = await screen.findByRole("button", { name: "Follow" });
    await user.click(followBtn);

    expect(post).toHaveBeenCalledWith("/users/{username}/follow", {
      params: { path: { username: "tomas.ferreira" } },
    });
    expect(await screen.findByRole("button", { name: "Following" })).toBeInTheDocument();
    expect(await screen.findByText("5")).toBeInTheDocument();
  });

  it("[AC-026] unfollows a user I already follow and the button changes back to Follow", async () => {
    mockGet(
      defaultHandlers({
        "/users/{username}": {
          data: makeProfile({
            username: "tomas.ferreira",
            canEditProfile: false,
            canDeletePhotos: false,
            isFollowing: true,
            followersCount: 5,
          }),
        },
      }),
    );
    const del = vi.spyOn(api, "DELETE").mockResolvedValue({
      data: { username: "tomas.ferreira", isFollowing: false, followersCount: 4 },
      error: undefined,
      response: new Response(),
    });

    renderProfile(["/profile?username=tomas.ferreira"]);
    const user = userEvent.setup();

    const unfollowBtn = await screen.findByRole("button", { name: "Following" });
    await user.click(unfollowBtn);

    expect(del).toHaveBeenCalledWith("/users/{username}/follow", {
      params: { path: { username: "tomas.ferreira" } },
    });
    expect(await screen.findByRole("button", { name: "Follow" })).toBeInTheDocument();
    expect(await screen.findByText("4")).toBeInTheDocument();
  });

  it("[AC-026] shows the server's error message when unfollow is refused", async () => {
    mockGet(
      defaultHandlers({
        "/users/{username}": {
          data: makeProfile({
            username: "tomas.ferreira",
            canEditProfile: false,
            canDeletePhotos: false,
            isFollowing: true,
          }),
        },
      }),
    );
    vi.spyOn(api, "DELETE").mockResolvedValue({
      data: undefined,
      error: { code: "not_following", message: "You are not following this user." },
      response: new Response(),
    });

    renderProfile(["/profile?username=tomas.ferreira"]);
    const user = userEvent.setup();

    const unfollowBtn = await screen.findByRole("button", { name: "Following" });
    await user.click(unfollowBtn);

    expect(await screen.findByText("You are not following this user.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Following" })).toBeInTheDocument();
  });

  it("[AC-027] shows no follow/unfollow control on my own profile", async () => {
    mockGet(defaultHandlers());
    renderProfile();

    await screen.findByRole("button", { name: /Edit profile/i });
    expect(screen.queryByRole("button", { name: "Follow" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Following" })).not.toBeInTheDocument();
  });
});

describe("Profile: delete own photo (AC-023, AC-024)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("[AC-023] confirms, calls the delete endpoint, and removes the photo from the grid using the server's response", async () => {
    mockGet(
      defaultHandlers({
        "/users/{username}/photos": { data: makePhotos([photo({ id: "ph-1", caption: "Mine" })]) },
      }),
    );
    const del = vi.spyOn(api, "DELETE").mockResolvedValue({
      data: { id: "ph-1", message: "Photo deleted." },
      error: undefined,
      response: new Response(),
    });

    renderProfile();
    const user = userEvent.setup();

    await user.click(await screen.findByRole("button", { name: /Delete Mine/i }));
    expect(screen.getByText('"Mine" leaves your grid. This cannot be undone.')).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Delete photo/i }));

    expect(del).toHaveBeenCalledWith("/photos/{id}", { params: { path: { id: "ph-1" } } });
    expect(await screen.findByText("Photo deleted.")).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText("Mine")).not.toBeInTheDocument());
  });

  it("[AC-023] keeps the photo and shows the server's error message when deletion is refused", async () => {
    mockGet(
      defaultHandlers({
        "/users/{username}/photos": { data: makePhotos([photo({ id: "ph-1", caption: "Mine" })]) },
      }),
    );
    vi.spyOn(api, "DELETE").mockResolvedValue({
      data: undefined,
      error: { code: "forbidden", message: "You can only delete your own photos." },
      response: new Response(),
    });

    renderProfile();
    const user = userEvent.setup();

    await user.click(await screen.findByRole("button", { name: /Delete Mine/i }));
    await user.click(screen.getByRole("button", { name: /Delete photo/i }));

    expect(await screen.findByText("You can only delete your own photos.")).toBeInTheDocument();
    expect(screen.getByText("Mine")).toBeInTheDocument();
  });

  it("[AC-024] shows no delete control on another user's photo grid", async () => {
    mockGet(
      defaultHandlers({
        "/users/{username}": {
          data: makeProfile({
            username: "tomas.ferreira",
            canEditProfile: false,
            canDeletePhotos: false,
          }),
        },
        "/users/{username}/photos": {
          data: makePhotos([photo({ id: "ph-2", caption: "Theirs" })]),
        },
      }),
    );
    renderProfile(["/profile?username=tomas.ferreira"]);

    await screen.findByText("Theirs");
    expect(screen.queryByRole("button", { name: /Delete Theirs/i })).not.toBeInTheDocument();
  });
});

describe("Profile photo upload", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("[AC-020] rejects a file that is not JPG or PNG before calling the server", async () => {
    mockGet(defaultHandlers());
    const post = vi.spyOn(api, "POST");
    renderProfile();
    await screen.findByRole("button", { name: /Edit profile/i });

    const input = screen.getByLabelText("Photo file");
    const badFile = new File(["not an image"], "notes.txt", { type: "text/plain" });
    Object.defineProperty(input, "files", { value: [badFile] });
    fireEvent.change(input);

    expect(
      await screen.findByText("Only JPG and PNG files up to 5MB are allowed."),
    ).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  });

  it("[AC-020] rejects a file larger than 5MB before calling the server", async () => {
    mockGet(defaultHandlers());
    const post = vi.spyOn(api, "POST");
    renderProfile();
    await screen.findByRole("button", { name: /Edit profile/i });
    const user = userEvent.setup();

    const input = screen.getByLabelText("Photo file");
    const bigFile = jpgFile("big.jpg", 6 * 1024 * 1024);
    await user.upload(input, bigFile);

    expect(
      await screen.findByText("Only JPG and PNG files up to 5MB are allowed."),
    ).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  });

  it("[AC-022] shows a processing indicator after upload, then the photo appears once ready", async () => {
    mockGet({
      ...defaultHandlers(),
      "/photos/{id}": (call) =>
        call === 1
          ? {
              data: photo({
                id: "ph-new-1",
                status: "processing",
                caption: "Fresh roll",
                thumbnailUrl: null,
                createdAt: "19 Dec 2026",
              }),
            }
          : {
              data: photo({
                id: "ph-new-1",
                status: "ready",
                caption: "Fresh roll",
                createdAt: "19 Dec 2026",
              }),
            },
    });
    const post = vi.spyOn(api, "POST").mockResolvedValue({
      data: {
        id: "ph-new-1",
        status: "processing",
        caption: "Fresh roll",
        created_at: "19 Dec 2026",
      },
      error: undefined,
      response: new Response(),
    });

    renderProfile();
    await screen.findByRole("button", { name: /Edit profile/i });
    const user = userEvent.setup();

    const input = screen.getByLabelText("Photo file");
    await user.upload(input, jpgFile());
    const captionField = screen.getByLabelText("Caption");
    await user.type(captionField, "Fresh roll");

    await user.click(screen.getByRole("button", { name: /Share photo/i }));

    expect(post).toHaveBeenCalledWith(
      "/photos",
      expect.objectContaining({ body: expect.objectContaining({ caption: "Fresh roll" }) }),
    );

    expect(
      await screen.findByText(
        "Processing: stripping location data and making the thumbnail. The photo will appear once this succeeds.",
      ),
    ).toBeInTheDocument();

    await waitFor(() => expect(screen.getByText("Fresh roll")).toBeInTheDocument(), {
      timeout: 3000,
    });
  });

  it("[AC-020] shows the server's rejection message when the upload is refused", async () => {
    mockGet(defaultHandlers());
    const post = vi.spyOn(api, "POST").mockResolvedValue({
      data: undefined,
      error: {
        code: "invalid_photo_file",
        message: "Only JPG and PNG files up to 5MB are allowed.",
      },
      response: new Response(),
    });

    renderProfile();
    await screen.findByRole("button", { name: /Edit profile/i });
    const user = userEvent.setup();

    const input = screen.getByLabelText("Photo file");
    await user.upload(input, jpgFile());
    await user.click(screen.getByRole("button", { name: /Share photo/i }));

    expect(
      await screen.findByText("Only JPG and PNG files up to 5MB are allowed."),
    ).toBeInTheDocument();
    expect(post).toHaveBeenCalled();
  });
});

describe("Profile edit: avatar and bio", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("[AC-015] shows a default placeholder avatar when none is set", async () => {
    mockGet(defaultHandlers());
    renderProfile();

    await screen.findByRole("button", { name: /Edit profile/i });
    const avatar = screen.getByTestId("profile-avatar");
    expect(avatar.querySelector("img")).toBeNull();
  });

  it("[AC-013] uploads an avatar and saves a bio, then shows what the server returned", async () => {
    mockGet(defaultHandlers());
    const post = vi.spyOn(api, "POST").mockResolvedValue({
      data: {
        id: "u-1",
        username: "priya.r",
        bio: "",
        avatarUrl: "https://cdn.example.com/avatar.jpg",
      },
      error: undefined,
      response: new Response(),
    });
    const patch = vi.spyOn(api, "PATCH").mockResolvedValue({
      data: {
        id: "u-1",
        username: "priya.r",
        bio: "Street photographer in Bengaluru.",
        avatarUrl: "https://cdn.example.com/avatar.jpg",
      },
      error: undefined,
      response: new Response(),
    });

    renderProfile();
    const user = userEvent.setup();

    await user.click(await screen.findByRole("button", { name: /Edit profile/i }));
    await user.upload(screen.getByLabelText("Avatar image"), jpgFile("avatar.jpg"));

    const bioField = screen.getByLabelText("Bio, 150 characters or fewer");
    await user.clear(bioField);
    await user.type(bioField, "Street photographer in Bengaluru.");

    await user.click(screen.getByRole("button", { name: /Save profile/i }));

    expect(post).toHaveBeenCalledWith(
      "/me/avatar",
      expect.objectContaining({ body: expect.objectContaining({ file: expect.any(File) }) }),
    );
    expect(patch).toHaveBeenCalledWith("/me/profile", {
      body: { bio: "Street photographer in Bengaluru." },
    });

    expect(await screen.findByText("Street photographer in Bengaluru.")).toBeInTheDocument();

    const avatar = screen.getByTestId("profile-avatar");
    await waitFor(() => expect(avatar.querySelector("img")).not.toBeNull());
    expect(avatar.querySelector("img")?.getAttribute("src")).toBe(
      "https://cdn.example.com/avatar.jpg",
    );
  });

  it("[AC-014] rejects a bio longer than 150 characters without calling the server", async () => {
    mockGet(defaultHandlers());
    const patch = vi.spyOn(api, "PATCH");
    renderProfile();
    const user = userEvent.setup();

    await user.click(await screen.findByRole("button", { name: /Edit profile/i }));
    const bioField = screen.getByLabelText("Bio, 150 characters or fewer");
    await user.clear(bioField);
    await user.type(bioField, "a".repeat(151));
    await user.click(screen.getByRole("button", { name: /Save profile/i }));

    expect(
      await screen.findByText("Your bio is 151 characters. The limit is 150, so remove 1."),
    ).toBeInTheDocument();
    expect(patch).not.toHaveBeenCalled();
  });

  it("[AC-014] shows the server's rejection message when the bio save is refused", async () => {
    mockGet(defaultHandlers());
    vi.spyOn(api, "PATCH").mockResolvedValue({
      data: undefined,
      error: {
        code: "bio_too_long",
        message: "Your bio is too long. The limit is 150 characters.",
      },
      response: new Response(),
    });

    renderProfile();
    const user = userEvent.setup();

    await user.click(await screen.findByRole("button", { name: /Edit profile/i }));
    const bioField = screen.getByLabelText("Bio, 150 characters or fewer");
    await user.clear(bioField);
    await user.type(bioField, "A short, valid bio.");
    await user.click(screen.getByRole("button", { name: /Save profile/i }));

    expect(
      await screen.findByText("Your bio is too long. The limit is 150 characters."),
    ).toBeInTheDocument();
  });
});
