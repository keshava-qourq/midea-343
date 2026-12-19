import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import App from "@/App";
import Auth from "./Auth";
import { api } from "@/api/client";
import { clearSessionToken, getSessionToken, setSessionToken } from "@/lib/api";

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

describe("Auth sign-in form", () => {
  afterEach(() => {
    clearSessionToken();
    vi.restoreAllMocks();
  });

  it("[AC-005] signs in with the correct email and password and reaches the home feed", async () => {
    const token = crypto.randomUUID();
    vi.spyOn(api, "POST").mockImplementation(async (path: string) => {
      if (path === "/auth/login") {
        return {
          data: { token },
          error: undefined,
          response: new Response(null, { status: 200 }),
        };
      }
      throw new Error("unexpected POST " + path);
    });
    vi.spyOn(api, "GET").mockResolvedValue({
      data: { id: crypto.randomUUID(), email: "lena.fischer@zeitpunkt.de", role: "user" },
      error: undefined,
      response: new Response(null, { status: 200 }),
    });

    render(
      <MemoryRouter initialEntries={["/auth"]}>
        <App />
      </MemoryRouter>,
    );
    const user = userEvent.setup();
    await user.type(screen.getByLabelText("Email"), "lena.fischer@zeitpunkt.de");
    await user.type(screen.getByLabelText("Password"), "a-strong-password");
    const form = document.querySelector("form");
    if (!form) throw new Error("sign-in form not found");
    await user.click(within(form).getByRole("button", { name: "Sign in" }));

    expect(await screen.findByRole("heading", { name: "Home" })).toBeInTheDocument();
    expect(getSessionToken()).toBe(token);
  });

  it("[AC-006] shows a generic invalid-credentials message and does not sign in", async () => {
    vi.spyOn(api, "POST").mockResolvedValue({
      data: undefined,
      error: { code: "INVALID_CREDENTIALS", message: "Incorrect email or password." },
      response: new Response(null, { status: 401 }),
    });

    render(
      <MemoryRouter initialEntries={["/auth"]}>
        <Auth />
      </MemoryRouter>,
    );
    const user = userEvent.setup();
    await user.type(screen.getByLabelText("Email"), "someone@example.com");
    await user.type(screen.getByLabelText("Password"), "wrong-password");
    const form = document.querySelector("form");
    if (!form) throw new Error("sign-in form not found");
    await user.click(within(form).getByRole("button", { name: "Sign in" }));

    expect(await screen.findByText("Incorrect email or password.")).toBeInTheDocument();
    expect(getSessionToken()).toBeFalsy();
  });
});

describe("Home sign-out and session expiry", () => {
  afterEach(() => {
    clearSessionToken();
    vi.restoreAllMocks();
  });

  it("[AC-007] ends the session on log out and returns to sign in", async () => {
    setSessionToken(crypto.randomUUID());
    vi.spyOn(api, "GET").mockResolvedValue({
      data: { id: crypto.randomUUID(), email: "lena.fischer@zeitpunkt.de", role: "user" },
      error: undefined,
      response: new Response(null, { status: 200 }),
    });
    const post = vi.spyOn(api, "POST").mockResolvedValue({
      data: { message: "Signed out." },
      error: undefined,
      response: new Response(null, { status: 200 }),
    });

    render(
      <MemoryRouter initialEntries={["/home"]}>
        <App />
      </MemoryRouter>,
    );
    const user = userEvent.setup();
    await screen.findByRole("heading", { name: "Home" });
    await user.click(screen.getByRole("button", { name: "Log out" }));
    await user.click(screen.getAllByRole("button", { name: "Log out" })[1]);

    await waitFor(() => expect(post).toHaveBeenCalledWith("/auth/logout"));
    expect(await screen.findByRole("heading", { name: "Sign in to Midea" })).toBeInTheDocument();
    expect(getSessionToken()).toBeFalsy();
  });

  it("[AC-008] redirects to sign in when the session has expired", async () => {
    setSessionToken(crypto.randomUUID());
    vi.spyOn(api, "GET").mockResolvedValue({
      data: undefined,
      error: { code: "AUTH_REQUIRED", message: "Sign in to continue." },
      response: new Response(null, { status: 401 }),
    });

    render(
      <MemoryRouter initialEntries={["/home"]}>
        <App />
      </MemoryRouter>,
    );

    expect(await screen.findByRole("heading", { name: "Sign in to Midea" })).toBeInTheDocument();
    expect(getSessionToken()).toBeFalsy();
  });
});
