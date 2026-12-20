import { expect, test, type APIRequestContext, type Locator, type Page } from "@playwright/test";

// US-014: a user is notified in-app when someone follows them, likes one of their
// photos, or comments on one of their photos (AC-042), never for an action a user takes
// on their own content (AC-044); the notifications list shows newest first and each
// entry is marked as read once the list has been retrieved (AC-043).
//
// The Home screen has no documented test IDs or fixed messages, so these tests find its
// notifications tray the way a user reads it: a toggle button named "Notifications"
// (frontend/src/screens/Home.tsx) opens a role="dialog" also named "Notifications",
// confirmed present before writing these tests. Inside it, each notification is a list
// item holding the actor's "@username" and a plain-English action phrase ("started
// following you" / "liked your photo" / "commented on your photo"), with an unread one
// also carrying the literal suffix " · new" that a read one no longer shows -- the exact
// wording this story's own unit tests (frontend/src/screens/Home.test.tsx) assert on.
// Another user's profile is reached at `/profile?username=<name>` and the photo page at
// `/photo-detail?id=<photo id>` (mirroring frontend/e2e/us008-follow.spec.ts and
// frontend/e2e/us010-likes.spec.ts, which prove the Follow and Like controls on those
// same screens).
//
// The Home screen fetches GET /notifications exactly once, when the page itself first
// mounts (not again just from opening or closing the tray, which only toggles whether
// the already-fetched list is shown) -- so for TC-124, which depends on a *second*
// retrieval marking everything read, "reopening the notifications list" is reloading the
// page (a fresh mount, hence a fresh GET) and opening the tray again, the same way
// frontend/e2e/us011-comments.spec.ts and frontend/e2e/us010-likes.spec.ts use
// page.reload() to prove a state persists past a fresh load rather than only in memory.
//
// Each test makes its own fresh accounts and its own fresh photo, so the shared staging
// database never affects the outcome.
//
// The username field accepts 3 to 20 lowercase letters, numbers, dots or underscores (the
// sign-up form's own hint), so a unique-per-run suffix must stay short: Date.now() in
// base 36 is about 8 characters and only ever lowercase letters and digits.
function uniqueSuffix(): string {
  return Date.now().toString(36);
}

// The frontend's own API base (mirroring frontend/e2e/us008-follow.spec.ts,
// frontend/e2e/us010-likes.spec.ts and frontend/e2e/us011-comments.spec.ts): the backend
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
// frontend/e2e/us008-follow.spec.ts, frontend/e2e/us010-likes.spec.ts and
// frontend/e2e/us011-comments.spec.ts).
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

// Follows `targetUsername` straight through the API, used only to set up a precondition
// (an already-existing follow notification) before the browser opens the page: mirrors
// frontend/e2e/us008-follow.spec.ts's own apiFollow, used there for the same reason.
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

// Likes `photoId` straight through the API, used only to set up a precondition (an
// already-existing like notification): mirrors frontend/e2e/us010-likes.spec.ts's own
// apiLike, used there for the same reason.
async function apiLike(request: APIRequestContext, tok: string, photoId: string): Promise<void> {
  const response = await request.post(
    `${apiBaseUrl()}/photos/${encodeURIComponent(photoId)}/like`,
    { headers: { Authorization: `Bearer ${tok}` } },
  );
  if (!response.ok()) {
    throw new Error(`like failed: ${response.status()} ${await response.text()}`);
  }
}

// Posts a comment straight through the API, used only to set up a precondition (an
// already-existing comment notification): mirrors frontend/e2e/us011-comments.spec.ts's
// own apiPostComment, used there for the same reason.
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
// frontend/e2e/us008-follow.spec.ts, frontend/e2e/us010-likes.spec.ts and
// frontend/e2e/us011-comments.spec.ts use.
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

async function viewProfile(page: Page, username: string): Promise<void> {
  await page.goto(`/profile?username=${encodeURIComponent(username)}`);
  await expect(page.getByRole("img", { name: username })).toBeVisible();
}

function mainRegion(page: Page): Locator {
  return page.getByRole("main");
}

