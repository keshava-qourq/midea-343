import { expect, test, type APIRequestContext, type Locator, type Page } from "@playwright/test";

import { adminCredentials } from "./support/admin";

// US-016: an admin reviews the moderation queue and sees each reported photo or comment
// with its reason and how many people reported it (AC-047); a non-admin who tries to
// open the queue is denied, with no moderation data shown to them (AC-048); and removing
// a reported item through the queue deletes it everywhere -- it no longer appears in its
// owner's own profile grid -- and resolves the report, which then drops off the queue
// (AC-049).
//
// The Moderation queue screen has no documented test IDs or fixed messages, so these
// tests find its controls the way a user reads them: by role and visible/accessible
// name (mirroring frontend/e2e/us015-reports.spec.ts and frontend/e2e/us008-follow.spec.ts,
// which prove other screens of this app the same way). Walking the screen (reached from
// the nav's own "Moderation queue" link, at `/admin-moderation`) showed a "Moderation
// queue" heading and a `list` of reported items that first renders a loading placeholder
// ("Loading the moderation queue") and then, once the queue has loaded, one `listitem`
// per reported photo or comment, each showing a type badge ("Photo"/"Comment"), its
// reason, its reporter count ("N report(s)") and the report's own creation timestamp --
// but, confirmed the same way, no caption, comment text or other content of its own, so
// a `listitem` cannot be told apart from another with the same reason by anything a
// user reads on this screen alone. GET /admin/moderation/queue's own `createdAt` on each
// item (frontend/src/api/openapi.json's `ModerationQueueItem`) is exactly the text this
// screen renders for that item, so these tests read that same endpoint, signed in as the
// same admin the screen itself is open as, purely to tell its own report's `listitem`
// apart from any other with the same reason already in a shared database -- never to
// judge a result from it. Removing an item is done through a button named "Remove
// photo"/"Remove comment" inside that same `listitem`, after which a toast or status
// region is expected to confirm the removal.
//
// A non-admin's own profile (`/profile?username=<name>`) is reached the way
// frontend/e2e/us008-follow.spec.ts's own viewProfile helper reaches it.
//
// The username field accepts 3 to 20 lowercase letters, numbers, dots or underscores
// (the sign-up form's own hint), so a unique-per-run suffix must stay short: Date.now()
// in base 36 is about 8 characters and only ever lowercase letters and digits.
function uniqueSuffix(): string {
  return Date.now().toString(36);
}

// The frontend's own API base (mirroring frontend/e2e/us015-reports.spec.ts and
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

// Logs the admin in through the API, purely to read GET /admin/moderation/queue and
// tell this test's own report apart from another with the same reason already in a
// shared database -- the admin itself is always, separately, signed in through the
// app's own sign-in screen (signInViaForm), never through this call.
async function apiLogin(request: APIRequestContext, email: string, pw: string): Promise<string> {
  const response = await request.post(`${apiBaseUrl()}/auth/login`, {
    data: { email, password: pw },
  });
  if (!response.ok()) {
    throw new Error(`admin API login failed: ${response.status()} ${await response.text()}`);
  }
  const body = await response.json();
  return body.token as string;
}

interface QueueItem {
  reportId: string;
  targetType: string;
  photoId: string | null;
  commentId: string | null;
  reason: string | null;
  reporterCount: number;
  createdAt: string;
}

async function apiGetQueue(request: APIRequestContext, tok: string): Promise<QueueItem[]> {
  const response = await request.get(`${apiBaseUrl()}/admin/moderation/queue`, {
    headers: { Authorization: `Bearer ${tok}` },
  });
  if (!response.ok()) {
    throw new Error(
      `fetching moderation queue failed: ${response.status()} ${await response.text()}`,
    );
  }
  const body = await response.json();
  return body.items as QueueItem[];
}

