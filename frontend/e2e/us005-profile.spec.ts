import { randomUUID } from "node:crypto";

import { expect, test, type APIRequestContext, type Page } from "@playwright/test";

// US-005: view any user's public profile (avatar, bio, follower/following counts, AC-016)
// and their photo grid, newest first, with an empty-state message in place of the grid
// when the owner has no photos (AC-017); the profile additionally offers an edit-profile
// control and a delete control on each thumbnail only when the viewer is the profile's
// own owner (AC-018).
//
// The Profile screen has no documented test IDs or fixed messages, so these tests find
// its controls the way a user reads them: by role and visible/accessible name (mirroring
// frontend/e2e/us004-profile.spec.ts and frontend/e2e/us006-photos.spec.ts, which prove
// the same screen's own-profile editing and upload sides). Walking the screen's source
// confirmed: another user's profile is reached at `/profile?username=<name>` (Explore's
// "open the profile of ..." links and the nav's own "Profile" link both land on the same
// `/profile` route, the former with that query string); the read view always shows a
// heading "About you" with the avatar (an `img` whose accessible name is the viewed
// account's own username, as in us004-profile.spec.ts), the bio text, and "Photos" /
// "Followers" / "Following" counts; a profile that fails to load shows the API's own
// "This user does not exist." message in place of that view; an owner with no photos
// sees "@<username> has not posted a photo yet." where the grid would be; and the
// "Edit profile" button plus a "Delete" action on each thumbnail appear only when
// `canEditProfile` / `canDeletePhotos` is true, i.e. only on the signed-in viewer's own
// profile.
//
// TC-049's precondition calls for bob77 having exactly 10 followers and 4 following.
// Unlike the sprint's integration suite (backend/tests/integration/test_us005_profile.py,
// written before US-008 existed, whose RISK note says no such endpoint existed yet),
// `POST /users/{username}/follow` is live by release, so this suite seeds those exact
// counts for real through that endpoint rather than writing around the gap.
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

async function signIn(page: Page, options: { email: string; pw: string }): Promise<void> {
  await page.goto("/auth");
  // The sign-in tab is the screen's default, so the form is already on screen.
  const form = page.locator("form");
  await form.getByRole("textbox", { name: "Email" }).fill(options.email);
  await form.getByRole("textbox", { name: "Password" }).fill(options.pw);
  await form.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/home/);
}

async function viewProfile(page: Page, username: string): Promise<void> {
  await page.goto(`/profile?username=${encodeURIComponent(username)}`);
}

// The frontend's own API base (frontend/src/lib/api.ts): the backend the preview build
// talks to, not the Vite preview server's own origin (Playwright's `baseURL`) which the
// `request` fixture otherwise defaults to and which has no route for these paths.
function apiBaseUrl(): string {
  return (process.env.VITE_API_BASE_URL ?? "http://localhost:8000").replace(/\/+$/, "");
}

// A real, decodable JPG of roughly `targetBytes`, built with the browser's own canvas
// encoder (so the bytes are genuinely valid, not a hand-rolled approximation), then
// padded past its end-of-image marker to reach the target size -- trailing bytes after
// the real image data are skipped by JPG decoders. The same trick
// frontend/e2e/us004-profile.spec.ts and frontend/e2e/us006-photos.spec.ts use.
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

async function apiSetBio(request: APIRequestContext, tok: string, bio: string): Promise<void> {
  const response = await request.patch(`${apiBaseUrl()}/me/profile`, {
    headers: { Authorization: `Bearer ${tok}` },
    data: { bio },
  });
  if (!response.ok()) {
    throw new Error(`setting bio failed: ${response.status()} ${await response.text()}`);
  }
}

async function apiSetAvatar(
  request: APIRequestContext,
  tok: string,
  file: UploadFile,
): Promise<void> {
  const response = await request.post(`${apiBaseUrl()}/me/avatar`, {
    headers: { Authorization: `Bearer ${tok}` },
    multipart: { file },
  });
  if (!response.ok()) {
    throw new Error(`setting avatar failed: ${response.status()} ${await response.text()}`);
  }
}