// The Like control: a single button on the Photo screen whose accessible name is
// "Like <count>" when unliked or "Liked <count>" when liked (mirroring
// frontend/e2e/us010-likes.spec.ts's own likeControl).
function likeControl(page: Page): Locator {
  return page.getByRole("button", { name: /^liked?\s+\d+$/i });
}

// The comment composer's own text input and submit control (mirroring
// frontend/e2e/us011-comments.spec.ts's own commentField/commentSubmitButton).
function commentField(page: Page): Locator {
  return mainRegion(page).getByRole("textbox", { name: "Add a comment" });
}

function commentSubmitButton(page: Page): Locator {
  return mainRegion(page).getByRole("button", { name: "Post comment" });
}

// The notifications tray's own toggle button (named "Notifications", carrying an unread
// count alongside it) and the dialog it opens (role="dialog", also named
// "Notifications"), confirmed present on the Home screen before writing these tests.
function notificationsToggle(page: Page): Locator {
  return page.getByRole("button", { name: /Notifications/ });
}

function notificationsDialog(page: Page): Locator {
  return page.getByRole("dialog", { name: "Notifications" });
}

async function openNotificationsTray(page: Page): Promise<Locator> {
  await notificationsToggle(page).click();
  const dialog = notificationsDialog(page);
  await expect(dialog).toBeVisible();
  return dialog;
}

async function closeNotificationsTray(page: Page): Promise<void> {
  await page.getByRole("button", { name: "Close notifications" }).click();
  await expect(notificationsDialog(page)).toHaveCount(0);
}

// One notification entry within the tray: the list item holding this actor's
// "@username" (frontend/src/screens/Home.tsx renders one <li> per notification).
function notificationEntryFor(dialog: Locator, username: string): Locator {
  return dialog.locator("li").filter({ hasText: `@${username}` });
}

test("TC-122 User receives notifications for follow, like and comment from other users", async ({
  page,
  request,
}) => {
  const suffix = uniqueSuffix();
  const bobUsername = `bob${suffix}`;
  const bobPw = `${suffix}-bob-pw`;
  const aliceUsername = `alice${suffix}`;
  const alicePw = `${suffix}-alice-pw`;
  const carolUsername = `carol${suffix}`;
  const carolPw = `${suffix}-carol-pw`;
  const daveUsername = `dave${suffix}`;
  const davePw = `${suffix}-dave-pw`;
  const caption = `Bob's photo ${suffix}`;
  const commentText = "Nice photo!";

  // Preconditions: Bob is a registered user with photo photo-B500 on his profile; Alice,
  // Carol and Dave are registered users.
  const bobTok = await apiSignUp(request, {
    username: bobUsername,
    email: `${bobUsername}@example.com`,
    pw: bobPw,
  });
  const photoId = await apiUploadPhoto(
    request,
    bobTok,
    { name: "photo-B500.jpg", mimeType: "image/jpeg", buffer: await makeImageBytes(page, 50_000) },
    caption,
  );
  await waitForPhotoCompleted(request, bobTok, photoId);
  await apiSignUp(request, {
    username: aliceUsername,
    email: `${aliceUsername}@example.com`,
    pw: alicePw,
  });
  await apiSignUp(request, {
    username: carolUsername,
    email: `${carolUsername}@example.com`,
    pw: carolPw,
  });
  await apiSignUp(request, {
    username: daveUsername,
    email: `${daveUsername}@example.com`,
    pw: davePw,
  });

  // Step 1: sign in as Alice and follow Bob's profile. Alice's profile shows she now
  // follows Bob.
  await signInViaForm(page, `${aliceUsername}@example.com`, alicePw);
  await viewProfile(page, bobUsername);
  await page.getByRole("button", { name: "Follow", exact: true }).click();
  await expect(page.getByRole("button", { name: "Following" })).toBeVisible();

  // Step 2: sign in as Carol and like Bob's photo photo-B500. The like count increases.
  await signInViaForm(page, `${carolUsername}@example.com`, carolPw);
  await openPhotoDetail(page, photoId);
  await likeControl(page).click();
  await expect(likeControl(page)).toHaveText(/^liked\s+1$/i);

  // Step 3: sign in as Dave and comment on Bob's photo photo-B500. The comment appears
  // on the photo.
  await signInViaForm(page, `${daveUsername}@example.com`, davePw);
  await openPhotoDetail(page, photoId);
  await commentField(page).fill(commentText);
  await commentSubmitButton(page).click();
  await expect(mainRegion(page).getByText(commentText)).toBeVisible();

  // Step 4: sign in as Bob and open his notifications list. Bob sees three
  // notifications: Alice followed him, Carol liked his photo, and Dave commented on his
  // photo, each clearly identifying the actor and the action taken.
  await signInViaForm(page, `${bobUsername}@example.com`, bobPw);
  const dialog = await openNotificationsTray(page);

  const followEntry = notificationEntryFor(dialog, aliceUsername);
  await expect(followEntry).toBeVisible();
  await expect(followEntry).toContainText("started following you");

  const likeEntry = notificationEntryFor(dialog, carolUsername);
  await expect(likeEntry).toBeVisible();
  await expect(likeEntry).toContainText("liked your photo");

  const commentEntry = notificationEntryFor(dialog, daveUsername);
  await expect(commentEntry).toBeVisible();
  await expect(commentEntry).toContainText("commented on your photo");
});

