import { expect, test, type APIRequestContext, type Locator, type Page } from "@playwright/test";

// US-015: a signed-in user can report a photo they did not create, optionally with a
// reason, adding it to the admin moderation queue (AC-045); no Report option is offered
// on a user's own photo (AC-045); and reporting the same photo again tells the user it
// is already reported, with no further action required from them and no duplicate
// report created (AC-046).
//
// The Photo screen has no documented test IDs or fixed messages for this story, so
// these tests find the Report control and its feedback the way a user reads them: by
// role and visible text (mirroring frontend/e2e/us007-delete-photo.spec.ts and
// frontend/e2e/us011-comments.spec.ts, which prove the same screen's delete and comment
// controls the same way). The Report control ("Report photo"), its dialog (a "Why are
// you reporting this photo?" dropdown and a "Send report" button), its toast
// confirmation ("Report recorded. Thank you.") and its already-reported notice inside
// that same dialog ("You already reported this item. No further action is needed.")
// were all confirmed present, the way frontend/e2e/us006-photos.spec.ts confirmed its
// own screen's upload widget, before writing these tests.
//
// Each photo's owner and its reporter are made fresh per run through the API, so the
// shared staging database never affects the outcome.
//
// The username field accepts 3 to 20 lowercase letters, numbers, dots or underscores
// (the sign-up form's own hint), so a unique-per-run suffix must stay short: Date.now()
// in base 36 is about 8 characters and only ever lowercase letters and digits.
function uniqueSuffix(): string {
  return Date.now().toString(36);
}

// The frontend's own API base (mirroring frontend/e2e/us007-delete-photo.spec.ts and
// frontend/e2e/us011-comments.spec.ts): the backend the preview build talks to, not the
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

// Reports a photo straight through the API, used only to arrange a pre-existing report
// (a report that already exists before the browser opens the page), the same way
// frontend/e2e/us011-comments.spec.ts's apiPostComment arranges a pre-existing comment.
async function apiReportPhoto(
  request: APIRequestContext,
  tok: string,
  photoId: string,
  reason?: string,
): Promise<void> {
  const response = await request.post(`${apiBaseUrl()}/reports`, {
    headers: { Authorization: `Bearer ${tok}` },
    data: reason === undefined ? { photoId } : { photoId, reason },
  });
  if (!response.ok()) {
    throw new Error(`reporting photo failed: ${response.status()} ${await response.text()}`);
  }
}

// A real, decodable JPG of roughly `targetBytes`, built with the browser's own canvas
// encoder (so the bytes are genuinely valid, not a hand-rolled approximation), then
// padded past its end-of-image marker to reach the target size -- trailing bytes after
// the real image data are skipped by JPG decoders. The same trick
// frontend/e2e/us007-delete-photo.spec.ts and frontend/e2e/us011-comments.spec.ts use.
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

// The Report control on the Photo screen: a button named "Report" (or a name that
// mentions it, such as "Report photo"), found within the page's main region so a
// same-named nav link elsewhere is never matched.
function reportButton(page: Page): Locator {
  return mainRegion(page).getByRole("button", { name: /report/i });
}

// The report dialog's own reason dropdown (a <select>, confirmed present -- labelled
// "Why are you reporting this photo? (optional)", with options including "Spam or
// scam" -- before writing these tests, the way frontend/e2e/us006-photos.spec.ts
// confirmed its own screen's upload widget).
function reasonDropdown(page: Page): Locator {
  return page.getByRole("combobox", { name: /why are you reporting/i });
}

// The dialog's own submit control, confirmed present as "Send report" alongside the
// "Report photo" control that opens it.
function reportSubmitButton(page: Page): Locator {
  return page.getByRole("button", { name: /send report/i });
}

// The report dialog itself, confirmed present with the accessible name "Report photo"
// once the Report control is chosen.
function reportDialog(page: Page): Locator {
  return page.getByRole("dialog", { name: "Report photo" });
}

// The screen's own toast feedback (an `aria-live="polite"` region), confirmed to carry
// "Report recorded. Thank you." once a photo is reported for the first time.
function toast(page: Page): Locator {
  return page.locator('[aria-live="polite"]');
}

// Picks the dropdown option whose label mentions `reasonWord` (case-insensitively),
// e.g. "Spam" matches the dropdown's own "Spam or scam" option.
async function selectReasonOption(page: Page, reasonWord: string): Promise<void> {
  const dropdown = reasonDropdown(page);
  const labels = await dropdown.locator("option").allTextContents();
  const match = labels.find((label) => label.toLowerCase().includes(reasonWord.toLowerCase()));
  await dropdown.selectOption({ label: match ?? labels[0] });
}

