// @ts-nocheck -- generated from the approved design under its JS runtime contract; not hand-written TypeScript.
/* eslint-disable @typescript-eslint/no-unused-vars */
import React from "react";
import { useSearchParams } from "react-router-dom";

import * as UI from "@/lib/ui";
import { Icons } from "@/lib/icons";
import { brand } from "@/lib/brand";
import { useNavigate } from "@/lib/navigate";
import { api } from "@/api/client";
import { setSessionToken } from "@/lib/api";

const { Button, Card, CardContent, Input, Label, Badge, Tabs, Stat } = UI;

const { Check, Upload } = Icons;

// Midea - Sign in & sign up (route: auth). Shown before sign-in: full page, no app shell.
const LINE = brand.neutralColor + "33";
const TINT = brand.accentColor + "12";
const EASE = "cubic-bezier(0.23,1,0.32,1)";
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const USERNAME_RE = /^[a-z0-9._]{3,20}$/;

const UPLOADS = [
  { d: "Sa", n: 1284 },
  { d: "Su", n: 1502 },
  { d: "Mo", n: 1196 },
  { d: "Tu", n: 1744 },
  { d: "We", n: 2031 },
  { d: "Th", n: 2488 },
  { d: "Fr", n: 1903, today: true },
];
const PEAK = 2488;

const Field = ({ id, label, type, value, onChange, error, hint, autoComplete, trailing }) => {
  const describedBy = [hint ? id + "-hint" : null, error ? id + "-error" : null]
    .filter(Boolean)
    .join(" ");
  return (
    <div>
      <div className="flex items-center justify-between gap-2">
        <Label
          htmlFor={id}
          className="text-[12px] font-semibold"
          style={{ color: brand.primaryColor }}
        >
          {label}
        </Label>
        {trailing || null}
      </div>
      {hint ? (
        <p
          id={id + "-hint"}
          className="mt-1 text-[12px] leading-[1.5]"
          style={{ color: brand.neutralColor }}
        >
          {hint}
        </p>
      ) : null}
      <Input
        id={id}
        type={type || "text"}
        value={value}
        autoComplete={autoComplete}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy || undefined}
        className="mi-f mt-1.5 h-11 w-full border px-3 text-[14px]"
        style={{
          borderRadius: 1,
          borderColor: error ? brand.primaryColor : LINE,
          backgroundColor: brand.backgroundColor,
          color: brand.primaryColor,
          transition: "border-color 150ms " + EASE,
        }}
      />
      {error ? (
        <p
          id={id + "-error"}
          className="mt-1.5 flex items-start gap-1.5 text-[12px] leading-[1.5]"
          style={{ color: brand.primaryColor }}
        >
          <Icons.AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </p>
      ) : null}
    </div>
  );
};

const Primary = ({ children, busy, onClick, type }) => (
  <Button
    type={type || "submit"}
    onClick={onClick}
    disabled={!!busy}
    aria-busy={busy ? true : undefined}
    className="mi-f mi-primary h-11 w-full text-[14px] font-semibold"
    style={{
      backgroundColor: brand.accentColor,
      color: brand.backgroundColor,
      borderRadius: 1,
      border: "1px solid " + brand.accentColor,
      opacity: busy ? 0.7 : 1,
      transition: "opacity 150ms " + EASE + ", filter 150ms " + EASE,
    }}
  >
    {children}
  </Button>
);

const Quiet = ({ children, onClick, icon }) => (
  <Button
    type="button"
    onClick={onClick}
    className="mi-f mi-ghost flex h-11 w-full items-center justify-center gap-1.5 bg-transparent text-[14px] font-medium"
    style={{
      borderRadius: 1,
      border: "1px solid " + LINE,
      color: brand.primaryColor,
      transition: "background-color 150ms " + EASE,
    }}
  >
    {icon || null}
    <span>{children}</span>
  </Button>
);

