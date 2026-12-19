import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import Screen from "./Profile";
import { api } from "@/api/client";

function renderProfile() {
  return render(
    <MemoryRouter>
      <Screen />
    </MemoryRouter>,
  );
}

function jpgFile(name = "photo.jpg", size = 1024) {
  const file = new File([new Uint8Array(size)], name, { type: "image/jpeg" });
  return file;
}

describe("Profile photo upload", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("[AC-020] rejects a file that is not JPG or PNG before calling the server", async () => {
    const post = vi.spyOn(api, "POST");
    renderProfile();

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
    const post = vi.spyOn(api, "POST");
    renderProfile();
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
    const get = vi
      .spyOn(api, "GET")
      .mockResolvedValueOnce({
        data: {
          id: "ph-new-1",
          ownerUsername: "priya.r",
          caption: "Fresh roll",
          status: "processing",
          photoUrl: "https://cdn.example.com/ph-new-1.jpg",
          thumbnailUrl: null,
          likesCount: 0,
          commentsCount: 0,
          createdAt: "19 Dec 2026",
        },
        error: undefined,
        response: new Response(),
      })
      .mockResolvedValueOnce({
        data: {
          id: "ph-new-1",
          ownerUsername: "priya.r",
          caption: "Fresh roll",
          status: "ready",
          photoUrl: "https://cdn.example.com/ph-new-1.jpg",
          thumbnailUrl: "https://cdn.example.com/ph-new-1-thumb.jpg",
          likesCount: 0,
          commentsCount: 0,
          createdAt: "19 Dec 2026",
        },
        error: undefined,
        response: new Response(),
      });

    renderProfile();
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

    await waitFor(() => expect(get).toHaveBeenCalledTimes(2), { timeout: 3000 });

    await waitFor(() => expect(screen.getByText("Fresh roll")).toBeInTheDocument(), {
      timeout: 3000,
    });
  });

  it("[AC-020] shows the server's rejection message when the upload is refused", async () => {
    const post = vi.spyOn(api, "POST").mockResolvedValue({
      data: undefined,
      error: {
        code: "invalid_photo_file",
        message: "Only JPG and PNG files up to 5MB are allowed.",
      },
      response: new Response(),
    });

    renderProfile();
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

  it("[AC-015] shows a default placeholder avatar when none is set", () => {
    renderProfile();

    const avatar = screen.getByTestId("profile-avatar");
    expect(avatar.querySelector("img")).toBeNull();
  });

  it("[AC-013] uploads an avatar and saves a bio, then shows what the server returned", async () => {
    const post = vi.spyOn(api, "POST").mockResolvedValue({
      data: {
        id: "u-1",
        username: "priya.r",
        bio: "",
        avatar_url: "https://cdn.example.com/avatar.jpg",
      },
      error: undefined,
      response: new Response(),
    });
    const patch = vi.spyOn(api, "PATCH").mockResolvedValue({
      data: {
        id: "u-1",
        username: "priya.r",
        bio: "Street photographer in Bengaluru.",
        avatar_url: "https://cdn.example.com/avatar.jpg",
      },
      error: undefined,
      response: new Response(),
    });

    renderProfile();
    const user = userEvent.setup();

    await user.click(screen.getByRole("button", { name: /Edit profile/i }));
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
    const patch = vi.spyOn(api, "PATCH");
    renderProfile();
    const user = userEvent.setup();

    await user.click(screen.getByRole("button", { name: /Edit profile/i }));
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

    await user.click(screen.getByRole("button", { name: /Edit profile/i }));
    const bioField = screen.getByLabelText("Bio, 150 characters or fewer");
    await user.clear(bioField);
    await user.type(bioField, "A short, valid bio.");
    await user.click(screen.getByRole("button", { name: /Save profile/i }));

    expect(
      await screen.findByText("Your bio is too long. The limit is 150 characters."),
    ).toBeInTheDocument();
  });
});
