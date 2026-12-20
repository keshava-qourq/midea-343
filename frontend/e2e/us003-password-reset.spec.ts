import { randomUUID } from "node:crypto";

import { expect, test, type Page } from "@playwright/test";

// US-003: reset a forgotten password via a single-use, time-limited email link. The
// sign-in & sign-up screen has no documented test IDs or fixed messages for its reset
// flow, so these tests find the form by its role and visible text, the way a user reads
// it (mirroring frontend/e2e/us001-signup.spec.ts and frontend/e2e/us002-login.spec.ts,
// which prove the same screen's sign-up and sign-in sides).
//
// The username field accepts 3 to 20 lowercase letters, numbers, dots or underscores (the
// sign-up form's own hint), so a unique-per-run suffix must stay short: Date.now() in
// base 36 is about 8 characters and only ever lowercase letters and digits.
function uniqueSuffix(): string {
  return Date.now().toString(36);
}

async function signUp(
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
}

// Drops any session the page picked up from an earlier sign-up, so the next visit to the
// sign-in & sign-up screen is a genuinely signed-out visitor.
async function clearSession(page: Page): Promise<void> {
  await page.context().clearCookies();
  await page.evaluate(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
  });
}

async function openForgotPasswordPage(page: Page): Promise<void> {
  await page.goto("/auth");
  await page.getByRole("button", { name: "Forgot your password?" }).click();
  // AC-009/AC-010: a page to request a password reset is shown.
  await expect(page.getByRole("heading", { name: "Reset your password" })).toBeVisible();
}

async function requestPasswordReset(page: Page, email: string): Promise<void> {
  await page.getByRole("textbox", { name: "Email" }).fill(email);
  await page.getByRole("button", { name: "Email me a reset link" }).click();
}

const RESET_REQUESTED_CONFIRMATION =
  "If that email is registered, a password reset link has been sent.";

test("TC-024 User requests a password reset email", async ({ page }) => {
  const suffix = uniqueSuffix();
  const username = `resetbob${suffix}`;
  const email = `reset.bob${suffix}@example.com`;
  const pw = randomUUID();

  // Precondition: a registered account exists.
  await signUp(page, { username, email, pw });
  await clearSession(page);

  // Step 1: go to the sign-in screen and choose the option to reset a forgotten password.
  await openForgotPasswordPage(page);

  // Step 2: enter the registered email and submit the request.
  await requestPasswordReset(page, email);

  // AC-009: a confirmation message is shown saying a reset email has been sent if the
  // account exists. (The reset link itself reaching bob's inbox via the configured
  // transactional email provider is proved at the integration level, TC-023: this E2E
  // suite has no mailbox to read the delivered email from.) A registered email's request
  // may dispatch a real outbound email before answering, so this allows more than the
  // default timeout.
  await expect(page.getByText(RESET_REQUESTED_CONFIRMATION)).toBeVisible({ timeout: 20_000 });
});

test("TC-026 User requests reset for an email that isn't registered", async ({ page }) => {
  const suffix = uniqueSuffix();
  // Precondition: no account exists with this email -- it is freshly made up for this
  // run and never signed up.
  const unregisteredEmail = `reset.noone${suffix}@example.com`;

  // Step 1: go to the sign-in screen and choose the option to reset a forgotten password.
  await openForgotPasswordPage(page);

  // Step 2: enter the unregistered email and submit the request.
  await requestPasswordReset(page, unregisteredEmail);

  // AC-010: the user sees the exact same confirmation message as a registered user would,
  // with no indication the account doesn't exist (see TC-024 for the registered case).
  await expect(page.getByText(RESET_REQUESTED_CONFIRMATION)).toBeVisible();
});

