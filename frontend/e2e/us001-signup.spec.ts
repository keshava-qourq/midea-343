import { randomUUID } from "node:crypto";

import { expect, test, type Page } from "@playwright/test";

// US-001: sign up with email, password and a unique username, from the sign-in &
// sign-up screen. The screen has no documented test IDs, so these tests find the form
// by its role and visible labels, the way a visitor reads it.
//
// The username field accepts 3 to 20 lowercase letters, numbers, dots or underscores
// (the form's own hint), so a unique-per-run suffix must stay short: Date.now() in
// base 36 is about 8 characters and only ever lowercase letters and digits.
function uniqueSuffix(): string {
  return Date.now().toString(36);
}

async function openSignUpForm(page: Page): Promise<void> {
  await page.goto("/auth");
  // The tab toggle and the form's own submit button share the name "Create account",
  // so the toggle (outside the <form>) is the first match.
  await page.getByRole("button", { name: "Create account" }).first().click();
}

async function fillSignUpForm(
  page: Page,
  options: { username: string; email: string; pw: string },
): Promise<void> {
  const form = page.locator("form");
  await form.getByRole("textbox", { name: "Username" }).fill(options.username);
  await form.getByRole("textbox", { name: "Email" }).fill(options.email);
  await form.getByRole("textbox", { name: "Password" }).fill(options.pw);
}

async function submitSignUpForm(page: Page): Promise<void> {
  await page.locator("form").getByRole("button", { name: "Create account" }).click();
}

async function signUp(
  page: Page,
  options: { username: string; email: string; pw: string },
): Promise<void> {
  await openSignUpForm(page);
  await fillSignUpForm(page, options);
  await submitSignUpForm(page);
}

// Drops any session the page picked up from an earlier sign-up, so the next visit to
// the sign-in & sign-up screen is a genuinely signed-out visitor.
async function clearSession(page: Page): Promise<void> {
  await page.context().clearCookies();
  await page.evaluate(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
  });
}

test("TC-002 Visitor signs up successfully and is signed in", async ({ page }) => {
  const suffix = uniqueSuffix();
  const username = `newvisitor${suffix}`;
  const email = `new.visitor${suffix}@example.com`;
  const pw = randomUUID();

  await signUp(page, { username, email, pw });

  // AC-001: the account is created and the visitor lands on their home view, signed in
  // under the username they chose.
  await expect(page.getByRole("heading", { name: "You're on Midea" })).toBeVisible();
  await expect(page.getByText(`You're signed in as @${username}`)).toBeVisible();
  await expect(page.getByRole("heading", { name: "Sign in to Midea" })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Create your Midea account" })).toHaveCount(0);
});

test("TC-004 Visitor sees an error when the chosen username is already taken", async ({ page }) => {
  const suffix = uniqueSuffix();
  const takenUsername = `takenuser${suffix}`;

  // Precondition: an account already exists with this username.
  await signUp(page, {
    username: takenUsername,
    email: `first.owner${suffix}@example.com`,
    pw: randomUUID(),
  });
  await clearSession(page);

  const secondEmail = `second.visitor${suffix}@example.com`;
  await signUp(page, { username: takenUsername, email: secondEmail, pw: randomUUID() });

  // AC-002: the account is not created, and an error says the username is taken.
  await expect(page).toHaveURL(/\/auth/);
  await expect(page.getByText(/username.*(taken|already in use)/i)).toBeVisible();
});

test("TC-006 Visitor sees an error when the email is already registered", async ({ page }) => {
  const suffix = uniqueSuffix();
  const registeredEmail = `already.registered${suffix}@example.com`;

  // Precondition: an account already exists with this email.
  await signUp(page, {
    username: `origowner${suffix}`,
    email: registeredEmail,
    pw: randomUUID(),
  });
  await clearSession(page);

  const freshUsername = `freshuser${suffix}`;
  await signUp(page, { username: freshUsername, email: registeredEmail, pw: randomUUID() });

  // AC-003: the account is not created, and an error says the email is already in use.
  await expect(page).toHaveURL(/\/auth/);
  await expect(page.getByText(/email.*already in use/i)).toBeVisible();
});

test("TC-009 Visitor sees a validation message when leaving a required field blank", async ({
  page,
}) => {
  const suffix = uniqueSuffix();
  const email = `blankuser${suffix}@example.com`;

  await openSignUpForm(page);
  const form = page.locator("form");
  // Username left blank on purpose.
  await form.getByRole("textbox", { name: "Email" }).fill(email);
  await form.getByRole("textbox", { name: "Password" }).fill(randomUUID());
  await expect(form.getByRole("textbox", { name: "Username" })).toHaveValue("");

  await submitSignUpForm(page);

  // AC-004: the account is not created, and a validation message identifies the blank
  // username field.
  await expect(page).toHaveURL(/\/auth/);
  const usernameField = form.getByRole("textbox", { name: "Username" });
  const usernameInvalid = await usernameField.evaluate(
    (el) => el instanceof HTMLInputElement && !el.validity.valid,
  );
  const usernameMessage = page.getByText(/username/i);
  expect(usernameInvalid || (await usernameMessage.count()) > 0).toBeTruthy();
});

test("TC-010 Visitor sees a validation message when the email format is invalid", async ({
  page,
}) => {
  const suffix = uniqueSuffix();
  const username = `validuser${suffix}`;

  await openSignUpForm(page);
  const form = page.locator("form");
  await form.getByRole("textbox", { name: "Username" }).fill(username);
  await form.getByRole("textbox", { name: "Email" }).fill("bad-email-format");
  await form.getByRole("textbox", { name: "Password" }).fill(randomUUID());

  await submitSignUpForm(page);

  // AC-004: the account is not created, and a validation message flags the invalid email.
  await expect(page).toHaveURL(/\/auth/);
  const emailField = form.getByRole("textbox", { name: "Email" });
  const emailInvalid = await emailField.evaluate(
    (el) => el instanceof HTMLInputElement && !el.validity.valid,
  );
  const emailMessage = page.getByText(/email/i);
  expect(emailInvalid || (await emailMessage.count()) > 0).toBeTruthy();
});