// Chooses the Report option and, when a reason is given, picks the matching dropdown
// option before sending -- covering both a photo reported for the first time (where a
// reason is offered) and one reported again (where the same dialog and dropdown are
// expected to appear, picking no reason, since the case gives none for that step).
async function reportPhoto(page: Page, reason?: string): Promise<void> {
  await reportButton(page).first().click();

  if (reason !== undefined) {
    await selectReasonOption(page, reason);
  }

  await reportSubmitButton(page).click();
}

test("TC-132 User reports someone else's photo and sees confirmation", async ({
  page,
  request,
}) => {
  const suffix = uniqueSuffix();
  const frankUsername = `frank132${suffix}`;
  const eveUsername = `eve132${suffix}`;
  const evePw = `${suffix}-eve-pw`;
  const caption = `Frank's photo ${suffix}`;

  // Preconditions: photo P-9004 exists, uploaded by Frank (not Eve); Eve is signed in.
  const frankTok = await apiSignUp(request, {
    username: frankUsername,
    email: `${frankUsername}@example.com`,
    pw: `${suffix}-frank-pw`,
  });
  const photoId = await apiUploadPhoto(
    request,
    frankTok,
    { name: "p-9004.jpg", mimeType: "image/jpeg", buffer: await makeImageBytes(page, 50_000) },
    caption,
  );
  await waitForPhotoCompleted(request, frankTok, photoId);
  await apiSignUp(request, {
    username: eveUsername,
    email: `${eveUsername}@example.com`,
    pw: evePw,
  });
  await signInViaForm(page, `${eveUsername}@example.com`, evePw);

  // Step 1: Eve opens the page for photo P-9004. The photo is displayed with a Report
  // option visible.
  await openPhotoDetail(page, photoId);
  await expect(mainRegion(page).getByText(caption)).toBeVisible();
  await expect(reportButton(page)).toBeVisible();

  // Step 2: Eve selects the Report option and enters a reason "Spam". The report is
  // submitted.
  await reportPhoto(page, "Spam");

  // Step 3: a confirmation message is shown telling her the report was received.
  await expect(toast(page)).toContainText("Report recorded. Thank you.");
});

test("TC-133 No report option on own photo", async ({ page, request }) => {
  const suffix = uniqueSuffix();
  const graceUsername = `grace133${suffix}`;
  const gracePw = `${suffix}-grace-pw`;
  const caption = `Grace's own photo ${suffix}`;

  // Precondition: Grace is signed in; photo P-9005 exists, uploaded by Grace.
  const graceTok = await apiSignUp(request, {
    username: graceUsername,
    email: `${graceUsername}@example.com`,
    pw: gracePw,
  });
  const photoId = await apiUploadPhoto(
    request,
    graceTok,
    { name: "p-9005.jpg", mimeType: "image/jpeg", buffer: await makeImageBytes(page, 50_000) },
    caption,
  );
  await waitForPhotoCompleted(request, graceTok, photoId);
  await signInViaForm(page, `${graceUsername}@example.com`, gracePw);

  // Step 1: Grace opens the page for her own photo P-9005. No Report option is shown
  // for this photo.
  await openPhotoDetail(page, photoId);
  await expect(mainRegion(page).getByText(caption)).toBeVisible();
  await expect(reportButton(page)).toHaveCount(0);
});

test("TC-135 User sees already-reported message on repeat report", async ({ page, request }) => {
  const suffix = uniqueSuffix();
  const karenUsername = `karen135${suffix}`;
  const jackUsername = `jack135${suffix}`;
  const jackPw = `${suffix}-jack-pw`;
  const caption = `Karen's photo ${suffix}`;

  // Preconditions: Jack is signed in; photo P-9007 exists, uploaded by Karen (not
  // Jack); Jack has already reported photo P-9007 once.
  const karenTok = await apiSignUp(request, {
    username: karenUsername,
    email: `${karenUsername}@example.com`,
    pw: `${suffix}-karen-pw`,
  });
  const photoId = await apiUploadPhoto(
    request,
    karenTok,
    { name: "p-9007.jpg", mimeType: "image/jpeg", buffer: await makeImageBytes(page, 50_000) },
    caption,
  );
  await waitForPhotoCompleted(request, karenTok, photoId);
  const jackTok = await apiSignUp(request, {
    username: jackUsername,
    email: `${jackUsername}@example.com`,
    pw: jackPw,
  });
  await apiReportPhoto(request, jackTok, photoId, "Inappropriate");
  await signInViaForm(page, `${jackUsername}@example.com`, jackPw);

  // Step 1: Jack opens the page for photo P-9007 and selects the Report option again.
  // The repeat report request is sent and processed.
  await openPhotoDetail(page, photoId);
  await expect(mainRegion(page).getByText(caption)).toBeVisible();
  await reportPhoto(page);

  // Step 2: a message tells him the photo is already reported and no further action is
  // needed from him.
  await expect(reportDialog(page)).toContainText(
    "You already reported this item. No further action is needed.",
  );
});
