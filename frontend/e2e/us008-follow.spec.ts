import { expect, test, type APIRequestContext, type Page } from "@playwright/test";

// US-008: follow another user instantly, no approval needed (AC-025), from their profile
// page's own Follow control; unfollow them from the same place and their photos leave
// the home feed (AC-026); a user's own profile shows no Follow/Unfollow control at all
// (AC-027).
//
// The Profile screen has no documented test IDs or fixed messages, so these tests find
// its controls the way a user reads them: by role and visible/accessible name (mirroring
// frontend/e2e/us005-profile.spec.ts, which proves the same screen's read view). Another
// user's profile is reached at `/profile?username=<name>` (confirmed walking
// frontend/e2e/us005-profile.spec.ts's own `viewProfile` helper); the follow control is a
// single toggle button, named "Follow" when the viewer does not yet follow the profile's
// owner and "Following" once they do (the test cases' own wording for the button's two
// states), so "Follow" is matched with `exact: true` throughout -- otherwise it would
// also match the substring inside "Following".
//
// The username field accepts 3 to 20 lowercase letters, numbers, dots or underscores (the
// sign-up form's own hint), so a unique-per-run suffix must stay short: Date.now() in
// base 36 is about 8 characters and only ever lowercase letters and digits.
function uniqueSuffix(): string {
  return Date.now().toString(36);
}

async function signUpAndReachHome(
  page: Page,
  options: { username: string; email: string; pw: string },
): Promise<void> {
  await page.goto("/auth");
  // The tab toggle and the form's own submit button share the name "Create account", so
  // the toggle (outside the <form>) is the first match.
  await page.getByRole("button", { name: "Create account" }).first().click();
  const form = page.locator("form");
  await form.getByRole("textbox", { name: "Username" }).fill(options.username);
  await form.getByRole("textbox", { name: "Email" }).fill(options.email);
  await form.getByRole("textbox", { name: "Password" }).fill(options.pw);
  await form.getByRole("button", { name: "Create account" }).click();

  await expect(page.getByRole("heading", { name: "You're on Midea" })).toBeVisible();
  await page.getByRole("button", { name: "Go to my feed" }).click();
  await expect(page).toHaveURL(/\/home/);
}

async function viewProfile(page: Page, username: string): Promise<void> {
  await page.goto(`/profile?username=${encodeURIComponent(username)}`);
  await expect(page.getByRole("img", { name: username })).toBeVisible();
}

async function goToHomeFeed(page: Page): Promise<void> {
  await page.getByRole("link", { name: "Home" }).click();
  await expect(page).toHaveURL(/\/home/);
}

// The frontend's own API base (mirroring frontend/e2e/us005-profile.spec.ts and
// frontend/e2e/us007-delete-photo.spec.ts): the backend the preview build talks to, not
// the Vite preview server's own origin (Playwright's `baseURL`) which the `request`
// fixture otherwise defaults to and which has no route for these paths.
function apiBaseUrl(): string {
  return (process.env.VITE_API_BASE_URL ?? "http://localhost:8000").replace(/\/+$/, "");
}

async function apiSignUp(
  request: APIRequestContext,
  options: { username: string; email: string; pw: string },
): Promise<string> {
  const response = await request.post(`${apiBaseUrl()}/auth/signup`, {
    data: { email: options.email, password: options.pw, username: options.username },
  });
  if (!response.ok()) {
    throw new Error(
      `signup failed for ${options.username}: ${response.status()} ${await response.text()}`,
    );
  }
  const body = await response.json();
  return body.token as string;
}

interface UploadFile {
  name: string;
  mimeType: string;
  buffer: Buffer;
}

async function apiUploadPhoto(
  request: APIRequestContext,
  tok: string,
  file: UploadFile,
  caption: string,
): Promise<string> {
  const response = await request.post(`${apiBaseUrl()}/photos`, {
    headers: { Authorization: `Bearer ${tok}` },
    multipart: { file, caption },
  });
  if (!response.ok()) {
    throw new Error(`uploading photo failed: ${response.status()} ${await response.text()}`);
  }
  const body = await response.json();
  return body.id as string;
}

async function waitForPhotoCompleted(
  request: APIRequestContext,
  tok: string,
  photoId: string,
): Promise<void> {
  const deadline = Date.now() + 10_000;
  for (;;) {
    const response = await request.get(`${apiBaseUrl()}/photos/${encodeURIComponent(photoId)}`, {
      headers: { Authorization: `Bearer ${tok}` },
    });
    if (!response.ok()) {
      throw new Error(`photo status check failed: ${response.status()} ${await response.text()}`);
    }
    const body = await response.json();
    if (body.status === "completed") return;
    if (Date.now() > deadline) {
      throw new Error(`photo ${photoId} did not finish processing, last status: ${body.status}`);
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
}

async function apiFollow(
  request: APIRequestContext,
  tok: string,
  targetUsername: string,
): Promise<void> {
  const response = await request.post(
    `${apiBaseUrl()}/users/${encodeURIComponent(targetUsername)}/follow`,
    { headers: { Authorization: `Bearer ${tok}` } },
  );
  if (!response.ok()) {
    throw new Error(`follow failed: ${response.status()} ${await response.text()}`);
  }
}

// A real, decodable JPG of roughly `targetBytes`, built with the browser's own canvas
// encoder (so the bytes are genuinely valid, not a hand-rolled approximation), then
// padded past its end-of-image marker to reach the target size -- trailing bytes after
// the real image data are skipped by JPG decoders. The same trick
// frontend/e2e/us005-profile.spec.ts and frontend/e2e/us007-delete-photo.spec.ts use.
async function makeImageBytes(page: Page, targetBytes: number): Promise<Buffer> {
  const dataUrl = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 64;
    canvas.height = 48;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("2D canvas context is not available");
    ctx.fillStyle = "#2f6fab";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.92);
  });
  const base = Buffer.from(dataUrl.split(",")[1], "base64");
  const padLength = Math.max(0, targetBytes - base.length);
  return Buffer.concat([base, Buffer.alloc(padLength)]);
}