async function apiUploadPhoto(
  request: APIRequestContext,
  tok: string,
  file: UploadFile,
  caption: string,
): Promise<void> {
  const response = await request.post(`${apiBaseUrl()}/photos`, {
    headers: { Authorization: `Bearer ${tok}` },
    multipart: { file, caption },
  });
  if (!response.ok()) {
    throw new Error(`uploading photo failed: ${response.status()} ${await response.text()}`);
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

test("TC-049 Viewer opens a profile with photos and sees the grid newest first", async ({
  page,
  request,
}) => {
  const suffix = uniqueSuffix();
  const bobUsername = `bob77${suffix}`;
  const bobEmail = `${bobUsername}@example.com`;

  const bobTok = await apiSignUp(request, {
    username: bobUsername,
    email: bobEmail,
    pw: randomUUID(),
  });
  await apiSetBio(request, bobTok, "Coffee and code");
  const avatarBytes = await makeImageBytes(page, 20_000);
  await apiSetAvatar(request, bobTok, {
    name: "avatar-bob77.jpg",
    mimeType: "image/jpeg",
    buffer: avatarBytes,
  });

  const caption1 = `photo1 ${suffix}`;
  const caption2 = `photo2 ${suffix}`;
  const caption3 = `photo3 ${suffix}`;
  const photoBytes = await makeImageBytes(page, 20_000);
  await apiUploadPhoto(
    request,
    bobTok,
    { name: "photo1.jpg", mimeType: "image/jpeg", buffer: photoBytes },
    caption1,
  );
  await apiUploadPhoto(
    request,
    bobTok,
    { name: "photo2.jpg", mimeType: "image/jpeg", buffer: photoBytes },
    caption2,
  );
  await apiUploadPhoto(
    request,
    bobTok,
    { name: "photo3.jpg", mimeType: "image/jpeg", buffer: photoBytes },
    caption3,
  );

  // Precondition: bob77 has 10 followers and follows 4 others (seeded through
  // POST /users/{username}/follow, live since US-008).
  const followerUsernames = Array.from({ length: 10 }, (_, i) => `bobflw${i}${suffix}`);
  const followerTokens = await Promise.all(
    followerUsernames.map((uname) =>
      apiSignUp(request, { username: uname, email: `${uname}@example.com`, pw: randomUUID() }),
    ),
  );
  await Promise.all(followerTokens.map((tok) => apiFollow(request, tok, bobUsername)));

  const followeeUsernames = Array.from({ length: 4 }, (_, i) => `bobfol${i}${suffix}`);
  await Promise.all(
    followeeUsernames.map((uname) =>
      apiSignUp(request, { username: uname, email: `${uname}@example.com`, pw: randomUUID() }),
    ),
  );
  await Promise.all(followeeUsernames.map((uname) => apiFollow(request, bobTok, uname)));

  const aliceUsername = `alice${suffix}`;
  await signUpAndReachHome(page, {
    username: aliceUsername,
    email: `${aliceUsername}@example.com`,
    pw: randomUUID(),
  });

  await viewProfile(page, bobUsername);

  // The profile page loads showing bob77's avatar, bio, follower count 10 and
  // following count 4.
  await expect(page.getByRole("img", { name: bobUsername })).toBeVisible();
  await expect(page.getByText("Coffee and code")).toBeVisible();
  await expect(page.getByText("Followers")).toBeVisible();
  await expect(page.getByText("10", { exact: true })).toBeVisible();
  await expect(page.getByText("Following")).toBeVisible();
  await expect(page.getByText("4", { exact: true })).toBeVisible();

  // The grid shows the 3 thumbnails ordered newest first: photo3, photo2, photo1 --
  // checked by each caption's position in the page's own rendered text, which follows
  // DOM order regardless of the grid's visual column layout.
  const bodyText = await page.locator("body").innerText();
  const index3 = bodyText.indexOf(caption3);
  const index2 = bodyText.indexOf(caption2);
  const index1 = bodyText.indexOf(caption1);
  expect(index3, "photo3's caption should be on the page").toBeGreaterThanOrEqual(0);
  expect(index2, "photo2 should render after photo3").toBeGreaterThan(index3);
  expect(index1, "photo1 should render after photo2").toBeGreaterThan(index2);
});

test("TC-051 Viewer tries to open a profile for a username that does not exist", async ({
  page,
}) => {
  const suffix = uniqueSuffix();
  const aliceUsername = `alice${suffix}`;

  await signUpAndReachHome(page, {
    username: aliceUsername,
    email: `${aliceUsername}@example.com`,
    pw: randomUUID(),
  });

  await viewProfile(page, "nonexistentuser404");

  // A message states the requested user cannot be found, and no profile content (the
  // avatar/bio/counts read view) is displayed.
  await expect(page.getByText("This user does not exist.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "About you" })).toHaveCount(0);
});

test("TC-053 Viewer opens a profile with no photos and sees the empty-state message", async ({
  page,
  request,
}) => {
  const suffix = uniqueSuffix();
  const newUserUsername = `newuser99${suffix}`;
  const newUserEmail = `${newUserUsername}@example.com`;

  const newUserTok = await apiSignUp(request, {
    username: newUserUsername,
    email: newUserEmail,
    pw: randomUUID(),
  });
  await apiSetBio(request, newUserTok, "Just joined!");
  const avatarBytes = await makeImageBytes(page, 20_000);
  await apiSetAvatar(request, newUserTok, {
    name: "avatar-newuser99.jpg",
    mimeType: "image/jpeg",
    buffer: avatarBytes,
  });

  const aliceUsername = `alice${suffix}`;
  await signUpAndReachHome(page, {
    username: aliceUsername,
    email: `${aliceUsername}@example.com`,
    pw: randomUUID(),
  });

  await viewProfile(page, newUserUsername);

  // The profile page loads showing the avatar and bio.
  await expect(page.getByRole("img", { name: newUserUsername })).toBeVisible();
  await expect(page.getByText("Just joined!")).toBeVisible();

  // An empty-state message appears in place of the grid, naming this profile.
  await expect(page.getByText(`@${newUserUsername} has not posted a photo yet.`)).toBeVisible();
});

test("TC-055 User sees edit and delete controls on their own profile", async ({
  page,
  request,
}) => {
  const suffix = uniqueSuffix();
  const carlaUsername = `carla${suffix}`;
  const carlaEmail = `${carlaUsername}@example.com`;
  const carlaPw = randomUUID();

  const carlaTok = await apiSignUp(request, {
    username: carlaUsername,
    email: carlaEmail,
    pw: carlaPw,
  });
  await apiSetBio(request, carlaTok, "Photographer");
  const avatarBytes = await makeImageBytes(page, 20_000);
  await apiSetAvatar(request, carlaTok, {
    name: "avatar-carla.jpg",
    mimeType: "image/jpeg",
    buffer: avatarBytes,
  });
  const photoBytes = await makeImageBytes(page, 20_000);
  const catCaption = `cat ${suffix}`;
  const dogCaption = `dog ${suffix}`;
  await apiUploadPhoto(
    request,
    carlaTok,
    { name: "cat.jpg", mimeType: "image/jpeg", buffer: photoBytes },
    catCaption,
  );
  await apiUploadPhoto(
    request,
    carlaTok,
    { name: "dog.jpg", mimeType: "image/jpeg", buffer: photoBytes },
    dogCaption,
  );

  // Carla, the profile's own owner, signs in and opens her own profile page.
  await signIn(page, { email: carlaEmail, pw: carlaPw });
  await viewProfile(page, carlaUsername);

  await expect(page.getByRole("img", { name: carlaUsername })).toBeVisible();
  await expect(page.getByText("Photographer")).toBeVisible();
  await expect(page.getByText("Followers")).toBeVisible();
  await expect(page.getByText("Following")).toBeVisible();

  // An edit-profile control is visible.
  await expect(page.getByRole("button", { name: "Edit profile" })).toBeVisible();

  // A delete control is visible on each of carla's own photo thumbnails (its
  // accessible name combines the action with the photo's own caption, confirmed by
  // walking this screen's test file: a `canDelete` thumbnail gets a button named
  // "Delete " + the photo's title).
  await expect(page.getByText(dogCaption)).toBeVisible();
  await expect(page.getByText(catCaption)).toBeVisible();
  await expect(page.getByRole("button", { name: `Delete ${dogCaption}` })).toBeVisible();
  await expect(page.getByRole("button", { name: `Delete ${catCaption}` })).toBeVisible();
});

test("TC-057 Non-owner viewing another user's profile does not see edit or delete controls", async ({
  page,
  request,
}) => {
  const suffix = uniqueSuffix();
  const carlaUsername = `carla${suffix}`;
  const carlaEmail = `${carlaUsername}@example.com`;

  const carlaTok = await apiSignUp(request, {
    username: carlaUsername,
    email: carlaEmail,
    pw: randomUUID(),
  });
  await apiSetBio(request, carlaTok, "Photographer");
  const avatarBytes = await makeImageBytes(page, 20_000);
  await apiSetAvatar(request, carlaTok, {
    name: "avatar-carla.jpg",
    mimeType: "image/jpeg",
    buffer: avatarBytes,
  });
  const photoBytes = await makeImageBytes(page, 20_000);
  const catCaption = `cat ${suffix}`;
  const dogCaption = `dog ${suffix}`;
  await apiUploadPhoto(
    request,
    carlaTok,
    { name: "cat.jpg", mimeType: "image/jpeg", buffer: photoBytes },
    catCaption,
  );
  await apiUploadPhoto(
    request,
    carlaTok,
    { name: "dog.jpg", mimeType: "image/jpeg", buffer: photoBytes },
    dogCaption,
  );

  const daveUsername = `dave${suffix}`;
  await signUpAndReachHome(page, {
    username: daveUsername,
    email: `${daveUsername}@example.com`,
    pw: randomUUID(),
  });

  await viewProfile(page, carlaUsername);

  await expect(page.getByRole("img", { name: carlaUsername })).toBeVisible();
  await expect(page.getByText("Photographer")).toBeVisible();
  await expect(page.getByText(dogCaption)).toBeVisible();
  await expect(page.getByText(catCaption)).toBeVisible();

  // No edit-profile control, and no delete control on any of carla's photos.
  await expect(page.getByRole("button", { name: "Edit profile" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: `Delete ${dogCaption}` })).toHaveCount(0);
  await expect(page.getByRole("button", { name: `Delete ${catCaption}` })).toHaveCount(0);
});
