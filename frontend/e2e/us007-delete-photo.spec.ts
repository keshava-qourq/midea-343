import { expect, test, type APIRequestContext, type Page } from "@playwright/test";

// US-007: the owner of a photo can delete it (AC-023): deletion removes the photo, its
// thumbnail, likes and comments, so it no longer appears in any profile grid, home feed,
// or the explore page. Anyone other than the owner gets no indication they may delete it
// (AC-024): `canDelete` on GET /photos/{id} is true only for the owner, and the Photo
// screen shows its "Delete photo" control only then (confirmed by walking
// frontend/src/screens/PhotoDetail.tsx: `photo.canDelete` gates the delete button, and a
// role="alertdialog" labelled "Confirm photo deletion" holds the same-named confirm
// button; deleting lands on a "Photo deleted" view with a "Back to your profile" button;
// a photo that cannot be loaded -- including one just deleted -- renders its load error
// in a role="alert", and nothing else from the ready view). The screen is reached at
// `/photo-detail?id=<id>` (the route Explore's own "open photo" links use, confirmed in
// frontend/src/screens/Explore.tsx and frontend/src/screens/PhotoDetail.test.tsx's own
// MemoryRouter setup).
//
// Likes and comments are seeded through the API as a second user (a follower, so the
// photo also appears in that user's own home feed) rather than through the Photo
// screen's own like/comment controls, since those controls are not this story's own
// concern and US-010/US-011 already prove them. Captions are shown as plain text on the
// Profile grid, the home feed and the explore page alike (confirmed in
// frontend/src/screens/Home.tsx and frontend/src/screens/Explore.tsx), so a caption's
// presence or absence is read the same way on every one of those screens.
//
// The username field accepts 3 to 20 lowercase letters, numbers, dots or underscores
// (the sign-up form's own hint), so a unique-per-run suffix must stay short: Date.now()
// in base 36 is about 8 characters and only ever lowercase letters and digits.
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

async function signIn(page: Page, options: { email: string; pw: string }): Promise<void> {
  await page.goto("/auth");
  // The sign-in tab is the screen's default, so the form is already on screen.
  const form = page.locator("form");
  await form.getByRole("textbox", { name: "Email" }).fill(options.email);
  await form.getByRole("textbox", { name: "Password" }).fill(options.pw);
  await form.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/home/);
}

// The frontend's own API base (mirroring frontend/e2e/us005-profile.spec.ts): the
// backend the preview build talks to, not the Vite preview server's own origin
// (Playwright's `baseURL`) which the `request` fixture otherwise defaults to and which
// has no route for these paths.
function apiBaseUrl(): string {
  return (process.env.VITE_API_BASE_URL ?? "http://localhost:8000").replace(/\/+$/, "");
}

interface UploadFile {
  name: string;
  mimeType: string;
  buffer: Buffer;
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

async function apiLikePhoto(
  request: APIRequestContext,
  tok: string,
  photoId: string,
): Promise<void> {
  const response = await request.post(
    `${apiBaseUrl()}/photos/${encodeURIComponent(photoId)}/like`,
    {
      headers: { Authorization: `Bearer ${tok}` },
    },
  );
  if (!response.ok()) {
    throw new Error(`liking photo failed: ${response.status()} ${await response.text()}`);
  }
}

async function apiAddComment(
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
    throw new Error(`commenting failed: ${response.status()} ${await response.text()}`);
  }
}

// A real, decodable JPG of roughly `targetBytes`, built with the browser's own canvas
// encoder (so the bytes are genuinely valid, not a hand-rolled approximation), then
// padded past its end-of-image marker to reach the target size -- trailing bytes after
// the real image data are skipped by JPG decoders. The same trick
// frontend/e2e/us005-profile.spec.ts and frontend/e2e/us006-photos.spec.ts use.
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

async function openPhotoScreen(page: Page, photoId: string): Promise<void> {
  await page.goto(`/photo-detail?id=${encodeURIComponent(photoId)}`);
}

