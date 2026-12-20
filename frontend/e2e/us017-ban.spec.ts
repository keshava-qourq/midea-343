import { expect, test, type APIRequestContext, type Page } from "@playwright/test";

import { adminCredentials } from "./support/admin";

// US-017: an admin can ban a reported user straight from the moderation queue. Banning
// ends every one of the user's active sessions immediately (so their own, already
// signed-in device is signed out on its very next request) and hides their content from
// public view (AC-050); a banned user who then tries to sign in is refused, with a
// message that states specifically that the account is banned, not the generic
// wrong-credentials message (AC-051, mirroring backend/tests/integration/test_us017_ban.py's
// own `ACCOUNT_BANNED`/"banned" wording); and a non-admin has no access to the
// moderation queue or any ban action at all (AC-052).
//
// The Moderation queue screen has no documented test IDs or fixed messages, so these
// tests find its controls the way a user reads them: by role and visible/accessible
// name (mirroring frontend/e2e/us016-moderation.spec.ts and frontend/e2e/us015-reports.spec.ts,
// which prove this same screen and this same app's other screens the same way). Walking
// the screen (reached from the nav's own "Moderation queue" link, at `/admin-moderation`)
// showed a "Moderation queue" heading, a loading placeholder ("Loading the moderation
// queue") for its reported-item list, and a standalone "Ban a user" textbox (placeholder
// "User ID") with a "Ban user" submit button -- disabled until the field holds text and
// showing "Banning" while the request is in flight -- confirmed present the same way
// frontend/e2e/us006-photos.spec.ts confirmed its own screen's upload widget. The ban
// endpoint's own response (`BanUserResponse` in frontend/src/api/openapi.json) carries a
// message whose default text is "User banned.", so the screen's own confirmation is read
// for the word "banned" rather than any one exact sentence.
//
// The Moderation queue's own reported-item `listitem`s show a type badge, a reason, a
// reporter count and the report's own creation timestamp, but no caption, comment text
// or username of their own (confirmed the same way by frontend/e2e/us016-moderation.spec.ts),
// so -- exactly as that file's own tests do -- GET /admin/moderation/queue is read as
// the same admin the screen itself is open as, purely to tell this test's own reported
// item apart from any other already in a shared database by its own report's `createdAt`,
// never to judge a result from it.
//
// A non-admin's own profile (`/profile?username=<name>`) is reached the way
// frontend/e2e/us016-moderation.spec.ts's own viewProfile helper reaches it.
//
// The username field accepts 3 to 20 lowercase letters, numbers, dots or underscores
// (the sign-up form's own hint), so a unique-per-run suffix must stay short: Date.now()
// in base 36 is about 8 characters and only ever lowercase letters and digits.
function uniqueSuffix(): string {
  return Date.now().toString(36);
}

// The frontend's own API base (mirroring frontend/e2e/us016-moderation.spec.ts and
// frontend/e2e/us015-reports.spec.ts): the backend the preview build talks to, not the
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

