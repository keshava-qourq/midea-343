import { expect, test, type APIRequestContext, type Locator, type Page } from "@playwright/test";

// US-010: tapping Like on a photo records the like and increases its count (AC-031);
// tapping Like again on a photo the caller already liked removes it and decreases the
// count (AC-032); and tapping Like several times in quick succession only ever counts
// one like for that user, never toggling back off (AC-033).
//
// The Photo screen has no documented test IDs or fixed messages, so these tests find its
// Like control the way a user reads it: a button whose own accessible state
// (aria-pressed) and visible text ("Like <count>" / "Liked <count>") carry both the
// liked/unliked state and the current count together (confirmed reading
// frontend/src/screens/PhotoDetail.tsx, which this story's Photo screen renders at
// /photo-detail?id=<photo id>, before writing these tests; mirroring
// frontend/e2e/us009-feed.spec.ts and frontend/e2e/us006-photos.spec.ts, which prove
// sibling screens the same way).
//
// Each test makes its own photo (through one uploader account) and its own liking user
// (alice), both created fresh per run so the shared staging database never affects the
// outcome.
//
// The username field accepts 3 to 20 lowercase letters, numbers, dots or underscores (the
// sign-up form's own hint), so a unique-per-run suffix must stay short: Date.now() in
// base 36 is about 8 characters and only ever lowercase letters and digits.
function uniqueSuffix(): string {
  return Date.now().toString(36);
}

// The frontend's own API base (mirroring frontend/e2e/us009-feed.spec.ts): the backend
// the preview build talks to, not the Vite preview server's own origin (Playwright's
// `baseURL`) which the `request` fixture otherwise defaults to and which has no route
// for these paths.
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

// Signs in an account created directly through the API (mirroring
// frontend/e2e/us009-feed.spec.ts's signInViaForm).
async function signInViaForm(page: Page, email: string, pw: string): Promise<void> {
  await page.goto("/auth");
  const form = page.locator("form");
  await form.getByRole("textbox", { name: "Email" }).fill(email);
  await form.getByRole("textbox", { name: "Password" }).fill(pw);
  await form.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/home/);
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

// Toggles the like on `photoId` as the given token's user, used only to set up a
// precondition (an already-liked photo) before the browser opens the page: the test
// itself always exercises the Like control through the UI.
async function apiLike(request: APIRequestContext, tok: string, photoId: string): Promise<void> {
  const response = await request.post(
    `${apiBaseUrl()}/photos/${encodeURIComponent(photoId)}/like`,
    { headers: { Authorization: `Bearer ${tok}` } },
  );
  if (!response.ok()) {
    throw new Error(`like failed: ${response.status()} ${await response.text()}`);
  }
}

// A real, decodable JPG of roughly `targetBytes`, built with the browser's own canvas
// encoder (so the bytes are genuinely valid, not a hand-rolled approximation), then
// padded past its end-of-image marker to reach the target size -- trailing bytes after
// the real image data are skipped by JPG decoders. The same trick
// frontend/e2e/us009-feed.spec.ts and frontend/e2e/us008-follow.spec.ts use.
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

async function openPhotoDetail(page: Page, photoId: string): Promise<void> {
  await page.goto(`/photo-detail?id=${encodeURIComponent(photoId)}`);
}

// The Like control: a single button on the Photo screen whose accessible name is
// "Like <count>" when unliked or "Liked <count>" when liked, and whose aria-pressed
// reflects the same state (frontend/src/screens/PhotoDetail.tsx).
function likeControl(page: Page): Locator {
  return page.getByRole("button", { name: /^liked?\s+\d+$/i });
}

async function expectLikeState(
  page: Page,
  state: { liked: boolean; count: number },
): Promise<void> {
  const control = likeControl(page);
  await expect(control).toHaveAttribute("aria-pressed", String(state.liked));
  await expect(control).toHaveText(
    new RegExp(`^${state.liked ? "Liked" : "Like"}\\s+${state.count}$`, "i"),
  );
}