test("TC-035 Owner deletes own photo through the app", async ({ page, request, browser }) => {
  const suffix = uniqueSuffix();
  const aliceUsername = `alice${suffix}`;
  const aliceEmail = `${aliceUsername}@example.com`;
  const alicePw = `${suffix}-alice-pw`;
  const bobUsername = `bob${suffix}`;
  const bobEmail = `${bobUsername}@example.com`;
  const bobPw = `${suffix}-bob-pw`;
  const caption = `Sunset over the harbour ${suffix}`;
  const commentText = `Beautiful colors ${suffix}`;

  // Precondition: Alice owns a photo.
  const aliceTok = await apiSignUp(request, {
    username: aliceUsername,
    email: aliceEmail,
    pw: alicePw,
  });
  const photoBytes = await makeImageBytes(page, 50_000);
  const photoId = await apiUploadPhoto(
    request,
    aliceTok,
    { name: "p-1002.jpg", mimeType: "image/jpeg", buffer: photoBytes },
    caption,
  );
  await waitForPhotoCompleted(request, aliceTok, photoId);

  // Precondition: a follower of Alice's has liked and commented on the photo, so it also
  // appears in that follower's own home feed.
  const bobTok = await apiSignUp(request, { username: bobUsername, email: bobEmail, pw: bobPw });
  await apiFollow(request, bobTok, aliceUsername);
  await apiLikePhoto(request, bobTok, photoId);
  await apiAddComment(request, bobTok, photoId, commentText);

  // Step 1: Alice signs in.
  await signIn(page, { email: aliceEmail, pw: alicePw });

  // Step 2: Alice opens her own photo on the Photo screen.
  await openPhotoScreen(page, photoId);
  await expect(page.getByText(caption)).toBeVisible();
  const deleteButton = page.getByRole("button", { name: "Delete photo" });
  await expect(deleteButton).toBeVisible();
  // At least one like and one comment are shown: the like control reads "Like 1" since
  // Bob's like counts but Alice (the viewer) has not liked her own photo, and Bob's
  // comment text is rendered in the comment list.
  await expect(page.getByRole("button", { name: "Like 1" })).toBeVisible();
  await expect(page.getByText(commentText)).toBeVisible();

  // Step 3: choose delete and confirm the deletion.
  await deleteButton.click();
  const confirmDialog = page.getByRole("alertdialog", { name: "Confirm photo deletion" });
  await expect(confirmDialog).toBeVisible();
  await confirmDialog.getByRole("button", { name: "Delete photo" }).click();

  // The photo is removed and no longer displayed.
  await expect(page.getByText("Photo deleted")).toBeVisible();
  await expect(page.getByText(caption)).toHaveCount(0);

  // Step 4: try to open photo P-1002 again on the Photo screen.
  await openPhotoScreen(page, photoId);
  const notFoundAlert = page.getByRole("alert");
  await expect(notFoundAlert).toBeVisible();
  await expect(notFoundAlert).toContainText(/photo.*(does not exist|no longer available)/i);
  // No likes or comments are shown because the photo no longer exists.
  await expect(page.getByText(caption)).toHaveCount(0);
  await expect(page.getByText(commentText)).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Like 1" })).toHaveCount(0);

  // Step 5: Alice goes to her own profile. Photo P-1002 no longer appears in the grid.
  await page.getByRole("link", { name: "Profile" }).click();
  await expect(page.getByRole("heading", { name: "About you" })).toBeVisible();
  await expect(page.getByText(caption)).toHaveCount(0);

  // Step 6: the photo no longer appears in the home feed of Alice's follower Bob (a
  // separate, independent session, since the feed that showed it belonged to Bob, not
  // to Alice, whose own feed never held her own photos).
  const bobContext = await browser.newContext();
  const bobPage = await bobContext.newPage();
  await signIn(bobPage, { email: bobEmail, pw: bobPw });
  await expect(bobPage.getByText(caption)).toHaveCount(0);
  await bobContext.close();

  // Step 7: the photo no longer appears on the explore page.
  await page.getByRole("link", { name: "Explore & search" }).click();
  await expect(page.getByText(caption)).toHaveCount(0);
});

test("TC-037 No delete control shown on another user's photo", async ({ page, request }) => {
  const suffix = uniqueSuffix();
  const aliceUsername = `alice${suffix}`;
  const aliceEmail = `${aliceUsername}@example.com`;
  const alicePw = `${suffix}-alice-pw`;
  const bobUsername = `bob${suffix}`;
  const caption = `Mountain ridge trail ${suffix}`;

  // Precondition: Alice owns a photo that Bob does not.
  const aliceTok = await apiSignUp(request, {
    username: aliceUsername,
    email: aliceEmail,
    pw: alicePw,
  });
  const photoBytes = await makeImageBytes(page, 50_000);
  const photoId = await apiUploadPhoto(
    request,
    aliceTok,
    { name: "p-1004.jpg", mimeType: "image/jpeg", buffer: photoBytes },
    caption,
  );
  await waitForPhotoCompleted(request, aliceTok, photoId);

  // Step 1: Bob signs in.
  await signUpAndReachHome(page, {
    username: bobUsername,
    email: `${bobUsername}@example.com`,
    pw: `${suffix}-bob-pw`,
  });

  // Step 2: Bob opens Alice's photo on the Photo screen.
  await openPhotoScreen(page, photoId);

  // The photo is displayed with no delete control available to Bob.
  await expect(page.getByText(caption)).toBeVisible();
  await expect(page.getByRole("button", { name: "Delete photo" })).toHaveCount(0);
});
