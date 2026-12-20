import { expect, test, type Page } from "@playwright/test";

// US-004: a signed-in user sets an avatar (JPG/PNG) and a bio from the Profile screen
// (AC-013), a bio over the length limit is rejected with a message naming the limit
// (AC-014), and a user who has never set an avatar sees a default placeholder, never a
// blank space (AC-015).
//
// The Profile screen has no documented test IDs or fixed messages, so these tests find
// its controls the way a user reads them: by role and visible/accessible name. Walking
// the screen once (reached by signing up and opening Profile) showed its shape: a
// heading "About you" holding the account's current avatar and bio in a read view, a
// button "Edit profile" that opens an editor with an avatar file control named "Avatar
// image", a bio field named "Bio, 150 characters or fewer" (matched here with a loose
// `/^Bio/`, since the trailing count is incidental to what each case tests), and one
// "Save profile" button that uploads whichever of the avatar file and the bio changed
// and reports it in a `status` message -- a wrongly selected or oversized avatar file,
// or a bio over its limit, is instead reported in an `alert`. Saving successfully
// closes the editor back to the read view, so a case that edits more than one thing
// (TC-041) reopens the editor between edits. The avatar image's accessible name is the
// viewed account's own username.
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

  // Signing up lands on a confirmation view, from which the person goes to their feed.
  await expect(page.getByRole("heading", { name: "You're on Midea" })).toBeVisible();
  await page.getByRole("button", { name: "Go to my feed" }).click();
  await expect(page).toHaveURL(/\/home/);
}

async function openProfile(page: Page): Promise<void> {
  await page.getByRole("link", { name: "Profile" }).click();
  await expect(page.getByRole("heading", { name: "About you" })).toBeVisible();
}

async function openEditor(page: Page): Promise<void> {
  const editButton = page.getByRole("button", { name: "Edit profile" });
  if (await editButton.isVisible()) {
    await editButton.click();
  }
}

interface UploadFile {
  name: string;
  mimeType: string;
  buffer: Buffer;
}

async function chooseAvatarFile(page: Page, file: UploadFile): Promise<void> {
  const [chooser] = await Promise.all([
    page.waitForEvent("filechooser"),
    page.getByRole("button", { name: "Avatar image" }).click(),
  ]);
  await chooser.setFiles(file);
}

// A real, decodable image of roughly `targetBytes`, built with the browser's own canvas
// encoder (so the bytes are a genuinely valid JPG or PNG, not a hand-rolled
// approximation), then padded past its end-of-image marker to reach the target size --
// trailing bytes after the real image data are skipped by JPG/PNG decoders.
async function makeImageBytes(
  page: Page,
  format: "jpeg" | "png",
  targetBytes: number,
): Promise<Buffer> {
  const dataUrl = await page.evaluate((fmt) => {
    const canvas = document.createElement("canvas");
    canvas.width = 64;
    canvas.height = 48;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("2D canvas context is not available");
    ctx.fillStyle = "#2f6fab";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    return canvas.toDataURL(fmt === "jpeg" ? "image/jpeg" : "image/png", 0.92);
  }, format);
  const base = Buffer.from(dataUrl.split(",")[1], "base64");
  const padLength = Math.max(0, targetBytes - base.length);
  return Buffer.concat([base, Buffer.alloc(padLength)]);
}

// A real, minimal (1x1) GIF -- a format browsers' canvas encoders cannot produce, so this
// is the standard, well-known transparent-GIF byte sequence instead -- padded past its
// trailer to reach roughly `targetBytes`, the same trick makeImageBytes uses for JPG/PNG.
function makeGifBytes(targetBytes: number): Buffer {
  const base = Buffer.from("R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==", "base64");
  return Buffer.concat([base, Buffer.alloc(Math.max(0, targetBytes - base.length))]);
}

test("TC-041 User uploads avatar and saves bio from the profile screen", async ({ page }) => {
  const suffix = uniqueSuffix();
  const username = `mia${suffix}`;
  const bio = `Travel photographer based in Lisbon. ${suffix}`;

  await signUpAndReachHome(page, {
    username,
    email: `${username}@example.com`,
    pw: suffix + "-mia-pw",
  });
  await openProfile(page);
  const avatarImage = page.getByRole("img", { name: username });
  const placeholderSrc = await avatarImage.getAttribute("src");

  // Step 1: choose to upload the avatar file. This app's only way to complete an avatar
  // upload is this same "Save profile" button (selecting the file alone makes no network
  // call and changes nothing on screen, confirmed by inspecting the page directly before
  // saving), so finishing the upload includes that save click.
  await openEditor(page);
  await chooseAvatarFile(page, {
    name: "avatar-mia.png",
    mimeType: "image/png",
    buffer: await makeImageBytes(page, "png", 1.5 * 1024 * 1024),
  });
  await page.getByRole("button", { name: "Save profile" }).click();

  // The avatar preview updates to show the new image.
  await expect(page.getByRole("status")).toContainText(/avatar/i);
  await expect(avatarImage).not.toHaveAttribute("src", placeholderSrc ?? "");

  // Step 2: enter text into the bio field and save.
  await openEditor(page);
  await page.getByRole("textbox", { name: /^Bio/ }).fill(bio);
  await page.getByRole("button", { name: "Save profile" }).click();

  // The profile shows the new bio text after saving.
  await expect(page.getByRole("status")).toContainText(/bio/i);
  await expect(page.getByText(bio)).toBeVisible();

  // Step 3: reload the profile.
  await page.reload();
  await openProfile(page);

  // The new avatar image and the new bio text are shown.
  await expect(avatarImage).not.toHaveAttribute("src", placeholderSrc ?? "");
  await expect(page.getByText(bio)).toBeVisible();
});