export default function Screen() {
  const navigate = useNavigate();
  const [mode, setMode] = React.useState("signin");
  const [notice, setNotice] = React.useState("signed-out");
  const [busy, setBusy] = React.useState("");
  const [signIn, setSignIn] = React.useState({ email: "", password: "" });
  const [signInErr, setSignInErr] = React.useState({});
  const [signUp, setSignUp] = React.useState({ username: "", email: "", password: "" });
  const [signUpErr, setSignUpErr] = React.useState({});
  const [createdUser, setCreatedUser] = React.useState("");
  const [resetEmail, setResetEmail] = React.useState("");
  const [resetErr, setResetErr] = React.useState("");
  const [resetMessage, setResetMessage] = React.useState("");
  const [resentAt, setResentAt] = React.useState("");
  const [pw, setPw] = React.useState({ a: "", b: "" });
  const [pwErr, setPwErr] = React.useState({});
  const [searchParams] = useSearchParams();
  const resetToken = searchParams.get("token") || "";

  React.useEffect(() => {
    if (resetToken) setMode("reset-confirm");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const uname = signUp.username.trim().toLowerCase();
  const unameShape = USERNAME_RE.test(uname);

  const onSignIn = async (e) => {
    e.preventDefault();
    const err = {};
    if (!signIn.email.trim()) err.email = "Enter the email you signed up with.";
    else if (!EMAIL_RE.test(signIn.email.trim()))
      err.email = "Enter an email like name@example.com.";
    if (!signIn.password) err.password = "Enter your password.";
    setSignInErr(err);
    if (Object.keys(err).length) return;
    setBusy("signin");
    try {
      const { data, error } = await api.POST("/auth/login", {
        body: { email: signIn.email.trim(), password: signIn.password },
      });
      if (error) {
        const message =
          (error && "message" in error && error.message) ||
          "That email and password don't match an account. Check both and try again.";
        setSignInErr({ form: message });
        return;
      }
      setSessionToken(data.token);
      navigate("home");
    } finally {
      setBusy("");
    }
  };

  const onSignUp = async (e) => {
    e.preventDefault();
    const err = {};
    if (!uname) err.username = "Pick a username. It becomes your profile link.";
    else if (!unameShape)
      err.username = "Use 3 to 20 lowercase letters, numbers, dots or underscores.";
    if (!signUp.email.trim()) err.email = "Enter your email.";
    else if (!EMAIL_RE.test(signUp.email.trim()))
      err.email = "Enter an email like name@example.com.";
    if (!signUp.password) err.password = "Enter a password.";
    else if (signUp.password.length < 8) err.password = "Use at least 8 characters.";
    setSignUpErr(err);
    if (Object.keys(err).length) return;
    setBusy("signup");
    try {
      const { data, error } = await api.POST("/auth/signup", {
        body: {
          email: signUp.email.trim(),
          password: signUp.password,
          username: uname,
        },
      });
      if (error) {
        const code = error && "code" in error ? error.code : undefined;
        const message =
          (error && "message" in error && error.message) || "Something went wrong. Try again.";
        if (code === "USERNAME_TAKEN") setSignUpErr({ username: message });
        else if (code === "EMAIL_IN_USE") setSignUpErr({ email: message });
        else setSignUpErr({ form: message });
        return;
      }
      setSessionToken(data.token);
      setCreatedUser(data.username);
    } finally {
      setBusy("");
    }
  };

  const onResetRequest = async (e) => {
    e.preventDefault();
    if (!resetEmail.trim()) return setResetErr("Enter the email on your account.");
    if (!EMAIL_RE.test(resetEmail.trim()))
      return setResetErr("Enter an email like name@example.com.");
    setResetErr("");
    setBusy("reset");
    try {
      const { data, error } = await api.POST("/auth/password-reset/request", {
        body: { email: resetEmail.trim() },
      });
      if (error) {
        const message =
          (error && "message" in error && error.message) || "Something went wrong. Try again.";
        setResetErr(message);
        return;
      }
      setResetMessage(data.message);
      setMode("reset-sent");
    } finally {
      setBusy("");
    }
  };

  const onResendReset = async () => {
    setBusy("reset");
    try {
      const { data, error } = await api.POST("/auth/password-reset/request", {
        body: { email: resetEmail.trim() },
      });
      if (!error) {
        setResetMessage(data.message);
        setResentAt(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }));
      }
    } finally {
      setBusy("");
    }
  };

  const onResetConfirm = async (e) => {
    e.preventDefault();
    const err = {};
    if (pw.a.length < 8) err.a = "Use at least 8 characters.";
    if (pw.b !== pw.a) err.b = "Both passwords must match.";
    setPwErr(err);
    if (Object.keys(err).length) return;
    setBusy("confirm");
    try {
      const { error } = await api.POST("/auth/password-reset/confirm", {
        body: { token: resetToken, newPassword: pw.a },
      });
      if (error) {
        const code = error && "code" in error ? error.code : undefined;
        const message =
          (error && "message" in error && error.message) || "Something went wrong. Try again.";
        if (code === "RESET_TOKEN_INVALID") {
          setResetErr(message);
          setMode("reset-expired");
        } else {
          setPwErr({ form: message });
        }
        return;
      }
      setPw({ a: "", b: "" });
      setMode("signin");
      setNotice("password-updated");
      setSignIn((s) => ({ ...s, email: resetEmail.trim() || s.email, password: "" }));
    } finally {
      setBusy("");
    }
  };

  const goReset = () => {
    setMode("reset-request");
    setResetErr("");
    setResetEmail(signIn.email.trim());
  };

  const backToSignIn = () => {
    setMode("signin");
    setSignInErr({});
  };

  const NOTICES = {
    "signed-out": {
      icon: <Icons.Clock className="h-4 w-4 shrink-0" aria-hidden="true" />,
      text: "You're signed out. The session on this browser ended after 14 days without activity.",
    },
    "password-updated": {
      icon: <Icons.CheckCircle className="h-4 w-4 shrink-0" aria-hidden="true" />,
      text: "Password updated. Sign in with the new one. The old reset link no longer works.",
    },
  };
  const activeNotice = mode === "signin" && notice ? NOTICES[notice] : null;

  const heading =
    createdUser && mode === "signup"
      ? "You're on Midea"
      : mode === "signup"
        ? "Create your Midea account"
        : mode === "signin"
          ? "Sign in to Midea"
          : mode === "reset-sent"
            ? "Check your inbox"
            : mode === "reset-expired"
              ? "That link has expired"
              : mode === "reset-confirm"
                ? "Set a new password"
                : "Reset your password";

  const sub =
    createdUser && mode === "signup"
      ? "Your profile is live. Upload a photo and it shows up for anyone who follows you."
      : mode === "signup"
        ? "Your username is your profile link and how friends find you in search."
        : mode === "signin"
          ? "Your feed holds photos from people you follow, newest first. Nothing else."
          : mode === "reset-sent"
            ? "The link works once and stops working 60 minutes after it was sent."
            : mode === "reset-expired"
              ? "Reset links last 60 minutes and can only be opened once."
              : mode === "reset-confirm"
                ? "Choose a password of 8 characters or more. It replaces the old one everywhere."
                : "We'll email a single-use link. If the address has no account, no email is sent.";

  return (
    <div
      className="min-h-screen w-full"
      style={{
        backgroundColor: brand.backgroundColor,
        color: brand.primaryColor,
        fontFamily: brand.fontBody,
      }}
    >
      <style>{`
        .mi-f:focus-visible{outline:2px solid ${brand.accentColor};outline-offset:2px}
        .mi-in:focus-within{}
        .mi-primary:hover:not(:disabled){filter:brightness(1.14)}
        .mi-primary:active:not(:disabled){filter:brightness(0.92)}
        .mi-ghost:hover{background-color:${TINT}}
        .mi-link{text-decoration:underline;text-underline-offset:3px}
        .mi-enter{animation:miIn 300ms ${EASE} both}
        @keyframes miIn{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}
        @keyframes miBar{from{transform:scaleX(0)}to{transform:scaleX(1)}}
        .mi-bar{transform-origin:left;animation:miBar 900ms ${EASE} infinite}
        @media (prefers-reduced-motion:reduce){.mi-enter,.mi-bar{animation:none}*{transition-duration:1ms!important}}
      `}</style>

      <div className="mx-auto flex min-h-screen max-w-[1280px] flex-col lg:flex-row">
        {/* Fixed side column: what the network did this week */}
        <aside
          className="w-full border-b p-4 lg:w-[360px] lg:shrink-0 lg:border-b-0 lg:border-r"
          style={{ borderColor: LINE }}
        >
          <div className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className="inline-block"
              style={{ width: 12, height: 12, borderRadius: 1, backgroundColor: brand.accentColor }}
            />
            <span className="text-[16px] font-semibold tracking-tight">Midea</span>
          </div>
          <p
            className="mt-3 max-w-[46ch] text-[14px] leading-[1.6]"
            style={{ color: brand.neutralColor }}
          >
            A small photo network. Follow the people you actually know, share JPG or PNG up to 5 MB,
            and keep the feed in order: newest first.
          </p>

          <div className="my-4 border-t" style={{ borderColor: LINE }} />

          <figure className="m-0">
            <h2 className="text-[14px] font-semibold">Uploads per day</h2>
            <p className="mt-1 text-[12px]" style={{ color: brand.neutralColor }}>
              12 to 18 December 2026
            </p>
            <div
              className="mt-3 flex items-end gap-1.5"
              style={{ height: 72 }}
              role="img"
              aria-label="Bar chart of photo uploads per day from 12 to 18 December 2026: Saturday 1,284; Sunday 1,502; Monday 1,196; Tuesday 1,744; Wednesday 2,031; Thursday 2,488; Friday 1,903 so far today."
            >
              {UPLOADS.map((u) => (
                <div
                  key={u.d}
                  className="flex flex-1 flex-col items-center justify-end gap-1.5"
                  style={{ height: 72 }}
                >
                  <div
                    className="w-full"
                    style={{
                      height: Math.round((u.n / PEAK) * 56),
                      borderRadius: 1,
                      backgroundColor: u.today ? brand.accentColor : brand.accentColor + "40",
                      borderBottom: u.today ? "none" : "1px solid " + brand.accentColor + "55",
                    }}
                  />
                  <span className="text-[12px]" style={{ color: brand.neutralColor }}>
                    {u.d}
                  </span>
                </div>
              ))}
            </div>
            <figcaption
              className="mt-2 text-[12px] leading-[1.5]"
              style={{ color: brand.neutralColor }}
            >
              Peak 2,488 on Thursday. Today, in solid green, is still counting.
            </figcaption>
          </figure>

          <div
            className="mt-4 grid grid-cols-2 gap-2"
            style={{ fontVariantNumeric: "tabular-nums" }}
          >
            <div className="border" style={{ borderColor: LINE, borderRadius: 1 }}>
              <Stat
                label="Photos this week"
                value="11,148"
                hint="802 more than last week"
                className="p-3"
              />
            </div>
            <div className="border" style={{ borderColor: LINE, borderRadius: 1 }}>
              <Stat
                label="New accounts today"
                value="326"
                hint="Open to anyone, no invite"
                className="p-3"
              />
            </div>
          </div>

          <p
            className="mt-3 flex items-center gap-1.5 text-[12px]"
            style={{ color: brand.neutralColor }}
          >
            <Icons.Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
            Counts refresh hourly. Last update 09:00 CET.
          </p>
        </aside>

        {/* Form column */}
        <main className="flex flex-1 items-start justify-center p-4 lg:items-center">
          <div className="w-full max-w-[420px]">
            <h1 className="text-[20px] font-semibold tracking-tight">{heading}</h1>
            <p className="mt-1.5 text-[14px] leading-[1.6]" style={{ color: brand.neutralColor }}>
              {sub}
            </p>

            {activeNotice ? (
              <div
                className="mi-enter mt-4 flex items-start gap-2 border p-3 text-[12px] leading-[1.5]"
                style={{ borderColor: LINE, borderRadius: 1, backgroundColor: TINT }}
                role="status"
              >
                <span style={{ color: brand.accentColor }}>{activeNotice.icon}</span>
                <span className="flex-1">{activeNotice.text}</span>
                <Button
                  type="button"
                  aria-label="Dismiss this message"
                  onClick={() => setNotice("")}
                  className="mi-f -m-1 h-6 w-6 shrink-0 bg-transparent p-0"
                  style={{ color: brand.neutralColor, borderRadius: 1 }}
                >
                  <Icons.X className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>
            ) : null}

            <Card
              className="mt-4 border"
              style={{ borderColor: LINE, borderRadius: 1, boxShadow: "none" }}
            >
              {busy ? (
                <div aria-hidden="true" style={{ height: 2, backgroundColor: LINE }}>
                  <div className="mi-bar h-full" style={{ backgroundColor: brand.accentColor }} />
                </div>
              ) : null}
              <CardContent className="p-4">
                {mode === "signin" || mode === "signup" ? (
                  <Tabs
                    tabs={[
                      { key: "signin", label: "Sign in" },
                      { key: "signup", label: "Create account" },
                    ]}
                    active={mode}
                    onChange={(k) => {
                      setMode(k);
                      setCreatedUser("");
                    }}
                    className="mb-4"
                  />
                ) : (
                  <div className="mb-4">
                    <Button
                      type="button"
                      onClick={backToSignIn}
                      className="mi-f mi-ghost flex h-11 items-center gap-1.5 bg-transparent px-2 text-[14px] font-medium"
                      style={{ borderRadius: 1, color: brand.primaryColor }}
                    >
                      <Icons.ArrowLeft className="h-4 w-4" aria-hidden="true" />
                      Back to sign in
                    </Button>
                  </div>
                )}

                {/* SIGN IN */}
                {mode === "signin" ? (
                  <form onSubmit={onSignIn} noValidate className="space-y-4">
                    <h2 className="sr-only">Sign in with your email and password</h2>
                    {signInErr.form ? (
                      <p
                        role="alert"
                        className="mi-enter flex items-start gap-2 border p-3 text-[12px] leading-[1.5]"
                        style={{ borderColor: brand.primaryColor, borderRadius: 1 }}
                      >
                        <Icons.AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>{signInErr.form}</span>
                      </p>
                    ) : null}
                    <Field
                      id="signin-email"
                      label="Email"
                      type="email"
                      autoComplete="email"
                      value={signIn.email}
                      hint="Remembered from your last sign-in on this browser."
                      onChange={(v) => setSignIn({ ...signIn, email: v })}
                      error={signInErr.email}
                    />
                    <Field
                      id="signin-password"
                      label="Password"
                      type="password"
                      autoComplete="current-password"
                      value={signIn.password}
                      onChange={(v) => setSignIn({ ...signIn, password: v })}
                      error={signInErr.password}
                    />
                    <Primary busy={busy === "signin"}>
                      {busy === "signin" ? "Checking your details" : "Sign in"}
                    </Primary>
                    <div className="border-t pt-4" style={{ borderColor: LINE }}>
                      <Quiet onClick={goReset}>Forgot your password?</Quiet>
                      <p
                        className="mt-3 text-[12px] leading-[1.5]"
                        style={{ color: brand.neutralColor }}
                      >
                        Sessions stay signed in for 14 days on this browser, then ask again.
                      </p>
                    </div>
                  </form>
                ) : null}

                {/* SIGN UP */}
                {mode === "signup" && !createdUser ? (
                  <form onSubmit={onSignUp} noValidate className="space-y-4">
                    <h2 className="sr-only">Create an account</h2>
                    {signUpErr.form ? (
                      <p
                        role="alert"
                        className="mi-enter flex items-start gap-2 border p-3 text-[12px] leading-[1.5]"
                        style={{ borderColor: brand.primaryColor, borderRadius: 1 }}
                      >
                        <Icons.AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>{signUpErr.form}</span>
                      </p>
                    ) : null}
                    <Field
                      id="su-username"
                      label="Username"
                      autoComplete="username"
                      value={signUp.username}
                      hint="midea.app/yourname. Lowercase letters, numbers, dots or underscores."
                      onChange={(v) => setSignUp({ ...signUp, username: v })}
                      error={signUpErr.username}
                    />
                    <Field
                      id="su-email"
                      label="Email"
                      type="email"
                      autoComplete="email"
                      value={signUp.email}
                      onChange={(v) => setSignUp({ ...signUp, email: v })}
                      error={signUpErr.email}
                    />
                    <Field
                      id="su-password"
                      label="Password"
                      type="password"
                      autoComplete="new-password"
                      value={signUp.password}
                      hint="8 characters or more. We store it hashed, never as text."
                      onChange={(v) => setSignUp({ ...signUp, password: v })}
                      error={signUpErr.password}
                    />
                    {signUpErr.email && signUpErr.email.indexOf("already in use") > -1 ? (
                      <Quiet
                        onClick={() => {
                          setMode("signin");
                          setSignIn({ email: signUp.email, password: "" });
                        }}
                      >
                        Sign in with {signUp.email}
                      </Quiet>
                    ) : null}
                    <Primary busy={busy === "signup"}>
                      {busy === "signup" ? "Creating your account" : "Create account"}
                    </Primary>
                  </form>
                ) : null}

                {/* SIGN UP SUCCESS */}
                {mode === "signup" && createdUser ? (
                  <div className="mi-enter space-y-4">
                    <div className="flex items-start gap-2">
                      <Icons.CheckCircle
                        className="h-4 w-4 shrink-0"
                        aria-hidden="true"
                        style={{ color: brand.accentColor }}
                      />
                      <p className="text-[14px] leading-[1.6]">
                        You're signed in as <strong>@{createdUser}</strong>. Follow a few people and
                        your feed fills up.
                      </p>
                    </div>
                    <Primary type="button" onClick={() => navigate("home")}>
                      Go to my feed
                    </Primary>
                  </div>
                ) : null}

                {/* RESET REQUEST */}
                {mode === "reset-request" ? (
                  <form onSubmit={onResetRequest} noValidate className="space-y-4">
                    <h2 className="sr-only">Request a password reset email</h2>
                    <Field
                      id="reset-email"
                      label="Email"
                      type="email"
                      autoComplete="email"
                      value={resetEmail}
                      onChange={setResetEmail}
                      error={resetErr}
                    />
                    <Primary busy={busy === "reset"}>
                      {busy === "reset" ? "Sending the link" : "Email me a reset link"}
                    </Primary>
                  </form>
                ) : null}

                {/* RESET SENT */}
                {mode === "reset-sent" ? (
                  <div className="mi-enter space-y-4">
                    <div className="flex items-start gap-2" role="status">
                      <Icons.CheckCircle
                        className="h-4 w-4 shrink-0"
                        aria-hidden="true"
                        style={{ color: brand.accentColor }}
                      />
                      <p className="text-[14px] leading-[1.6]">{resetMessage}</p>
                    </div>
                    <div className="space-y-2 border-t pt-4" style={{ borderColor: LINE }}>
                      <Quiet onClick={onResendReset}>Send it again</Quiet>
                      {resentAt ? (
                        <p
                          className="text-[12px]"
                          style={{ color: brand.neutralColor, fontVariantNumeric: "tabular-nums" }}
                        >
                          Sent again at {resentAt}. Earlier links stopped working.
                        </p>
                      ) : null}
                    </div>
                  </div>
                ) : null}

                {/* RESET LINK EXPIRED */}
                {mode === "reset-expired" ? (
                  <div className="mi-enter space-y-4">
                    <div
                      className="flex items-start gap-2 border p-3"
                      role="alert"
                      style={{ borderColor: brand.primaryColor, borderRadius: 1 }}
                    >
                      <Icons.AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <p className="text-[14px] leading-[1.6]">{resetErr}</p>
                    </div>
                    <Primary
                      type="button"
                      onClick={() => {
                        setResetErr("");
                        setMode("reset-request");
                      }}
                    >
                      Send a new reset email
                    </Primary>
                  </div>
                ) : null}

                {/* RESET CONFIRM */}
                {mode === "reset-confirm" ? (
                  <form onSubmit={onResetConfirm} noValidate className="space-y-4">
                    <h2 className="sr-only">Choose a new password</h2>
                    {pwErr.form ? (
                      <p
                        role="alert"
                        className="mi-enter flex items-start gap-2 border p-3 text-[12px] leading-[1.5]"
                        style={{ borderColor: brand.primaryColor, borderRadius: 1 }}
                      >
                        <Icons.AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>{pwErr.form}</span>
                      </p>
                    ) : null}
                    <Field
                      id="pw-new"
                      label="New password"
                      type="password"
                      autoComplete="new-password"
                      value={pw.a}
                      hint="8 characters or more."
                      onChange={(v) => setPw({ ...pw, a: v })}
                      error={pwErr.a}
                    />
                    <Field
                      id="pw-confirm"
                      label="New password again"
                      type="password"
                      autoComplete="new-password"
                      value={pw.b}
                      onChange={(v) => setPw({ ...pw, b: v })}
                      error={pwErr.b}
                    />
                    <Primary busy={busy === "confirm"}>
                      {busy === "confirm" ? "Saving your password" : "Save password and sign in"}
                    </Primary>
                  </form>
                ) : null}
              </CardContent>
            </Card>

            <p className="mt-4 text-[12px] leading-[1.5]" style={{ color: brand.neutralColor }}>
              Trouble getting in? Write to help@midea.app and name the username on the account.
            </p>
          </div>
        </main>
      </div>
    </div>
  );
}