test("TC-028 User sets a new password via a valid reset link and logs in", async ({ page }) => {
  // [KNOWN-LIMIT] AC-011 needs a genuinely valid, unexpired, unused reset-link token, but
  // that token only ever reaches the user inside the email the backend sends through the
  // configured transactional email provider (SendGrid) -- there is no endpoint in the API
  // spec (frontend/src/api/openapi.json) that hands it back, and no mailbox this E2E
  // suite can read (unlike the integration suite, which reaches the backend process
  // directly and intercepts the outgoing `SendGridAPIClient.send` call itself,
  // backend/tests/integration/test_password_reset.py). A Playwright test drives only the
  // browser, never the server process that places the outbound call, so it has no way to
  // learn the real token a valid link would carry. That is a lasting limit of this
  // suite's setup, not a missing app or user, so the case is recorded here, written
  // exactly as given, and skipped rather than weakened to a token this test invents.
  test.skip(
    true,
    "[KNOWN-LIMIT] no mailbox or endpoint lets this E2E suite read the real, backend-issued reset-link token that AC-011 requires",
  );

  const suffix = uniqueSuffix();
  const username = `resetdave${suffix}`;
  const email = `reset.dave${suffix}@example.com`;
  const oldPw = randomUUID();
  const newPw = randomUUID();

  // Precondition: a registered account exists, and a valid, unexpired, unused reset link
  // has been emailed to it.
  await signUp(page, { username, email, pw: oldPw });
  await clearSession(page);
  await openForgotPasswordPage(page);
  await requestPasswordReset(page, email);
  const token = "reset-tok-dave1";

  // Step 1: open the password reset link received by email.
  await page.goto(`/auth?token=${token}`);
  await expect(page.getByRole("heading", { name: "Set a new password" })).toBeVisible();

  // Step 2: enter and confirm the new password, then submit.
  await page.getByRole("textbox", { name: "New password", exact: true }).fill(newPw);
  await page.getByRole("textbox", { name: "New password again" }).fill(newPw);
  await page.getByRole("button", { name: "Save password and sign in" }).click();
  await expect(
    page.getByText(
      "Password updated. Sign in with the new one. The old reset link no longer works.",
    ),
  ).toBeVisible();

  // Step 3: go to the sign-in screen and log in with the new password.
  await page.goto("/auth");
  const form = page.locator("form");
  await form.getByRole("textbox", { name: "Email" }).fill(email);
  await form.getByRole("textbox", { name: "Password" }).fill(newPw);
  await form.getByRole("button", { name: "Sign in" }).click();

  // AC-011: the user is signed in successfully.
  await expect(page).toHaveURL(/\/home/);
});

test("TC-032 User tries to use an expired reset link", async ({ page }) => {
  // [KNOWN-LIMIT] AC-012's expired-link case needs a reset-link token the backend has
  // already issued and let expire, but as with TC-028 above, the token only ever reaches
  // the user inside the email the backend sends via the configured transactional email
  // provider -- there is no endpoint this suite can call to learn it or to mint an
  // already-expired one for the test. The integration suite proves this case instead by
  // reaching the backend process directly and shortening its reset-token lifetime
  // (backend/tests/integration/test_password_reset.py's
  // test_tc030_reset_rejected_when_token_has_expired). A Playwright test has no such
  // access to the backend process, only to the browser, so this is a lasting limit of
  // this suite's setup, not a missing app or user; the case is recorded here, written
  // exactly as given, and skipped rather than weakened to a token this test invents.
  test.skip(
    true,
    "[KNOWN-LIMIT] no mailbox or endpoint lets this E2E suite obtain or mint the already-expired reset-link token that AC-012 requires",
  );

  const suffix = uniqueSuffix();
  const username = `resetgrace${suffix}`;
  const email = `reset.grace${suffix}@example.com`;
  const pw = randomUUID();
  const newPw = randomUUID();

  // Precondition: a registered account exists, and an expired reset link exists for it.
  await signUp(page, { username, email, pw });
  await clearSession(page);
  const token = "reset-tok-grace-expired";

  // Step 1: open the expired password reset link.
  await page.goto(`/auth?token=${token}`);
  await expect(page.getByRole("heading", { name: "Set a new password" })).toBeVisible();

  // Step 2: enter and confirm a new password and submit.
  await page.getByRole("textbox", { name: "New password", exact: true }).fill(newPw);
  await page.getByRole("textbox", { name: "New password again" }).fill(newPw);
  await page.getByRole("button", { name: "Save password and sign in" }).click();

  // AC-012: an error message says the link has expired and prompts the user to request a
  // new reset email.
  await expect(
    page.getByText(
      "This password reset link is invalid, expired or already used. Request a new one.",
    ),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Send a new reset email" })).toBeVisible();

  // Grace's password remains unchanged: she can still sign in with it.
  await page.goto("/auth");
  const form = page.locator("form");
  await form.getByRole("textbox", { name: "Email" }).fill(email);
  await form.getByRole("textbox", { name: "Password" }).fill(pw);
  await form.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/home/);
});
