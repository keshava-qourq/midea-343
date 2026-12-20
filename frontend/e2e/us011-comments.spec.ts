import { expect, test, type APIRequestContext, type Locator, type Page } from "@playwright/test";

// US-011: a signed-in user can add a comment to a photo, which then shows with the
// commenter's username (AC-034); an empty or over-length comment is rejected with a
// validation message and nothing is posted (AC-035); and a comment can be deleted by its
// own author or by the photo's owner, after which it no longer appears (AC-036).
//
// The Photo screen has no documented test IDs or fixed messages, so these tests find its
// comment composer, list and controls the way a user reads them: by role and visible
// text, and by scoping to the smallest element that holds both a comment's text and its
// author's username together (mirroring frontend/e2e/us009-feed.spec.ts's feedEntry,
// which proves a sibling screen's list of cards the same way).
//
// Each test makes its own fresh account(s) and its own fresh photo, so the shared
// staging database never affects the outcome; the case's own example usernames
// (alice_w, bob_k) are instead made fresh per run, as frontend/e2e/us009-feed.spec.ts and
// frontend/e2e/us010-likes.spec.ts do for their own cases' example names.
//
// The username field accepts 3 to 20 lowercase letters, numbers, dots or underscores (the
// sign-up form's own hint), so a unique-per-run suffix must stay short: Date.now() in
// base 36 is about 8 characters and only ever lowercase letters and digits.
function uniqueSuffix(): string {
  return Date.now().toString(36);
}

// The frontend's own API base (mirroring frontend/e2e/us009-feed.spec.ts and
// frontend/e2e/us010-likes.spec.ts): the backend the preview build talks to, not the
// Vite preview server's own origin (Playwright's `baseURL`) which the `request` fixture
// otherwise defaults to and which has no route for these paths.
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
// frontend/e2e/us009-feed.spec.ts and frontend/e2e/us010-likes.spec.ts).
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

// Posts a comment straight through the API, used only to set up a precondition (a
// comment that already exists before the browser opens the page): the test itself
// always exercises posting through the UI when that is what its case proves (TC-095),
// and only uses this to arrange a pre-existing comment for a case about deleting one
// (TC-103, TC-104).
async function apiPostComment(
  request: APIRequestContext,
  tok: string,
  photoId: string,
  text: string,
): Promise<void> {
  const response = await request.post(
    `${apiBaseUrl()}/photos/${encodeURIComponent(photoId)}/comments`,
    { headers: { Authorization: `Bearer ${tok}` }, data: { text } },
  );
  if (!response.ok()) {
    throw new Error(`posting comment failed: ${response.status()} ${await response.text()}`);
  }
}

// A real, decodable JPG of roughly `targetBytes`, built with the browser's own canvas
// encoder (so the bytes are genuinely valid, not a hand-rolled approximation), then
// padded past its end-of-image marker to reach the target size -- trailing bytes after
// the real image data are skipped by JPG decoders. The same trick
// frontend/e2e/us009-feed.spec.ts and frontend/e2e/us010-likes.spec.ts use.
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

function mainRegion(page: Page): Locator {
  return page.getByRole("main");
}

// The comment composer's own text input and submit control, confirmed present on the
// Photo screen (labelled "Add a comment", with a "Post comment" submit button) before
// writing these tests, the way frontend/e2e/us006-photos.spec.ts confirmed its own
// screen's upload widget.
function commentField(page: Page): Locator {
  return mainRegion(page).getByRole("textbox", { name: "Add a comment" });
}

function commentSubmitButton(page: Page): Locator {
  return mainRegion(page).getByRole("button", { name: "Post comment" });
}

// One comment entry: the smallest element, within the page's main region, that holds
// both this comment's text and its author's username together -- i.e. the entry's own
// row, not some looser ancestor of it (mirroring frontend/e2e/us009-feed.spec.ts's
// feedEntry, which finds a feed card the same way).
function commentEntry(page: Page, text: string, username: string): Locator {
  return mainRegion(page)
    .locator("article, li, div, section")
    .filter({ hasText: text })
    .filter({ hasText: username })
    .last();
}

// The delete control for a given comment entry, found by role and visible text rather
// than by guessing its exact markup.
function deleteControlWithin(entry: Locator): Locator {
  return entry.getByRole("button", { name: /delete/i });
}

// Deletes a comment: this screen's own delete control opens an inline
// role="alertdialog" ("Delete this comment from <author>? It disappears for
// everyone.") with "Keep it" and "Delete comment" buttons, confirmed present before
// writing these tests; a native confirm() is also accepted, just in case.
async function deleteCommentWithConfirmation(page: Page, entry: Locator): Promise<void> {
  page.once("dialog", (dialog) => dialog.accept());
  await deleteControlWithin(entry).click();
  const confirmDialog = page.getByRole("alertdialog");
  if (await confirmDialog.isVisible({ timeout: 2_000 }).catch(() => false)) {
    await confirmDialog.getByRole("button", { name: /delete comment|confirm|yes/i }).click();
  }
}

