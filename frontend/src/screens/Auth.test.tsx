import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import Auth from "./Auth";
import { api } from "@/api/client";
import { clearSessionToken, getSessionToken } from "@/lib/api";

async function openSignUpForm() {
  render(
    <MemoryRouter>
      <Auth />
    </MemoryRouter>,
  );
  const user = userEvent.setup();
  // Only the tab button carries this name before the form is open.
  await user.click(screen.getByRole("button", { name: "Create account" }));
  return user;
}

async function fillSignUpForm(
  user: Awaited<ReturnType<typeof userEvent.setup>>,
  { username, email, password }: { username?: string; email?: string; password?: string },
) {
  if (username !== undefined) {
    const field = screen.getByLabelText("Username");
    await user.clear(field);
    if (username) await user.type(field, username);
  }
  if (email !== undefined) {
    const field = screen.getByLabelText("Email");
    await user.clear(field);
    if (email) await user.type(field, email);
  }
  if (password !== undefined) {
    const field = screen.getByLabelText("Password");
    await user.clear(field);
    if (password) await user.type(field, password);
  }
}

async function submitSignUpForm() {
  const form = document.querySelector("form");
  if (!form) throw new Error("sign-up form not found");
  const submit = within(form).getByRole("button", { name: "Create account" });
  await userEvent.setup().click(submit);
}

describe("Auth sign-up form", () => {
  afterEach(() => {
    clearSessionToken();
    vi.restoreAllMocks();
  });

  it("[AC-001] creates the account, signs the user in, and never sends the password back", async () => {
    const post = vi.spyOn(api, "POST").mockResolvedValue({
      data: {
        token: crypto.randomUUID(),
        id: crypto.randomUUID(),
        email: "new.user@example.com",
        username: "newuser",
      },
      error: undefined,
      response: new Response(),
    });
    const user = await openSignUpForm();
    await fillSignUpForm(user, {
      username: "newuser",
      email: "new.user@example.com",
      password: "a-strong-password",
    });
    await submitSignUpForm();

    expect(await screen.findByText(/You're signed in as/)).toBeInTheDocument();
    expect(screen.getByText("@newuser", { exact: false })).toBeInTheDocument();
    expect(getSessionToken()).toBeTruthy();

    expect(post).toHaveBeenCalledWith(
      "/auth/signup",
      expect.objectContaining({
        body: { email: "new.user@example.com", password: "a-strong-password", username: "newuser" },
      }),
    );
    const sentBody = post.mock.calls[0][1].body;
    expect(sentBody).not.toHaveProperty("passwordHash");
  });

  it("[AC-002] shows the taken-username message from the server and does not sign in", async () => {
    vi.spyOn(api, "POST").mockResolvedValue({
      data: undefined,
      error: { code: "USERNAME_TAKEN", message: "This username is already taken." },
      response: new Response(),
    });
    const user = await openSignUpForm();
    await fillSignUpForm(user, {
      username: "newuser",
      email: "new.user@example.com",
      password: "a-strong-password",
    });
    await submitSignUpForm();

    expect(await screen.findByText("This username is already taken.")).toBeInTheDocument();
    expect(getSessionToken()).toBeFalsy();
  });

  it("[AC-003] shows the email-in-use message from the server and does not sign in", async () => {
    vi.spyOn(api, "POST").mockResolvedValue({
      data: undefined,
      error: { code: "EMAIL_IN_USE", message: "This email is already in use." },
      response: new Response(),
    });
    const user = await openSignUpForm();
    await fillSignUpForm(user, {
      username: "newuser",
      email: "taken@example.com",
      password: "a-strong-password",
    });
    await submitSignUpForm();

    expect(await screen.findByText("This email is already in use.")).toBeInTheDocument();
    expect(getSessionToken()).toBeFalsy();
  });

  it("[AC-004] shows a validation message when the username is left blank, without calling the server", async () => {
    const post = vi.spyOn(api, "POST");
    const user = await openSignUpForm();
    await fillSignUpForm(user, {
      username: "",
      email: "new.user@example.com",
      password: "a-strong-password",
    });
    await submitSignUpForm();

    expect(
      await screen.findByText("Pick a username. It becomes your profile link."),
    ).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  });

  it("[AC-004] shows a validation message for an invalid email format, without calling the server", async () => {
    const post = vi.spyOn(api, "POST");
    const user = await openSignUpForm();
    await fillSignUpForm(user, {
      username: "newuser",
      email: "not-an-email",
      password: "a-strong-password",
    });
    await submitSignUpForm();

    expect(await screen.findByText("Enter an email like name@example.com.")).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  });
});
