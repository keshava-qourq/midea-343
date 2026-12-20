import { expect, test, type APIRequestContext, type Locator, type Page } from "@playwright/test";

// US-013: a signed-in user can browse recent public photos from everyone on the explore
// page, not only from the people they follow (AC-039); a photo already removed (by its
// owner's own deletion, or by moderation) never appears there (AC-040); and tapping a
// photo from that list opens it full-size with its caption, likes and comments (AC-041).
//
// The Explore & search screen has no documented test IDs or fixed messages, so these
// tests find its controls the way a user reads them: by role and visible/accessible
// name. Walking the screen (frontend/e2e/us012-search.spec.ts did this for the same
// screen's other tab) found a "Recent photos" tab, the screen's own default view, that
// reveals a region named "Recent public photos" holding a "Newest first" list of photo
// entries. Each entry is identified the way frontend/e2e/us009-feed.spec.ts's own
// feedEntry finds a sibling screen's own photo cards: the smallest element that holds
// both the photo's caption and its owner's username together, so a check never matches
// some other photo that merely shares one of the two.
//
// The Photo screen that opening an entry leads to is proved the same way
// frontend/e2e/us010-likes.spec.ts and frontend/e2e/us011-comments.spec.ts already prove
// it: its caption as plain visible text in the page's main region, its like control as a
// single button named "Like <count>" / "Liked <count>", and each comment as the smallest
// element holding both its text and its author's username together.
//
// Each test makes its own fresh accounts and its own fresh photo(s), so the shared
// staging database never affects the outcome; the case's own example names (Dana, Eli,
// Hana, Ivy, Nina, Oscar) are made fresh per run with a unique suffix, as
// frontend/e2e/us009-feed.spec.ts and frontend/e2e/us010-likes.spec.ts do for their own
// cases' example names. Captions are kept exactly as each case gives them (they are
// content a user reads, not an identifier), with the entry lookups scoped by the
// unique-per-run owner username alongside the caption so a same-captioned photo from an
// unrelated, concurrently running test can never be mistaken for this test's own.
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

// Deletes a photo straight through the API, used only to arrange the precondition of
// TC-116 (a photo its owner has already removed before the browsing user ever looks):
// the owner's own DELETE /photos/{id}, the only removal path the documented contract
// exposes (mirroring backend/tests/integration/test_us013_explore.py's own use of it as
// the reproducible proxy for "this photo has been removed").
async function apiDeletePhoto(
  request: APIRequestContext,
  tok: string,
  photoId: string,
): Promise<void> {
  const response = await request.delete(`${apiBaseUrl()}/photos/${encodeURIComponent(photoId)}`, {
    headers: { Authorization: `Bearer ${tok}` },
  });
  if (!response.ok()) {
    throw new Error(`deleting photo failed: ${response.status()} ${await response.text()}`);
  }
}

// Likes a photo straight through the API, used only to arrange TC-118's precondition (5
// likes already on the photo before Nina ever opens it): the test itself never exercises
// liking, only reads the resulting count (mirroring frontend/e2e/us010-likes.spec.ts's
// own apiLike, used the same way for its own preconditions).
async function apiLike(request: APIRequestContext, tok: string, photoId: string): Promise<void> {
  const response = await request.post(
    `${apiBaseUrl()}/photos/${encodeURIComponent(photoId)}/like`,
    { headers: { Authorization: `Bearer ${tok}` } },
  );
  if (!response.ok()) {
    throw new Error(`like failed: ${response.status()} ${await response.text()}`);
  }
}

// Posts a comment straight through the API, used only to arrange TC-118's precondition
// (Oscar's comment already on the photo before Nina ever opens it): mirroring
// frontend/e2e/us011-comments.spec.ts's own apiPostComment, used the same way for its
// own preconditions about a pre-existing comment.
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