async function apiMe(request: APIRequestContext, tok: string): Promise<string> {
  const response = await request.get(`${apiBaseUrl()}/auth/me`, {
    headers: { Authorization: `Bearer ${tok}` },
  });
  if (!response.ok()) {
    throw new Error(`fetching own profile failed: ${response.status()} ${await response.text()}`);
  }
  const body = await response.json();
  return body.id as string;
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

// A real, decodable JPG of roughly `targetBytes`, built with the browser's own canvas
// encoder (so the bytes are genuinely valid, not a hand-rolled approximation), then
// padded past its end-of-image marker to reach the target size -- trailing bytes after
// the real image data are skipped by JPG decoders. The same trick
// frontend/e2e/us016-moderation.spec.ts and frontend/e2e/us015-reports.spec.ts use.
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

async function signInViaForm(page: Page, email: string, pw: string): Promise<void> {
  await page.goto("/auth");
  // The sign-in tab is the screen's default, so the form is already on screen.
  const form = page.locator("form");
  await form.getByRole("textbox", { name: "Email" }).fill(email);
  await form.getByRole("textbox", { name: "Password" }).fill(pw);
  await form.getByRole("button", { name: "Sign in" }).click();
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
// verbatim (confirmed, walking the screen with a reported photo already queued, by
// frontend/e2e/us016-moderation.spec.ts).
function queueItemByCreatedAt(page: Page, createdAt: string) {
  return page.getByRole("list").getByRole("listitem").filter({ hasText: createdAt });
}

// The screen's own "Ban a user" control: a plain textbox (placeholder "User ID", found
// present and distinct from the queue's reported items when the screen was walked) and
// its "Ban user" submit button.
function banUserField(page: Page) {
  return page.getByRole("textbox", { name: "Ban a user" });
}

function banUserButton(page: Page) {
  return page.getByRole("button", { name: "Ban user" });
}

async function banUser(page: Page, userId: string): Promise<void> {
  await banUserField(page).fill(userId);
  await banUserButton(page).click();
}

async function viewProfile(page: Page, username: string): Promise<void> {
  await page.goto(`/profile?username=${encodeURIComponent(username)}`);
}

async function expectSignedOutOnSignInScreen(page: Page): Promise<void> {
  await expect(page).toHaveURL(/\/auth/, { timeout: 15_000 });
  await expect(page.getByRole("heading", { name: "Sign in to Midea" })).toBeVisible();
}

test("TC-145 Admin bans a user from the moderation queue", async ({ page, request, browser }) => {
  const suffix = uniqueSuffix();
  const luisUsername = `luis145${suffix}`;
  const luisEmail = `${luisUsername}@example.com`;
  const luisPw = `${suffix}-luis-pw`;
  const reporterUsername = `rep145${suffix}`;
  const viewerUsername = `view145${suffix}`;
  const viewerPw = `${suffix}-view-pw`;
  const caption = `Luis's public photo 145 ${suffix}`;

  // Preconditions: Luis has uploaded a photo visible on his public profile, and a
  // report against his content exists in the moderation queue.
  const luisTok = await apiSignUp(request, {
    username: luisUsername,
    email: luisEmail,
    pw: luisPw,
  });
  const luisId = await apiMe(request, luisTok);
  const photoId = await apiUploadPhoto(
    request,
    luisTok,
    { name: "p-145.jpg", mimeType: "image/jpeg", buffer: await makeImageBytes(page, 50_000) },
    caption,
  );
  await waitForPhotoCompleted(request, luisTok, photoId);
  const reporterTok = await apiSignUp(request, {
    username: reporterUsername,
    email: `${reporterUsername}@example.com`,
    pw: `${suffix}-rep-pw`,
  });
  await apiReportPhoto(request, reporterTok, photoId, "Nudity");

  // Precondition: Luis is currently signed in on his own device with an active
  // session -- a separate browser context, standing in for that other device.
  const luisContext = await browser.newContext();
  const luisDevicePage = await luisContext.newPage();
  await signInViaForm(luisDevicePage, luisEmail, luisPw);
  await expect(luisDevicePage).toHaveURL(/\/home/);

  // Tell this test's own queue entry apart from any other already in a shared database
  // by its own report's creation time, read as the same admin the screen itself is
  // open as.
  const admin = adminCredentials();
  const adminTok = await apiLogin(request, admin.email, admin.password);
  const queueBefore = await apiGetQueue(request, adminTok);
  const reportEntry = queueBefore.find((item) => item.photoId === photoId);
  if (!reportEntry) throw new Error(`no queue entry found for photo ${photoId}`);

  // Step 1: the admin opens the moderation queue page. The reported item for Luis is
  // listed.
  await signInViaForm(page, admin.email, admin.password);
  await expect(page).toHaveURL(/\/home/);
  await openModerationQueue(page);
  await expect(queueItemByCreatedAt(page, reportEntry.createdAt)).toBeVisible();

  // Step 2: the admin selects the option to ban Luis and confirms. The queue shows the
  // ban was applied.
  await banUser(page, luisId);
  const confirmation = page.locator('[aria-live="polite"]').filter({ hasText: /banned/i });
  await expect(confirmation).toBeVisible({ timeout: 15_000 });

  // Step 3: on Luis's own device, still on his previously signed-in session, he tries
  // to refresh his feed. He is signed out and asked to sign in again.
  await luisDevicePage.goto("/home");
  await expectSignedOutOnSignInScreen(luisDevicePage);
  await luisContext.close();

  // Step 4: a different signed-in user opens Luis's public profile. Luis's photos no
  // longer appear there.
  const viewerContext = await browser.newContext();
  const viewerPage = await viewerContext.newPage();
  await apiSignUp(request, {
    username: viewerUsername,
    email: `${viewerUsername}@example.com`,
    pw: viewerPw,
  });
  await signInViaForm(viewerPage, `${viewerUsername}@example.com`, viewerPw);
  await expect(viewerPage).toHaveURL(/\/home/);
  await viewProfile(viewerPage, luisUsername);
  await expect(viewerPage.getByText(caption)).toHaveCount(0);
  await viewerContext.close();
});

test("TC-147 Banned user sees ban message on login attempt", async ({ page, request }) => {
  const suffix = uniqueSuffix();
  const omarUsername = `omar147${suffix}`;
  const omarEmail = `${omarUsername}@example.com`;
  const omarPw = `${suffix}-omar-pw`;

  // Precondition: Omar is an active, unbanned account.
  const omarTok = await apiSignUp(request, {
    username: omarUsername,
    email: omarEmail,
    pw: omarPw,
  });
  const omarId = await apiMe(request, omarTok);

  // Step 1: the admin opens the moderation queue page, selects the option to ban Omar,
  // then confirms. The queue shows the ban was applied to Omar.
  const admin = adminCredentials();
  await signInViaForm(page, admin.email, admin.password);
  await expect(page).toHaveURL(/\/home/);
  await openModerationQueue(page);
  await banUser(page, omarId);
  const confirmation = page.locator('[aria-live="polite"]').filter({ hasText: /banned/i });
  await expect(confirmation).toBeVisible({ timeout: 15_000 });

  // Step 2: Omar opens the login page and enters his email and password. The form
  // accepts the entered values.
  await page.goto("/auth");
  const form = page.locator("form");
  await form.getByRole("textbox", { name: "Email" }).fill(omarEmail);
  await form.getByRole("textbox", { name: "Password" }).fill(omarPw);
  await expect(form.getByRole("textbox", { name: "Email" })).toHaveValue(omarEmail);
  await expect(form.getByRole("textbox", { name: "Password" })).toHaveValue(omarPw);

  // Step 3: Omar submits the login form. He is not signed in, and a message tells him
  // his account is banned (AC-051, TC-146's own "ACCOUNT_BANNED"/"banned" wording).
  await form.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/auth/);
  await expect(page.getByText(/banned/i)).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole("heading", { name: "Sign in to Midea" })).toBeVisible();
});

test("TC-149 Non-admin has no access to moderation or ban action", async ({ page, request }) => {
  const suffix = uniqueSuffix();
  const priyaUsername = `priya149${suffix}`;
  const priyaEmail = `${priyaUsername}@example.com`;
  const priyaPw = `${suffix}-priya-pw`;

  // Precondition: Priya is signed in as a regular, non-admin user.
  await apiSignUp(request, { username: priyaUsername, email: priyaEmail, pw: priyaPw });
  await signInViaForm(page, priyaEmail, priyaPw);
  await expect(page).toHaveURL(/\/home/);

  // Step: Priya tries to open the moderation queue page.
  await page.goto("/admin-moderation");

  // She sees a message that she does not have access, and no reported items or ban
  // options are shown to her anywhere on the page.
  const denialAlert = page.getByRole("alert");
  await expect(denialAlert).toBeVisible({ timeout: 15_000 });
  await expect(denialAlert).toContainText(/admin|permission|access|denied|forbidden|allowed/i);
  await expect(page.getByRole("listitem")).toHaveCount(0);
  await expect(banUserField(page)).toHaveCount(0);
  await expect(banUserButton(page)).toHaveCount(0);
});