test("TC-087 Follow a user from their profile page", async ({ page, request }) => {
  const suffix = uniqueSuffix();
  const bobUsername = `bob${suffix}`;
  const bobEmail = `${bobUsername}@example.com`;
  const aliceUsername = `alice${suffix}`;
  const caption = `Sunset ${suffix}`;

  // Precondition: Bob has posted a photo captioned "Sunset", and Alice does not yet
  // follow him.
  const bobTok = await apiSignUp(request, {
    username: bobUsername,
    email: bobEmail,
    pw: `${suffix}-bob-pw`,
  });
  const photoBytes = await makeImageBytes(page, 50_000);
  const photoId = await apiUploadPhoto(
    request,
    bobTok,
    { name: "photo-5001.jpg", mimeType: "image/jpeg", buffer: photoBytes },
    caption,
  );
  await waitForPhotoCompleted(request, bobTok, photoId);

  // Precondition: Alice is signed in.
  await signUpAndReachHome(page, {
    username: aliceUsername,
    email: `${aliceUsername}@example.com`,
    pw: `${suffix}-alice-pw`,
  });

  // Step 1: open Bob's profile page. The profile shows a Follow button, since Alice is
  // not yet following Bob.
  await viewProfile(page, bobUsername);
  const followButton = page.getByRole("button", { name: "Follow", exact: true });
  await expect(followButton).toBeVisible();
  await expect(page.getByRole("button", { name: "Following" })).toHaveCount(0);

  // Step 2: click the Follow button. The button changes to show Following.
  await followButton.click();
  await expect(page.getByRole("button", { name: "Following" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Follow", exact: true })).toHaveCount(0);

  // Step 3: go to the home feed. A photo captioned "Sunset" from Bob appears.
  await goToHomeFeed(page);
  await expect(page.getByText(caption)).toBeVisible();
});

test("TC-090 Unfollow a user from their profile page", async ({ page, request }) => {
  const suffix = uniqueSuffix();
  const bobUsername = `bob${suffix}`;
  const bobEmail = `${bobUsername}@example.com`;
  const aliceUsername = `alice${suffix}`;
  const caption = `Sunset ${suffix}`;

  // Precondition: Bob has posted a photo captioned "Sunset".
  const bobTok = await apiSignUp(request, {
    username: bobUsername,
    email: bobEmail,
    pw: `${suffix}-bob-pw`,
  });
  const photoBytes = await makeImageBytes(page, 50_000);
  const photoId = await apiUploadPhoto(
    request,
    bobTok,
    { name: "photo-5001.jpg", mimeType: "image/jpeg", buffer: photoBytes },
    caption,
  );
  await waitForPhotoCompleted(request, bobTok, photoId);

  // Precondition: Alice is signed in and currently follows Bob, so her feed currently
  // shows the "Sunset" photo.
  const aliceTok = await apiSignUp(request, {
    username: aliceUsername,
    email: `${aliceUsername}@example.com`,
    pw: `${suffix}-alice-pw`,
  });
  await apiFollow(request, aliceTok, bobUsername);

  await page.goto("/auth");
  const form = page.locator("form");
  await form.getByRole("textbox", { name: "Email" }).fill(`${aliceUsername}@example.com`);
  await form.getByRole("textbox", { name: "Password" }).fill(`${suffix}-alice-pw`);
  await form.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/home/);

  await goToHomeFeed(page);
  await expect(page.getByText(caption)).toBeVisible();

  // Step 1: open Bob's profile page. The profile shows a Following button, since Alice
  // already follows Bob.
  await viewProfile(page, bobUsername);
  const followingButton = page.getByRole("button", { name: "Following" });
  await expect(followingButton).toBeVisible();
  await expect(page.getByRole("button", { name: "Follow", exact: true })).toHaveCount(0);

  // Step 2: click the Following button. The button changes to show Follow.
  await followingButton.click();
  await expect(page.getByRole("button", { name: "Follow", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Following" })).toHaveCount(0);

  // Step 3: go to the home feed. No photo captioned "Sunset" from Bob appears anymore.
  await goToHomeFeed(page);
  await expect(page.getByText(caption)).toHaveCount(0);
});

test("TC-093 No follow control on own profile", async ({ page }) => {
  const suffix = uniqueSuffix();
  const aliceUsername = `alice${suffix}`;

  // Precondition: Alice is signed in.
  await signUpAndReachHome(page, {
    username: aliceUsername,
    email: `${aliceUsername}@example.com`,
    pw: `${suffix}-alice-pw`,
  });

  // Step 1: open Alice's own profile page. The page loads showing Alice's profile
  // details.
  await viewProfile(page, aliceUsername);
  await expect(page.getByRole("heading", { name: "About you" })).toBeVisible();

  // Step 2: look for a Follow or Unfollow button on the page. No Follow or Following
  // button is shown anywhere on the page.
  await expect(page.getByRole("button", { name: "Follow", exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Following" })).toHaveCount(0);
});
