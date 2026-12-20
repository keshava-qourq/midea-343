import { expect, test, type APIRequestContext, type Locator, type Page } from "@playwright/test";

// US-009: the signed-in home feed shows the photos of the people a user follows, newest
// first, each with its photo, caption, uploader and like/comment controls (AC-028); an
// empty-state prompt replaces the photo list when the caller follows no one, or those
// they follow have no photos (AC-029); and a newly uploaded photo from a followed user
// appears at the top the next time the feed is fetched (AC-030).
//
// The Home screen has no documented test IDs or fixed messages, so these tests find its
// controls and content the way a user reads them: by role and visible text (mirroring
// frontend/e2e/us008-follow.spec.ts, which proves a sibling screen the same way), and by
// scoping to the feed's own section of the page so the sidebar's unrelated "Explore &
// search" navigation link (which always contains the word "explore") cannot make an
// empty-state check pass by accident.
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

// Signs in an account created directly through the API (mirroring
// frontend/e2e/us008-follow.spec.ts's TC-090, which signs in this same way once a token
// for API calls -- here, following -- is already in hand from signup).
async function signInViaForm(page: Page, email: string, pw: string): Promise<void> {
  await page.goto("/auth");
  const form = page.locator("form");
  await form.getByRole("textbox", { name: "Email" }).fill(email);
  await form.getByRole("textbox", { name: "Password" }).fill(pw);
  await form.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/home/);
}

// The frontend's own API base (mirroring frontend/e2e/us008-follow.spec.ts): the backend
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
// frontend/e2e/us008-follow.spec.ts uses.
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

// The app's own chrome -- the branding/navigation sidebar, with its "Explore & search"
// link -- is a landmark of its own, outside the page's `main` region (confirmed walking
// both `/auth` and `/home`). Scoping to `main` keeps an empty-state check about following
// people or visiting explore from matching that unrelated nav link by accident.
function mainRegion(page: Page): Locator {
  return page.getByRole("main");
}

// One photo entry in the feed: the smallest element, within the page's main region, that
// holds both this caption and this uploader's username together -- i.e. the entry's own
// card, not some looser ancestor of it.
function feedEntry(page: Page, caption: string, username: string): Locator {
  return mainRegion(page)
    .locator("article, li, div, section")
    .filter({ hasText: caption })
    .filter({ hasText: username })
    .last();
}

// A like or comment control inside an entry, found by role/visible text or an
// accessible label containing the word, rather than by guessing its exact markup.
function likeControl(entry: Locator): Locator {
  return entry.locator('button:has-text("like"), a:has-text("like"), [aria-label*="like" i]');
}
function commentControl(entry: Locator): Locator {
  return entry.locator(
    'button:has-text("comment"), a:has-text("comment"), [aria-label*="comment" i]',
  );
}

test("TC-077 Signed-in user sees followed users' photos newest first on home feed", async ({
  page,
  request,
}) => {
  const suffix = uniqueSuffix();
  const lilyUsername = `lily${suffix}`;
  const samUsername = `sam${suffix}`;
  const miaUsername = `mia${suffix}`;
  const miaPw = `${suffix}-mia-pw`;
  // The test cases' own "titled" photo names are not an API field (a photo has only a
  // caption, per FeedItem in frontend/src/api/openapi.json); what the feed actually
  // displays, and what this test checks, is the caption.
  const lilyCaption = `Golden hour vibes ${suffix}`;
  const samCaption = `Best start ${suffix}`;

  // Precondition: Lily uploaded "Sunset at the beach" (caption "Golden hour vibes")
  // before Sam uploaded "Morning coffee" (caption "Best start"), so Sam's is the newer
  // of the two.
  const lilyTok = await apiSignUp(request, {
    username: lilyUsername,
    email: `${lilyUsername}@example.com`,
    pw: `${suffix}-lily-pw`,
  });
  const lilyPhotoId = await apiUploadPhoto(
    request,
    lilyTok,
    {
      name: "sunset-at-the-beach.jpg",
      mimeType: "image/jpeg",
      buffer: await makeImageBytes(page, 50_000),
    },
    lilyCaption,
  );
  await waitForPhotoCompleted(request, lilyTok, lilyPhotoId);

  const samTok = await apiSignUp(request, {
    username: samUsername,
    email: `${samUsername}@example.com`,
    pw: `${suffix}-sam-pw`,
  });
  const samPhotoId = await apiUploadPhoto(
    request,
    samTok,
    {
      name: "morning-coffee.jpg",
      mimeType: "image/jpeg",
      buffer: await makeImageBytes(page, 50_000),
    },
    samCaption,
  );
  await waitForPhotoCompleted(request, samTok, samPhotoId);

  // Precondition: Mia is signed in and follows both Lily and Sam.
  const miaTok = await apiSignUp(request, {
    username: miaUsername,
    email: `${miaUsername}@example.com`,
    pw: miaPw,
  });
  await apiFollow(request, miaTok, lilyUsername);
  await apiFollow(request, miaTok, samUsername);

  await signInViaForm(page, `${miaUsername}@example.com`, miaPw);

  // Step 1: open the home feed. Sam's newer photo appears above Lily's older one.
  const samEntry = feedEntry(page, samCaption, samUsername);
  const lilyEntry = feedEntry(page, lilyCaption, lilyUsername);
  await expect(samEntry).toBeVisible();
  await expect(lilyEntry).toBeVisible();

  const samBox = await samEntry.boundingBox();
  const lilyBox = await lilyEntry.boundingBox();
  expect(samBox, "Sam's feed entry should have a position on the page").toBeTruthy();
  expect(lilyBox, "Lily's feed entry should have a position on the page").toBeTruthy();
  expect((samBox as { y: number }).y).toBeLessThan((lilyBox as { y: number }).y);

  // Step 2: each entry shows the photo, its caption, the uploader's name, and like and
  // comment controls.
  for (const [entry, username, caption] of [
    [samEntry, samUsername, samCaption],
    [lilyEntry, lilyUsername, lilyCaption],
  ] as const) {
    await expect(entry.locator("img").first()).toBeVisible();
    await expect(entry.getByText(caption)).toBeVisible();
    await expect(entry.getByText(username)).toBeVisible();
    await expect(likeControl(entry).first()).toBeVisible();
    await expect(commentControl(entry).first()).toBeVisible();
  }
});

