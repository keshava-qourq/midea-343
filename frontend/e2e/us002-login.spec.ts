import { randomUUID } from "node:crypto";

import { expect, test, type Page } from "@playwright/test";

// US-002: sign in with email and password, stay signed in across the session, log out,
// and be asked to sign in again once the session ends (by logout or by inactivity). The
// sign-in & sign-up screen and the home screen have no documented test IDs or fixed
// messages, so these tests find elements by role and visible text, the way a user reads
// them (mirroring frontend/e2e/us001-signup.spec.ts, which proves the same screens'
// sign-up side).
//
// The username field accepts 3 to 20 lowercase letters, numbers, dots or underscores (the
// form's own hint), so a unique-per-run suffix must stay short: Date.now() in base 36 is
// about 8 characters and only ever lowercase letters and digits.
function uniqueSuffix(): string {
  return Date.now().toString(36);
}

async function openSignUpForm(page: Page): Promise<void> {
  await page.goto("/auth");
  // The tab toggle and the form's own submit button share the name "Create account", so
  // the toggle (outside the <form>) is the first match.
  await page.getByRole("button", { name: "Create account" }).first().click();
}

async function signUp(
  page: Page,
  options: { username: string; email: string; pw: string },
): Promise<void> {
  await openSignUpForm(page);
  const form = page.locator("form");
  await form.getByRole("textbox", { name: "Username" }).fill(options.username);
  await form.getByRole("textbox", { name: "Email" }).fill(options.email);
  await form.getByRole("textbox", { name: "Password" }).fill(options.pw);
  await form.getByRole("button", { name: "Create account" }).click();
}

async function signIn(page: Page, options: { email: string; pw: string }): Promise<void> {
  await page.goto("/auth");
  // The sign-in tab is the screen's default, so the form is already on screen.
  const form = page.locator("form");
  await form.getByRole("textbox", { name: "Email" }).fill(options.email);
  await form.getByRole("textbox", { name: "Password" }).fill(options.pw);
  await form.getByRole("button", { name: "Sign in" }).click();
  // A correct sign-in navigates to the home feed; a rejected one stays on this screen.
  // Either way, wait for the request to settle before the caller reads the result.
  await page.waitForURL(/\/home/, { timeout: 10_000 }).catch(() => undefined);
}

// Drops any session the page picked up from an earlier sign-up or sign-in, so the next
// visit to the sign-in & sign-up screen is a genuinely signed-out visitor.
async function clearSession(page: Page): Promise<void> {
  await page.context().clearCookies();
  await page.evaluate(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
  });
}

async function expectSignedOutOnSignInScreen(page: Page): Promise<void> {
  await expect(page).toHaveURL(/\/auth/);
  await expect(page.getByRole("heading", { name: "Sign in to Midea" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "You're on Midea" })).toHaveCount(0);
}

test("TC-012 User signs in and lands on home feed", async ({ page }) => {
  const suffix = uniqueSuffix();
  const username = `signinuser${suffix}`;
  const email = `signin.user${suffix}@example.com`;
  const pw = randomUUID();

  // Precondition: a registered, active user exists.
  await signUp(page, { username, email, pw });
  await clearSession(page);

  await signIn(page, { email, pw });

  // AC-005: the person is signed in and taken to their home feed, seeing their feed of
  // photos.
  await expect(page).toHaveURL(/\/home/);
  await expect(page.getByRole("heading", { name: "Home", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Your feed" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Log out" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Sign in to Midea" })).toHaveCount(0);
});

test("TC-016 User sees generic error on wrong password", async ({ page }) => {
  const suffix = uniqueSuffix();
  const username = `wrongpwuser${suffix}`;
  const email = `wrongpw.user${suffix}@example.com`;

  // Precondition: a registered, active user exists, with a password only this test knows.
  await signUp(page, { username, email, pw: randomUUID() });
  await clearSession(page);

  // Step: sign in with the email and the wrong password.
  await signIn(page, { email, pw: randomUUID() });

  // AC-006: the user is not signed in, sees a generic invalid-credentials message, and
  // remains on the sign-in screen.
  await expectSignedOutOnSignInScreen(page);
  await expect(page.getByText(/incorrect email or password/i)).toBeVisible();
});

test("TC-019 User logs out and must sign in again", async ({ page }) => {
  const suffix = uniqueSuffix();
  const username = `logoutuser${suffix}`;
  const email = `logout.user${suffix}@example.com`;
  const pw = randomUUID();

  // Precondition + step 1: a registered, active user signs in (signing up signs the new
  // account in, per AC-005/TC-012) and is taken to the home feed.
  await signUp(page, { username, email, pw });
  await expect(page.getByRole("heading", { name: "You're on Midea" })).toBeVisible();
  await page.getByRole("button", { name: "Go to my feed" }).click();
  await expect(page).toHaveURL(/\/home/);

  // Step 2: the person chooses to log out, and confirms it in the dialog this opens.
  await page.getByRole("button", { name: "Log out" }).click();
  await expect(
    page.getByText("You will need your email and password to sign back in."),
  ).toBeVisible();
  await page.getByRole("button", { name: "Log out" }).last().click();

  // AC-007: the person is signed out and returned to the sign-in screen.
  await expectSignedOutOnSignInScreen(page);

  // Step 3: try to open the home feed again.
  await page.goto("/home");

  // AC-007: asked to sign in again, and cannot access account features without doing so.
  await expectSignedOutOnSignInScreen(page);
});

test.skip("TC-022 User is asked to sign in again after session expiry", async ({ page }) => {
  // [KNOWN-LIMIT] AC-008's 30-minute session-inactivity lifetime is enforced by the
  // backend against the real wall clock (backend/app/auth.py's SESSION_LIFETIME/
  // TOKEN_LIFETIME), with no setting or endpoint the app or this E2E suite can use to
  // shorten it or fast-forward the server's clock -- unlike the integration suite, which
  // reaches the backend process directly and monkeypatches TOKEN_LIFETIME
  // (backend/tests/integration/test_auth.py). Playwright's clock can only fake the
  // browser's own timers, not the server's, so it cannot stand in for the 31 minutes of
  // real inactivity the case requires. Actually waiting out 31 real minutes is not a
  // lasting test of the app; it is only a lasting limit of this test's setup, so the case
  // is recorded here, written exactly as given, and skipped rather than weakened.
  test.skip(
    true,
    "[KNOWN-LIMIT] no way to fast-forward or shorten the real 30-minute server-side session lifetime from the E2E suite",
  );

  const suffix = uniqueSuffix();
  const username = `expiryuser${suffix}`;
  const email = `expiry.user${suffix}@example.com`;
  const pw = randomUUID();

  // Precondition + step 1: a registered, active user signs in and is taken to the home
  // feed. The configured session inactivity lifetime is 30 minutes.
  await signUp(page, { username, email, pw });
  await expect(page.getByRole("heading", { name: "You're on Midea" })).toBeVisible();

  // Step 2: leave the app without any activity for 31 minutes, exceeding the 30-minute
  // configured session lifetime.
  await page.waitForTimeout(31 * 60 * 1000);

  // Step 3: try to open the home feed again or perform an account action.
  await page.goto("/home");

  // AC-008: the person is told their session has expired and is required to sign in
  // again.
  await expectSignedOutOnSignInScreen(page);
});