test("TC-071 User likes a photo for the first time", async ({ page, request }) => {
  const suffix = uniqueSuffix();
  const bobUsername = `bobphotos${suffix}`;
  const aliceUsername = `alice${suffix}`;
  const alicePw = `${suffix}-alice-pw`;
  const caption = `First post ${suffix}`;

  // Precondition: photo P-2001, owned by bob_photos, exists, has finished processing,
  // and currently shows a like count of 0.
  const bobTok = await apiSignUp(request, {
    username: bobUsername,
    email: `${bobUsername}@example.com`,
    pw: `${suffix}-bob-pw`,
  });
  const photoId = await apiUploadPhoto(
    request,
    bobTok,
    { name: "p-2001.jpg", mimeType: "image/jpeg", buffer: await makeImageBytes(page, 50_000) },
    caption,
  );
  await waitForPhotoCompleted(request, bobTok, photoId);

  // Precondition: alice99 is signed in.
  await apiSignUp(request, {
    username: aliceUsername,
    email: `${aliceUsername}@example.com`,
    pw: alicePw,
  });
  await signInViaForm(page, `${aliceUsername}@example.com`, alicePw);

  // Step 1: open the photo page for the photo. The like count shows 0 and the Like
  // control shows as not liked.
  await openPhotoDetail(page, photoId);
  await expectLikeState(page, { liked: false, count: 0 });

  // Step 2: tap the Like button. The like count shows 1 and the Like control shows as
  // liked.
  await likeControl(page).click();
  await expectLikeState(page, { liked: true, count: 1 });

  // Post-condition: reopening the photo page still shows the like count as 1 and the
  // photo as liked by alice99.
  await page.reload();
  await expectLikeState(page, { liked: true, count: 1 });
});

test("TC-073 User unlikes a photo they already liked", async ({ page, request }) => {
  const suffix = uniqueSuffix();
  const bobUsername = `bobphotos${suffix}`;
  const aliceUsername = `alice${suffix}`;
  const alicePw = `${suffix}-alice-pw`;
  const caption = `Third post ${suffix}`;

  // Precondition: photo P-2003, owned by bob_photos, exists and has finished
  // processing.
  const bobTok = await apiSignUp(request, {
    username: bobUsername,
    email: `${bobUsername}@example.com`,
    pw: `${suffix}-bob-pw`,
  });
  const photoId = await apiUploadPhoto(
    request,
    bobTok,
    { name: "p-2003.jpg", mimeType: "image/jpeg", buffer: await makeImageBytes(page, 50_000) },
    caption,
  );
  await waitForPhotoCompleted(request, bobTok, photoId);

  // Precondition: alice99 has already liked P-2003; the like count currently shows 1.
  const aliceTok = await apiSignUp(request, {
    username: aliceUsername,
    email: `${aliceUsername}@example.com`,
    pw: alicePw,
  });
  await apiLike(request, aliceTok, photoId);

  await signInViaForm(page, `${aliceUsername}@example.com`, alicePw);

  // Step 1: open the photo page for the photo. The like count shows 1 and the Like
  // control shows as liked.
  await openPhotoDetail(page, photoId);
  await expectLikeState(page, { liked: true, count: 1 });

  // Step 2: tap the Like button. The like count shows 0 and the Like control shows as
  // not liked.
  await likeControl(page).click();
  await expectLikeState(page, { liked: false, count: 0 });

  // Post-condition: reopening the photo page shows the like count as 0 and the photo
  // as not liked by alice99.
  await page.reload();
  await expectLikeState(page, { liked: false, count: 0 });
});

test("TC-075 Rapid repeated taps on Like only count once", async ({ page, request }) => {
  const suffix = uniqueSuffix();
  const bobUsername = `bobphotos${suffix}`;
  const aliceUsername = `alice${suffix}`;
  const alicePw = `${suffix}-alice-pw`;
  const caption = `Fifth post ${suffix}`;

  // Precondition: photo P-2005, owned by bob_photos, exists and has finished
  // processing; alice99 has not liked it, so the like count currently shows 0.
  const bobTok = await apiSignUp(request, {
    username: bobUsername,
    email: `${bobUsername}@example.com`,
    pw: `${suffix}-bob-pw`,
  });
  const photoId = await apiUploadPhoto(
    request,
    bobTok,
    { name: "p-2005.jpg", mimeType: "image/jpeg", buffer: await makeImageBytes(page, 50_000) },
    caption,
  );
  await waitForPhotoCompleted(request, bobTok, photoId);

  await apiSignUp(request, {
    username: aliceUsername,
    email: `${aliceUsername}@example.com`,
    pw: alicePw,
  });
  await signInViaForm(page, `${aliceUsername}@example.com`, alicePw);

  // Step 1: open the photo page for the photo. The like count shows 0 and the Like
  // control shows as not liked.
  await openPhotoDetail(page, photoId);
  await expectLikeState(page, { liked: false, count: 0 });

  // Step 2: tap the Like button rapidly three times in quick succession -- three native
  // clicks dispatched in the same turn, faster than Playwright's own actionability-
  // checked .click() could land them, so the attempts are genuinely concurrent rather
  // than serialized by waiting for the button to re-enable between taps.
  await likeControl(page).evaluate((el) => {
    (el as HTMLElement).click();
    (el as HTMLElement).click();
    (el as HTMLElement).click();
  });

  // The like count shows 1 and the Like control shows as liked, not toggled back off.
  await expectLikeState(page, { liked: true, count: 1 });

  // Post-condition: reopening the photo page shows the like count as 1 and no
  // duplicate likes recorded for alice99.
  await page.reload();
  await expectLikeState(page, { liked: true, count: 1 });
});