test("TC-124 User views notifications newest first and they become marked as read", async ({
  page,
  request,
}) => {
  const suffix = uniqueSuffix();
  const bobUsername = `bob${suffix}`;
  const bobPw = `${suffix}-bob-pw`;
  const aliceUsername = `alice${suffix}`;
  const carolUsername = `carol${suffix}`;
  const daveUsername = `dave${suffix}`;
  const caption = `Bob's photo ${suffix}`;

  // Precondition: Bob has three unread notifications -- a follow from Alice, then a
  // like from Carol, then a comment from Dave, made in that order so the follow is the
  // oldest and the comment is the newest.
  const bobTok = await apiSignUp(request, {
    username: bobUsername,
    email: `${bobUsername}@example.com`,
    pw: bobPw,
  });
  const photoId = await apiUploadPhoto(
    request,
    bobTok,
    { name: "photo-B500.jpg", mimeType: "image/jpeg", buffer: await makeImageBytes(page, 50_000) },
    caption,
  );
  await waitForPhotoCompleted(request, bobTok, photoId);

  const aliceTok = await apiSignUp(request, {
    username: aliceUsername,
    email: `${aliceUsername}@example.com`,
    pw: `${suffix}-alice-pw`,
  });
  await apiFollow(request, aliceTok, bobUsername);

  const carolTok = await apiSignUp(request, {
    username: carolUsername,
    email: `${carolUsername}@example.com`,
    pw: `${suffix}-carol-pw`,
  });
  await apiLike(request, carolTok, photoId);

  const daveTok = await apiSignUp(request, {
    username: daveUsername,
    email: `${daveUsername}@example.com`,
    pw: `${suffix}-dave-pw`,
  });
  await apiPostComment(request, daveTok, photoId, "Nice photo!");

  // Step 1: sign in as Bob and open his notifications list. Bob sees Dave's comment at
  // the top, then Carol's like, then Alice's follow, each shown as unread.
  await signInViaForm(page, `${bobUsername}@example.com`, bobPw);
  const firstDialog = await openNotificationsTray(page);

  const firstTexts = await firstDialog.locator("li").allTextContents();
  const firstDaveIndex = firstTexts.findIndex((text) => text.includes(`@${daveUsername}`));
  const firstCarolIndex = firstTexts.findIndex((text) => text.includes(`@${carolUsername}`));
  const firstAliceIndex = firstTexts.findIndex((text) => text.includes(`@${aliceUsername}`));
  expect(
    firstDaveIndex,
    `expected Dave's notification among ${JSON.stringify(firstTexts)}`,
  ).toBeGreaterThanOrEqual(0);
  expect(
    firstCarolIndex,
    `expected Carol's notification among ${JSON.stringify(firstTexts)}`,
  ).toBeGreaterThanOrEqual(0);
  expect(
    firstAliceIndex,
    `expected Alice's notification among ${JSON.stringify(firstTexts)}`,
  ).toBeGreaterThanOrEqual(0);
  expect(firstDaveIndex).toBeLessThan(firstCarolIndex);
  expect(firstCarolIndex).toBeLessThan(firstAliceIndex);

  for (const text of [
    firstTexts[firstDaveIndex],
    firstTexts[firstCarolIndex],
    firstTexts[firstAliceIndex],
  ]) {
    expect(text).toContain(" · new");
  }
  await expect(notificationsToggle(page)).toContainText("3 new");

  // Step 2: close the notifications list, then reopen it (a fresh retrieval, the same
  // way frontend/e2e/us010-likes.spec.ts and frontend/e2e/us011-comments.spec.ts prove a
  // state persists past a fresh load with page.reload()). All three notifications now
  // appear as read with no unread indicator.
  await closeNotificationsTray(page);
  await page.reload();
  const secondDialog = await openNotificationsTray(page);

  const secondTexts = await secondDialog.locator("li").allTextContents();
  const secondDaveIndex = secondTexts.findIndex((text) => text.includes(`@${daveUsername}`));
  const secondCarolIndex = secondTexts.findIndex((text) => text.includes(`@${carolUsername}`));
  const secondAliceIndex = secondTexts.findIndex((text) => text.includes(`@${aliceUsername}`));
  expect(
    secondDaveIndex,
    `expected Dave's notification among ${JSON.stringify(secondTexts)}`,
  ).toBeGreaterThanOrEqual(0);
  expect(
    secondCarolIndex,
    `expected Carol's notification among ${JSON.stringify(secondTexts)}`,
  ).toBeGreaterThanOrEqual(0);
  expect(
    secondAliceIndex,
    `expected Alice's notification among ${JSON.stringify(secondTexts)}`,
  ).toBeGreaterThanOrEqual(0);
  expect(secondDaveIndex).toBeLessThan(secondCarolIndex);
  expect(secondCarolIndex).toBeLessThan(secondAliceIndex);

  for (const text of [
    secondTexts[secondDaveIndex],
    secondTexts[secondCarolIndex],
    secondTexts[secondAliceIndex],
  ]) {
    expect(text).not.toContain(" · new");
  }
  await expect(notificationsToggle(page)).toContainText("0");
});