// The "Recent public photos" region of the Explore & search screen: a "Newest first"
// list of photo entries. Reached from the nav's own "Explore & search" link, then its
// "Recent photos" tab (the screen's own default view, confirmed walking the screen
// before writing these tests; clicked explicitly here anyway, the way
// frontend/e2e/us012-search.spec.ts explicitly opens its own "Find people" tab, so the
// test never depends on which tab happens to be the default).
async function openRecentPhotos(page: Page): Promise<Locator> {
  await page.getByRole("link", { name: "Explore & search" }).click();
  await expect(page).toHaveURL(/\/explore/);
  await page.getByRole("button", { name: "Recent photos" }).click();
  return page.getByRole("region", { name: "Recent public photos" });
}

// One photo entry in the explore list: the smallest element, within the recent-photos
// region, that holds both this caption and this owner's username together (mirroring
// frontend/e2e/us009-feed.spec.ts's own feedEntry, which finds a sibling screen's photo
// cards the same way).
function explorePhotoEntry(region: Locator, caption: string, ownerUsername: string): Locator {
  return region
    .locator("article, li, div, section")
    .filter({ hasText: caption })
    .filter({ hasText: ownerUsername })
    .last();
}

function mainRegion(page: Page): Locator {
  return page.getByRole("main");
}

// The Like control on the Photo screen: a single button whose accessible name is
// "Like <count>" when unliked or "Liked <count>" when liked (confirmed reading
// frontend/e2e/us010-likes.spec.ts's own likeControl, which proves this same screen).
// Here only its count is read, regardless of whether the viewer (Nina) has liked the
// photo herself -- the case only asks that a like count of 5 is shown.
function likeControl(page: Page): Locator {
  return mainRegion(page).getByRole("button", { name: /^liked?\s+\d+$/i });
}

async function expectLikeCount(page: Page, count: number): Promise<void> {
  await expect(likeControl(page)).toHaveText(new RegExp(`^(Like|Liked)\\s+${count}$`, "i"));
}

// One comment entry on the Photo screen: the smallest element, within the page's main
// region, that holds both this comment's text and its author's username together
// (mirroring frontend/e2e/us011-comments.spec.ts's own commentEntry, which proves this
// same screen).
function commentEntry(page: Page, text: string, username: string): Locator {
  return mainRegion(page)
    .locator("article, li, div, section")
    .filter({ hasText: text })
    .filter({ hasText: username })
    .last();
}

test("TC-112 Browsing the explore page shows photos from users not followed", async ({
  page,
  request,
}) => {
  const suffix = uniqueSuffix();
  const eliUsername = `eli${suffix}`;
  const danaUsername = `dana${suffix}`;
  const danaPw = `${suffix}-dana-pw`;
  const caption = "Sunset in Bali";

  // Precondition: Eli has a public photo captioned "Sunset in Bali".
  const eliTok = await apiSignUp(request, {
    username: eliUsername,
    email: `${eliUsername}@example.com`,
    pw: `${suffix}-eli-pw`,
  });
  await apiUploadPhoto(
    request,
    eliTok,
    { name: "p-9001.jpg", mimeType: "image/jpeg", buffer: await makeImageBytes(page, 50_000) },
    caption,
  ).then((photoId) => waitForPhotoCompleted(request, eliTok, photoId));

  // Precondition: Dana exists and does not follow Eli -- no follow call is made.
  await apiSignUp(request, {
    username: danaUsername,
    email: `${danaUsername}@example.com`,
    pw: danaPw,
  });

  // Step 1: sign in as Dana. She lands on her home feed.
  await signInViaForm(page, `${danaUsername}@example.com`, danaPw);

  // Step 2: open the explore page. A list of recent public photos is displayed.
  const region = await openRecentPhotos(page);
  await expect(region).toBeVisible();

  // Step 3: look for Eli's photo in the explore list. It appears even though Dana does
  // not follow Eli.
  await expect(explorePhotoEntry(region, caption, eliUsername)).toBeVisible();
});