async function signInViaForm(page: Page, email: string, pw: string): Promise<void> {
  await page.goto("/auth");
  // The sign-in tab is the screen's default, so the form is already on screen.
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

async function apiAddComment(
  request: APIRequestContext,
  tok: string,
  photoId: string,
  text: string,
): Promise<string> {
  const response = await request.post(
    `${apiBaseUrl()}/photos/${encodeURIComponent(photoId)}/comments`,
    { headers: { Authorization: `Bearer ${tok}` }, data: { text } },
  );
  if (!response.ok()) {
    throw new Error(`commenting failed: ${response.status()} ${await response.text()}`);
  }
  const body = await response.json();
  return body.id as string;
}

async function apiReportPhoto(
  request: APIRequestContext,
  tok: string,
  photoId: string,
  reason: string,
): Promise<void> {
  const response = await request.post(`${apiBaseUrl()}/reports`, {
    headers: { Authorization: `Bearer ${tok}` },
    data: { photoId, reason },
  });
  if (!response.ok()) {
    throw new Error(`reporting photo failed: ${response.status()} ${await response.text()}`);
  }
}

async function apiReportComment(
  request: APIRequestContext,
  tok: string,
  commentId: string,
  reason: string,
): Promise<void> {
  const response = await request.post(`${apiBaseUrl()}/reports`, {
    headers: { Authorization: `Bearer ${tok}` },
    data: { commentId, reason },
  });
  if (!response.ok()) {
    throw new Error(`reporting comment failed: ${response.status()} ${await response.text()}`);
  }
}

// A real, decodable JPG of roughly `targetBytes`, built with the browser's own canvas
// encoder (so the bytes are genuinely valid, not a hand-rolled approximation), then
// padded past its end-of-image marker to reach the target size -- trailing bytes after
// the real image data are skipped by JPG decoders. The same trick
// frontend/e2e/us007-delete-photo.spec.ts and frontend/e2e/us015-reports.spec.ts use.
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

async function openModerationQueue(page: Page): Promise<void> {
  await page.getByRole("link", { name: "Moderation queue" }).click();
  await expect(page.getByRole("heading", { name: "Moderation queue" })).toBeVisible();
  // The queue starts with a loading placeholder; wait for it to clear so the
  // assertions that follow read the settled list, not the skeleton.
  await expect(page.getByText("Loading the moderation queue")).toHaveCount(0, {
    timeout: 15_000,
  });
}

// The `listitem` for one queue entry, told apart from any other sharing the same reason
// in a shared database by its own report's `createdAt`, which this screen renders
// verbatim (confirmed walking the screen with a reported photo already queued).
function queueItemByCreatedAt(page: Page, createdAt: string): Locator {
  return page.getByRole("list").getByRole("listitem").filter({ hasText: createdAt });
}

async function expectQueueEntry(
  page: Page,
  createdAt: string,
  reasonWord: string,
  reporterCount: number,
): Promise<Locator> {
  const item = queueItemByCreatedAt(page, createdAt);
  await expect(item).toBeVisible();
  await expect(item).toContainText(new RegExp(reasonWord, "i"));
  // The reason and the count render as adjacent text nodes with no space between them
  // (e.g. "Violence1 report"), so a word-boundary match on the digit alone would wrongly
  // fail; matching the digit together with "report(s)" is exact and unambiguous instead.
  await expect(item).toContainText(new RegExp(`${reporterCount}\\s*reports?`, "i"));
  return item;
}

async function viewProfile(page: Page, username: string): Promise<void> {
  await page.goto(`/profile?username=${encodeURIComponent(username)}`);
  await expect(page.getByRole("img", { name: username })).toBeVisible();
}

test("TC-137 Admin views reported items with reason and reporter count", async ({
  page,
  request,
}) => {
  const suffix = uniqueSuffix();
  const bobUsername = `bob137${suffix}`;
  const aliceUsername = `alice137${suffix}`;
  const carolUsername = `carol137${suffix}`;
  const photoCaption = `Reported photo 137 ${suffix}`;
  const commentText = `Reported comment 137 ${suffix}`;

  // Preconditions: a reported photo, reported twice for "Nudity", and a reported
  // comment, reported once for "Spam" -- an admin already exists (the run's own
  // bootstrap admin, signed into below through adminCredentials()).
  const bobTok = await apiSignUp(request, {
    username: bobUsername,
    email: `${bobUsername}@example.com`,
    pw: `${suffix}-bob-pw`,
  });
  const photoId = await apiUploadPhoto(
    request,
    bobTok,
    { name: "p-9001.jpg", mimeType: "image/jpeg", buffer: await makeImageBytes(page, 50_000) },
    photoCaption,
  );
  await waitForPhotoCompleted(request, bobTok, photoId);
  const commentId = await apiAddComment(request, bobTok, photoId, commentText);

  const aliceTok = await apiSignUp(request, {
    username: aliceUsername,
    email: `${aliceUsername}@example.com`,
    pw: `${suffix}-alice-pw`,
  });
  const carolTok = await apiSignUp(request, {
    username: carolUsername,
    email: `${carolUsername}@example.com`,
    pw: `${suffix}-carol-pw`,
  });
  await apiReportPhoto(request, aliceTok, photoId, "Nudity");
  await apiReportPhoto(request, carolTok, photoId, "Nudity");
  await apiReportComment(request, aliceTok, commentId, "Spam");

  // Step 1: the admin signs in.
  const admin = adminCredentials();
  await signInViaForm(page, admin.email, admin.password);

  // Tell this test's own two queue entries apart from any other already in a shared
  // database by their own reports' creation times, read as this same admin.
  const adminTok = await apiLogin(request, admin.email, admin.password);
  const queueBefore = await apiGetQueue(request, adminTok);
  const photoEntry = queueBefore.find((item) => item.photoId === photoId);
  const commentEntry = queueBefore.find((item) => item.commentId === commentId);
  if (!photoEntry) throw new Error(`no queue entry found for photo ${photoId}`);
  if (!commentEntry) throw new Error(`no queue entry found for comment ${commentId}`);

  // Step 2: open the Moderation queue screen.
  await openModerationQueue(page);

  // Step 3: reported photo and comment are shown with their reason and reporter count.
  await expectQueueEntry(page, photoEntry.createdAt, "Nudity", 2);
  await expectQueueEntry(page, commentEntry.createdAt, "Spam", 1);
});

test("TC-139 Non-admin denied access to moderation queue", async ({ page, request }) => {
  const suffix = uniqueSuffix();
  const aliceUsername = `alice139${suffix}`;
  const aliceEmail = `${aliceUsername}@example.com`;
  const alicePw = `${suffix}-alice-pw`;
  const bobUsername = `bob139${suffix}`;
  const photoCaption = `Reported photo 139 ${suffix}`;

  // Precondition: a reported photo exists in the moderation queue, which alice (a
  // regular, non-admin user) must not be able to see.
  const bobTok = await apiSignUp(request, {
    username: bobUsername,
    email: `${bobUsername}@example.com`,
    pw: `${suffix}-bob-pw`,
  });
  const photoId = await apiUploadPhoto(
    request,
    bobTok,
    { name: "p-139.jpg", mimeType: "image/jpeg", buffer: await makeImageBytes(page, 50_000) },
    photoCaption,
  );
  await waitForPhotoCompleted(request, bobTok, photoId);
  const aliceTok = await apiSignUp(request, {
    username: aliceUsername,
    email: aliceEmail,
    pw: alicePw,
  });
  await apiReportPhoto(request, aliceTok, photoId, "Nudity");

  // Step 1: alice signs in.
  await signInViaForm(page, aliceEmail, alicePw);

  // Step 2: alice navigates directly to the Moderation queue screen.
  await page.goto("/admin-moderation");

  // Access is denied: an error tells her she may not view it, and no reported item's
  // own content -- the photo she herself just reported -- is shown to her anywhere on
  // the page.
  const denialAlert = page.getByRole("alert");
  await expect(denialAlert).toBeVisible({ timeout: 15_000 });
  await expect(denialAlert).toContainText(/admin|permission|access|denied|forbidden|allowed/i);
  await expect(page.getByText(photoCaption)).toHaveCount(0);
  await expect(page.getByText("Nudity")).toHaveCount(0);
});

test("TC-143 Admin removes reported content through the queue", async ({ page, request }) => {
  const suffix = uniqueSuffix();
  const graceUsername = `grace143${suffix}`;
  const henryUsername = `henry143${suffix}`;
  const photoCaption = `Grace's reported photo 143 ${suffix}`;

  // Preconditions: Grace has uploaded a photo, and Henry has reported it for
  // "Violence"; the report appears in the moderation queue.
  const graceTok = await apiSignUp(request, {
    username: graceUsername,
    email: `${graceUsername}@example.com`,
    pw: `${suffix}-grace-pw`,
  });
  const photoId = await apiUploadPhoto(
    request,
    graceTok,
    { name: "p-9005.jpg", mimeType: "image/jpeg", buffer: await makeImageBytes(page, 50_000) },
    photoCaption,
  );
  await waitForPhotoCompleted(request, graceTok, photoId);
  const henryTok = await apiSignUp(request, {
    username: henryUsername,
    email: `${henryUsername}@example.com`,
    pw: `${suffix}-henry-pw`,
  });
  await apiReportPhoto(request, henryTok, photoId, "Violence");

  // Step 1: the admin signs in.
  const admin = adminCredentials();
  await signInViaForm(page, admin.email, admin.password);

  // Tell this test's own queue entry apart from any other already in a shared database
  // by its own report's creation time, read as this same admin.
  const adminTok = await apiLogin(request, admin.email, admin.password);
  const queueBefore = await apiGetQueue(request, adminTok);
  const photoEntry = queueBefore.find((item) => item.photoId === photoId);
  if (!photoEntry) throw new Error(`no queue entry found for photo ${photoId}`);

  // Step 2: open the Moderation queue screen. The reported photo is shown with reason
  // "Violence".
  await openModerationQueue(page);
  const item = await expectQueueEntry(page, photoEntry.createdAt, "Violence", 1);

  // Step 3: select the remove action on this reported item. It shows an inline
  // confirmation prompt ("Remove this photo for everyone?", confirmed by walking this
  // screen), not wrapped in its own dialog role, with its own "Yes, remove it" button.
  await item.getByRole("button", { name: /remove/i }).click();
  const confirmPrompt = page.getByText(/remove this (photo|comment) for everyone\?/i);
  await expect(confirmPrompt).toBeVisible();
  await page.getByRole("button", { name: /yes,?\s*remove/i }).click();

  // A confirmation shows that the content was removed. Several aria-live regions exist
  // on this page (its toast convention, mirroring frontend/e2e/us015-reports.spec.ts's
  // own toast), so the one actually carrying this message is matched by its own text.
  const confirmation = page.locator('[aria-live="polite"]').filter({ hasText: /removed/i });
  await expect(confirmation).toBeVisible();

  // Step 4: open Grace's profile and view her photo grid. The removed photo no longer
  // appears in it.
  await viewProfile(page, graceUsername);
  await expect(page.getByText(photoCaption)).toHaveCount(0);

  // Step 5: reopen the Moderation queue screen. The report no longer appears in the
  // list.
  await openModerationQueue(page);
  await expect(queueItemByCreatedAt(page, photoEntry.createdAt)).toHaveCount(0);
});
