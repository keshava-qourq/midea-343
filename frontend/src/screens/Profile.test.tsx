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