test("TC-082 User with no follows sees empty-state prompt on home feed", async ({ page }) => {
  const suffix = uniqueSuffix();
  const danaUsername = `dana${suffix}`;

  // Precondition: Dana is signed in and follows no one.
  await signUpAndReachHome(page, {
    username: danaUsername,
    email: `${danaUsername}@example.com`,
    pw: `${suffix}-dana-pw`,
  });

  // Step 1: open the home feed. In place of any photo list, a message tells Dana to
  // find people to follow or visit explore.
  await expect(
    mainRegion(page)
      .getByText(/follow|explore/i)
      .first(),
  ).toBeVisible();
});

test("TC-083 User whose followed accounts have no photos sees empty-state prompt", async ({
  page,
  request,
}) => {
  const suffix = uniqueSuffix();
  const frankUsername = `frank${suffix}`;
  const evaUsername = `eva${suffix}`;
  const evaPw = `${suffix}-eva-pw`;

  // Precondition: Frank has not uploaded any photos, and Eva follows him.
  await apiSignUp(request, {
    username: frankUsername,
    email: `${frankUsername}@example.com`,
    pw: `${suffix}-frank-pw`,
  });
  const evaTok = await apiSignUp(request, {
    username: evaUsername,
    email: `${evaUsername}@example.com`,
    pw: evaPw,
  });
  await apiFollow(request, evaTok, frankUsername);

  await signInViaForm(page, `${evaUsername}@example.com`, evaPw);

  // Step 1: open the home feed. Even though Eva follows someone, in place of any photo
  // list, a message tells her to find people to follow or visit explore.
  await expect(
    mainRegion(page)
      .getByText(/follow|explore/i)
      .first(),
  ).toBeVisible();
});

test("TC-085 Refreshing the home feed shows a followed user's new photo at the top", async ({
  page,
  request,
}) => {
  const suffix = uniqueSuffix();
  const hankUsername = `hank${suffix}`;
  const ginaUsername = `gina${suffix}`;
  const ginaPw = `${suffix}-gina-pw`;
  const beachCaption = `Sandy toes ${suffix}`;
  const hikingCaption = `Up the mountain ${suffix}`;

  // Precondition: Hank has previously uploaded "Beach day" (caption "Sandy toes"), and
  // Gina follows him.
  const hankTok = await apiSignUp(request, {
    username: hankUsername,
    email: `${hankUsername}@example.com`,
    pw: `${suffix}-hank-pw`,
  });
  const beachPhotoId = await apiUploadPhoto(
    request,
    hankTok,
    { name: "beach-day.jpg", mimeType: "image/jpeg", buffer: await makeImageBytes(page, 50_000) },
    beachCaption,
  );
  await waitForPhotoCompleted(request, hankTok, beachPhotoId);

  const ginaTok = await apiSignUp(request, {
    username: ginaUsername,
    email: `${ginaUsername}@example.com`,
    pw: ginaPw,
  });
  await apiFollow(request, ginaTok, hankUsername);

  await signInViaForm(page, `${ginaUsername}@example.com`, ginaPw);

  // Step 1: open the home feed. "Beach day" (caption "Sandy toes") is the current
  // topmost photo.
  await expect(feedEntry(page, beachCaption, hankUsername)).toBeVisible();

  // Hank has just uploaded a new photo file hiking-trip.jpg (caption "Up the mountain").
  const hikingPhotoId = await apiUploadPhoto(
    request,
    hankTok,
    { name: "hiking-trip.jpg", mimeType: "image/jpeg", buffer: await makeImageBytes(page, 50_000) },
    hikingCaption,
  );
  await waitForPhotoCompleted(request, hankTok, hikingPhotoId);

  // Step 2: refresh the home feed. The new photo now appears at the top, above "Beach
  // day".
  await page.reload();

  const newEntry = feedEntry(page, hikingCaption, hankUsername);
  const oldEntry = feedEntry(page, beachCaption, hankUsername);
  await expect(newEntry).toBeVisible();
  await expect(oldEntry).toBeVisible();

  const newBox = await newEntry.boundingBox();
  const oldBox = await oldEntry.boundingBox();
  expect(newBox, "the new photo's feed entry should have a position on the page").toBeTruthy();
  expect(oldBox, "the old photo's feed entry should have a position on the page").toBeTruthy();
  expect((newBox as { y: number }).y).toBeLessThan((oldBox as { y: number }).y);
});