test("TC-095 User posts a comment and sees it appear with their username", async ({
  page,
  request,
}) => {
  const suffix = uniqueSuffix();
  const aliceUsername = `alicew${suffix}`;
  const bobUsername = `bobk${suffix}`;
  const bobPw = `${suffix}-bob-pw`;
  const caption = "Mountain hike";
  const commentText = "Nice view!";

  // Precondition: alice_w has an account, and photo-P9002, uploaded by her with caption
  // "Mountain hike", exists. Precondition: bob_k has an account.
  const aliceTok = await apiSignUp(request, {
    username: aliceUsername,
    email: `${aliceUsername}@example.com`,
    pw: `${suffix}-alice-pw`,
  });
  const photoId = await apiUploadPhoto(
    request,
    aliceTok,
    {
      name: "mountain-hike.jpg",
      mimeType: "image/jpeg",
      buffer: await makeImageBytes(page, 50_000),
    },
    caption,
  );
  await waitForPhotoCompleted(request, aliceTok, photoId);
  await apiSignUp(request, {
    username: bobUsername,
    email: `${bobUsername}@example.com`,
    pw: bobPw,
  });

  // Step 1: sign in as bob_k.
  await signInViaForm(page, `${bobUsername}@example.com`, bobPw);

  // Step 2: open the Photo screen for photo-P9002. The photo and its caption are shown.
  await openPhotoDetail(page, photoId);
  await expect(mainRegion(page).getByText(caption)).toBeVisible();

  // Step 3: enter the comment text and submit.
  await commentField(page).fill(commentText);
  await commentSubmitButton(page).click();

  // The comment appears on the photo with the username bob_k shown next to it.
  await expect(commentEntry(page, commentText, bobUsername)).toBeVisible();

  // Post-condition: the comment remains visible after reopening the page.
  await page.reload();
  await expect(commentEntry(page, commentText, bobUsername)).toBeVisible();
});

test("TC-098 User sees validation message when submitting an empty comment", async ({
  page,
  request,
}) => {
  const suffix = uniqueSuffix();
  const aliceUsername = `alicew${suffix}`;
  const bobUsername = `bobk${suffix}`;
  const bobPw = `${suffix}-bob-pw`;
  const caption = "Mountain hike";

  // Precondition: bob_k has an account, and photo-P9002, uploaded by alice_w with
  // caption "Mountain hike", exists.
  const aliceTok = await apiSignUp(request, {
    username: aliceUsername,
    email: `${aliceUsername}@example.com`,
    pw: `${suffix}-alice-pw`,
  });
  const photoId = await apiUploadPhoto(
    request,
    aliceTok,
    {
      name: "mountain-hike.jpg",
      mimeType: "image/jpeg",
      buffer: await makeImageBytes(page, 50_000),
    },
    caption,
  );
  await waitForPhotoCompleted(request, aliceTok, photoId);
  await apiSignUp(request, {
    username: bobUsername,
    email: `${bobUsername}@example.com`,
    pw: bobPw,
  });

  // Step 1: sign in as bob_k.
  await signInViaForm(page, `${bobUsername}@example.com`, bobPw);

  // Step 2: open the Photo screen for photo-P9002. The photo is shown.
  await openPhotoDetail(page, photoId);
  await expect(mainRegion(page).getByText(caption)).toBeVisible();

  // Step 3: leave the comment field blank and submit.
  await commentField(page).fill("");
  await commentSubmitButton(page).click();

  // A message says the comment cannot be empty, and no comment is added.
  const error = page.locator("#comment-error");
  await expect(error).toBeVisible();
  await expect(error).toContainText(/write something|empty|blank|required/i);
  await expect(mainRegion(page).getByText(bobUsername, { exact: true })).toHaveCount(0);
});