test("TC-127 User sees no self-notifications after acting on own content", async ({
  page,
  request,
}) => {
  const suffix = uniqueSuffix();
  const carolUsername = `carol${suffix}`;
  const carolPw = `${suffix}-carol-pw`;
  const caption = `Carol's own photo ${suffix}`;
  const commentText = "Love this one!";

  // Precondition: Carol owns photo photo-C9001 and has no existing notifications (a
  // fresh account always starts with none).
  const carolTok = await apiSignUp(request, {
    username: carolUsername,
    email: `${carolUsername}@example.com`,
    pw: carolPw,
  });
  const photoId = await apiUploadPhoto(
    request,
    carolTok,
    { name: "photo-C9001.jpg", mimeType: "image/jpeg", buffer: await makeImageBytes(page, 50_000) },
    caption,
  );
  await waitForPhotoCompleted(request, carolTok, photoId);

  await signInViaForm(page, `${carolUsername}@example.com`, carolPw);
  await expect(notificationsToggle(page)).toContainText("0");

  // Step 1: Carol likes her own photo photo-C9001. The like count shows 1, and back on
  // the Home screen no notification badge appears for herself (the toggle button, the
  // only place the badge is shown, only lives on the Home screen).
  await openPhotoDetail(page, photoId);
  await likeControl(page).click();
  await expect(likeControl(page)).toHaveText(/^liked\s+1$/i);
  await page.goto("/home");
  await expect(notificationsToggle(page)).toContainText("0");

  // Step 2: Carol comments on her own photo photo-C9001. The comment appears on the
  // photo, and back on the Home screen again no notification badge appears for herself.
  await openPhotoDetail(page, photoId);
  await commentField(page).fill(commentText);
  await commentSubmitButton(page).click();
  await expect(mainRegion(page).getByText(commentText)).toBeVisible();
  await page.goto("/home");
  await expect(notificationsToggle(page)).toContainText("0");

  // Step 3: Carol opens her notifications list. No notification about her own like or
  // comment is shown.
  const dialog = await openNotificationsTray(page);
  await expect(dialog.getByText("No notifications yet.")).toBeVisible();
  await expect(notificationEntryFor(dialog, carolUsername)).toHaveCount(0);
});