test("TC-042 User sees an error when uploading an unsupported avatar format", async ({ page }) => {
  const suffix = uniqueSuffix();
  const username = `mia${suffix}`;

  await signUpAndReachHome(page, {
    username,
    email: `${username}@example.com`,
    pw: suffix + "-mia-pw",
  });
  await openProfile(page);
  const avatarImage = page.getByRole("img", { name: username });
  const placeholderSrc = await avatarImage.getAttribute("src");

  await openEditor(page);
  await chooseAvatarFile(page, {
    name: "avatar-anim.gif",
    mimeType: "image/gif",
    buffer: makeGifBytes(1 * 1024 * 1024),
  });

  // An error says the image format is not supported.
  const alert = page.getByRole("alert");
  await expect(alert).toBeVisible();
  await expect(alert).toContainText(/gif/i);
  await expect(alert).toContainText(/jpg|png/i);

  // Reload the profile: no avatar has been set, the default placeholder is still shown.
  await page.reload();
  await openProfile(page);
  await expect(avatarImage).toHaveAttribute("src", placeholderSrc ?? "");
});

test("TC-043 User sees an error when uploading an oversized avatar", async ({ page }) => {
  const suffix = uniqueSuffix();
  const username = `mia${suffix}`;

  await signUpAndReachHome(page, {
    username,
    email: `${username}@example.com`,
    pw: suffix + "-mia-pw",
  });
  await openProfile(page);
  const avatarImage = page.getByRole("img", { name: username });
  const placeholderSrc = await avatarImage.getAttribute("src");

  await openEditor(page);
  await chooseAvatarFile(page, {
    name: "avatar-large.jpg",
    mimeType: "image/jpeg",
    buffer: await makeImageBytes(page, "jpeg", 12 * 1024 * 1024),
  });

  // An error says the image is too large to be uploaded.
  const alert = page.getByRole("alert");
  await expect(alert).toBeVisible();
  await expect(alert).toContainText(/mb/i);
  await expect(alert).toContainText(/limit/i);

  // Reload the profile: no avatar has been set, the default placeholder is still shown.
  await page.reload();
  await openProfile(page);
  await expect(avatarImage).toHaveAttribute("src", placeholderSrc ?? "");
});

test("TC-045 User sees a length-limit message when saving an overly long bio", async ({ page }) => {
  const suffix = uniqueSuffix();
  const username = `mia${suffix}`;

  await signUpAndReachHome(page, {
    username,
    email: `${username}@example.com`,
    pw: suffix + "-mia-pw",
  });
  await openProfile(page);

  // Precondition: Mia currently has the bio "Hi there".
  await openEditor(page);
  const bioField = page.getByRole("textbox", { name: /^Bio/ });
  await bioField.fill("Hi there");
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page.getByRole("status")).toContainText(/bio/i);

  // Enter text into the bio field and try to save: a 1,001-character string.
  await openEditor(page);
  await bioField.fill("A".repeat(1001));
  await page.getByRole("button", { name: "Save profile" }).click();

  // A message states the bio exceeds the length limit and the change is not saved.
  const alert = page.getByRole("alert");
  await expect(alert).toBeVisible();
  await expect(alert).toContainText(/1,?001/);
  await expect(alert).toContainText(/character/i);
  await expect(alert).toContainText(/limit/i);

  // Reload the profile: the bio still shows "Hi there" (unchanged).
  await page.reload();
  await openProfile(page);
  await expect(page.getByText("Hi there")).toBeVisible();
  await expect(page.getByText("A".repeat(1001))).toHaveCount(0);
});

test("TC-047 User sees default placeholder avatar on their own profile", async ({ page }) => {
  const suffix = uniqueSuffix();
  const username = `noah${suffix}`;

  // User Noah is signed in and has never uploaded an avatar.
  await signUpAndReachHome(page, {
    username,
    email: `${username}@example.com`,
    pw: suffix + "-noah-pw",
  });

  // Navigate to own Profile screen: a default placeholder avatar image is shown instead
  // of a blank space.
  await openProfile(page);
  const avatarImage = page.getByRole("img", { name: username });
  await expect(avatarImage).toBeVisible();
  const src = await avatarImage.getAttribute("src");
  expect(src, "the default avatar should render with a real image source").toBeTruthy();
  expect(src as string).toMatch(/placeholder|default/i);
});