test("TC-099 User sees validation message when submitting an over-length comment", async ({
  page,
  request,
}) => {
  const suffix = uniqueSuffix();
  const aliceUsername = `alicew${suffix}`;
  const bobUsername = `bobk${suffix}`;
  const bobPw = `${suffix}-bob-pw`;
  const caption = "Mountain hike";
  const overLengthText = "a".repeat(501);

  // Precondition: bob_k has an account, and photo-P9002, uploaded by alice_w with
  // caption "Mountain hike", exists.
  const aliceTok = await apiSignUp(request, {
    username: aliceUsername,
    email: `${aliceUsername}@example.com`,
    pw: `${suffix}-alice-pw`,
  });
  const photoId = await apiUploadPhoto(
    request,
    aliceTok,
    {
      name: "mountain-hike.jpg",
      mimeType: "image/jpeg",
      buffer: await makeImageBytes(page, 50_000),
    },
    caption,
  );
  await waitForPhotoCompleted(request, aliceTok, photoId);
  await apiSignUp(request, {
    username: bobUsername,
    email: `${bobUsername}@example.com`,
    pw: bobPw,
  });

  // Step 1: sign in as bob_k.
  await signInViaForm(page, `${bobUsername}@example.com`, bobPw);

  // Step 2: open the Photo screen for photo-P9002. The photo is shown.
  await openPhotoDetail(page, photoId);
  await expect(mainRegion(page).getByText(caption)).toBeVisible();

  // Step 3: enter the over-length comment text (501 characters, one over the limit)
  // and submit.
  await commentField(page).fill(overLengthText);
  await commentSubmitButton(page).click();

  // A message says the comment exceeds the allowed length, and no comment is added.
  const error = page.locator("#comment-error");
  await expect(error).toBeVisible();
  await expect(error).toContainText(/500 character|exceed|too long/i);
  await expect(mainRegion(page).getByText(bobUsername, { exact: true })).toHaveCount(0);
});

test("TC-103 Comment author deletes their own comment", async ({ page, request }) => {
  const suffix = uniqueSuffix();
  const aliceUsername = `alicew${suffix}`;
  const bobUsername = `bobk${suffix}`;
  const bobPw = `${suffix}-bob-pw`;
  const caption = "Sunset at the pier";
  const commentText = "Great shot!";

  // Precondition: bob_k has an account, and comment "Great shot!" posted by him exists
  // on photo-P9001, owned by alice_w.
  const aliceTok = await apiSignUp(request, {
    username: aliceUsername,
    email: `${aliceUsername}@example.com`,
    pw: `${suffix}-alice-pw`,
  });
  const photoId = await apiUploadPhoto(
    request,
    aliceTok,
    { name: "pier.jpg", mimeType: "image/jpeg", buffer: await makeImageBytes(page, 50_000) },
    caption,
  );
  await waitForPhotoCompleted(request, aliceTok, photoId);
  const bobTok = await apiSignUp(request, {
    username: bobUsername,
    email: `${bobUsername}@example.com`,
    pw: bobPw,
  });
  await apiPostComment(request, bobTok, photoId, commentText);

  // Step 1: sign in as bob_k.
  await signInViaForm(page, `${bobUsername}@example.com`, bobPw);

  // Step 2: open the Photo screen for photo-P9001. The photo and bob's comment are
  // shown.
  await openPhotoDetail(page, photoId);
  const entry = commentEntry(page, commentText, bobUsername);
  await expect(entry).toBeVisible();

  // Step 3: choose delete on the comment and confirm.
  await deleteCommentWithConfirmation(page, entry);

  // The comment no longer appears on the photo.
  await expect(commentEntry(page, commentText, bobUsername)).toHaveCount(0);

  // Post-condition: the comment stays gone after reopening the page.
  await page.reload();
  await expect(commentEntry(page, commentText, bobUsername)).toHaveCount(0);
});

test("TC-104 Photo owner deletes another user's comment", async ({ page, request }) => {
  const suffix = uniqueSuffix();
  const aliceUsername = `alicew${suffix}`;
  const alicePw = `${suffix}-alice-pw`;
  const bobUsername = `bobk${suffix}`;
  const caption = "Sunset at the pier";
  const commentText = "Nice job!";

  // Precondition: alice_w owns photo-P9001, and comment "Nice job!" posted by bob_k
  // exists on it.
  const aliceTok = await apiSignUp(request, {
    username: aliceUsername,
    email: `${aliceUsername}@example.com`,
    pw: alicePw,
  });
  const photoId = await apiUploadPhoto(
    request,
    aliceTok,
    { name: "pier.jpg", mimeType: "image/jpeg", buffer: await makeImageBytes(page, 50_000) },
    caption,
  );
  await waitForPhotoCompleted(request, aliceTok, photoId);
  const bobTok = await apiSignUp(request, {
    username: bobUsername,
    email: `${bobUsername}@example.com`,
    pw: `${suffix}-bob-pw`,
  });
  await apiPostComment(request, bobTok, photoId, commentText);

  // Step 1: sign in as alice_w.
  await signInViaForm(page, `${aliceUsername}@example.com`, alicePw);

  // Step 2: open the Photo screen for photo-P9001. The photo and bob's comment are
  // shown.
  await openPhotoDetail(page, photoId);
  const entry = commentEntry(page, commentText, bobUsername);
  await expect(entry).toBeVisible();

  // Step 3: choose delete on the comment and confirm.
  await deleteCommentWithConfirmation(page, entry);

  // The comment no longer appears on the photo.
  await expect(commentEntry(page, commentText, bobUsername)).toHaveCount(0);

  // Post-condition: the comment stays gone after reopening the page.
  await page.reload();
  await expect(commentEntry(page, commentText, bobUsername)).toHaveCount(0);
});