test("TC-116 A removed photo does not appear on the explore page", async ({ page, request }) => {
  const suffix = uniqueSuffix();
  const hanaUsername = `hana${suffix}`;
  const ivyUsername = `ivy${suffix}`;
  const ivyPw = `${suffix}-ivy-pw`;
  const caption = "Beach walk";

  // Precondition: Hana owned a photo captioned "Beach walk", which she has already
  // deleted.
  const hanaTok = await apiSignUp(request, {
    username: hanaUsername,
    email: `${hanaUsername}@example.com`,
    pw: `${suffix}-hana-pw`,
  });
  const photoId = await apiUploadPhoto(
    request,
    hanaTok,
    { name: "p-9103.jpg", mimeType: "image/jpeg", buffer: await makeImageBytes(page, 50_000) },
    caption,
  );
  await waitForPhotoCompleted(request, hanaTok, photoId);
  await apiDeletePhoto(request, hanaTok, photoId);

  // Precondition: Ivy exists and is not following Hana.
  await apiSignUp(request, {
    username: ivyUsername,
    email: `${ivyUsername}@example.com`,
    pw: ivyPw,
  });

  // Step 1: sign in as Ivy. She lands on her home feed.
  await signInViaForm(page, `${ivyUsername}@example.com`, ivyPw);

  // Step 2: open the explore page. A list of recent public photos is displayed.
  const region = await openRecentPhotos(page);
  await expect(region).toBeVisible();

  // Step 3: look for the removed photo in the explore list. It is not shown anywhere in
  // the list.
  await expect(explorePhotoEntry(region, caption, hanaUsername)).toHaveCount(0);
});

test("TC-118 Tapping a photo on explore opens its full detail view", async ({ page, request }) => {
  const suffix = uniqueSuffix();
  const karaUsername = `kara${suffix}`;
  const ninaUsername = `nina${suffix}`;
  const ninaPw = `${suffix}-nina-pw`;
  const oscarUsername = `oscar${suffix}`;
  const caption = "Harbour sunrise";
  const commentText = "Stunning view";

  // Precondition: photo P-9301, captioned "Harbour sunrise", exists with 5 likes and a
  // comment from Oscar saying "Stunning view".
  const karaTok = await apiSignUp(request, {
    username: karaUsername,
    email: `${karaUsername}@example.com`,
    pw: `${suffix}-kara-pw`,
  });
  const photoId = await apiUploadPhoto(
    request,
    karaTok,
    { name: "p-9301.jpg", mimeType: "image/jpeg", buffer: await makeImageBytes(page, 50_000) },
    caption,
  );
  await waitForPhotoCompleted(request, karaTok, photoId);

  for (let i = 0; i < 5; i += 1) {
    const likerUsername = `liker${i}${suffix}`;
    const likerTok = await apiSignUp(request, {
      username: likerUsername,
      email: `${likerUsername}@example.com`,
      pw: `${suffix}-liker${i}-pw`,
    });
    await apiLike(request, likerTok, photoId);
  }

  const oscarTok = await apiSignUp(request, {
    username: oscarUsername,
    email: `${oscarUsername}@example.com`,
    pw: `${suffix}-oscar-pw`,
  });
  await apiPostComment(request, oscarTok, photoId, commentText);

  // Precondition: Nina is signed in.
  await apiSignUp(request, {
    username: ninaUsername,
    email: `${ninaUsername}@example.com`,
    pw: ninaPw,
  });
  await signInViaForm(page, `${ninaUsername}@example.com`, ninaPw);

  // Step 1: open the explore page. A list of recent public photos is displayed,
  // including the photo.
  const region = await openRecentPhotos(page);
  const entry = explorePhotoEntry(region, caption, karaUsername);
  await expect(entry).toBeVisible();

  // Step 2: tap the photo in the explore list. It opens full-size, showing its caption,
  // its like count of 5, and Oscar's comment.
  await entry.click();
  await expect(page).toHaveURL(/\/photo-detail/);
  await expect(mainRegion(page).getByText(caption)).toBeVisible();
  await expectLikeCount(page, 5);
  await expect(commentEntry(page, commentText, oscarUsername)).toBeVisible();
});
