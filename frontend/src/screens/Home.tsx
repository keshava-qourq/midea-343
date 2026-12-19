// @ts-nocheck -- generated from the approved design under its JS runtime contract; not hand-written TypeScript.
/* eslint-disable @typescript-eslint/no-unused-vars */
import React from "react";

import * as UI from "@/lib/ui";
import { Icons } from "@/lib/icons";
import { brand } from "@/lib/brand";
import { useNavigate } from "@/lib/navigate";
import { api } from "@/api/client";
import { clearSessionToken, getSessionToken } from "@/lib/api";

const { Button, Input, Textarea, Label, Select, Avatar, Separator, Stat, Empty } = UI;

const { Check, X, Users, Bell, Home, FileText, Clock, Upload, AlertCircle, CheckCircle } = Icons;

// Home: feed from followed users, inline likes and comments, upload composer, notification tray, log out.
const ME = { username: "maren.koster", display_name: "Maren Koster" };
const CAPTION_MAX = 180;
const COMMENT_MAX = 280;
const MAX_BYTES = 5 * 1024 * 1024;
const HAIR = brand.neutralColor + "33";
const MUTED = brand.neutralColor;

const SEED_POSTS = [
  {
    id: "ph_8142",
    username: "jonas.reitsma",
    display_name: "Jonas Reitsma",
    caption: "Ferry out of Terschelling. The light held for about four minutes.",
    like_count: 38,
    liked: false,
    created_at: "Today, 08:12",
    comments: [
      { id: "c_511", author: "helene.dubois", body: "That horizon line is perfect." },
      { id: "c_512", author: "sam.oko", body: "Which ferry, the 07:30?" },
    ],
    comment_count: 4,
  },
  {
    id: "ph_8139",
    username: "ana.bezerra",
    display_name: "Ana Bezerra",
    caption: "Cold brew, second attempt. The grind was still too fine.",
    like_count: 12,
    liked: true,
    created_at: "Today, 07:04",
    comments: [{ id: "c_509", author: "toby.m", body: "Coarser and 16 hours. Trust me." }],
    comment_count: 1,
  },
  {
    id: "ph_8131",
    username: "toby.m",
    display_name: "Toby Mwangi",
    caption: "Bike repair on the kitchen table again. New chain, same old frame from 2009.",
    like_count: 64,
    liked: false,
    created_at: "Yesterday, 21:36",
    comments: [
      { id: "c_498", author: "jonas.reitsma", body: "The frame will outlive us both." },
      { id: "c_499", author: "ana.bezerra", body: "Kitchen table workshop is the only workshop." },
    ],
    comment_count: 9,
  },
  {
    id: "ph_8127",
    username: "helene.dubois",
    display_name: "Hélène Dubois",
    caption: "Market day in Sète. Bought more olives than any one person needs.",
    like_count: 97,
    liked: true,
    created_at: "Yesterday, 17:50",
    comments: [{ id: "c_487", author: "noor.haddad", body: "Which stall? I am there Saturday." }],
    comment_count: 14,
  },
  {
    id: "ph_8119",
    username: "sam.oko",
    display_name: "Sam Okonkwo",
    caption: "Rehearsal room, 23:00. Four takes before the bass line sat right.",
    like_count: 23,
    liked: false,
    created_at: "Tue 16 Dec, 23:14",
    comments: [],
    comment_count: 0,
  },
];

const SEED_NOTIFS = [
  {
    id: "n_91",
    type: "like",
    actor: "helene.dubois",
    text: "liked your photo “Frost on the balcony rail”",
    at: "Today, 09:41",
    is_read: false,
  },
  {
    id: "n_90",
    type: "comment",
    actor: "toby.m",
    text: "commented: “That lens is doing a lot of work.”",
    at: "Today, 08:58",
    is_read: false,
  },
  {
    id: "n_89",
    type: "follow",
    actor: "ana.bezerra",
    text: "started following you",
    at: "Today, 07:12",
    is_read: false,
  },
  {
    id: "n_88",
    type: "like",
    actor: "jonas.reitsma",
    text: "liked your photo “Nine trams, one platform”",
    at: "Yesterday, 22:04",
    is_read: true,
  },
  {
    id: "n_87",
    type: "comment",
    actor: "noor.haddad",
    text: "commented: “Which market is this?”",
    at: "Yesterday, 15:30",
    is_read: true,
  },
];

const FEED_STATES = [
  { value: "ready", label: "Ready" },
  { value: "loading", label: "Loading" },
  { value: "empty", label: "Empty, no follows" },
  { value: "error", label: "Feed error" },
  { value: "stale", label: "Offline, cached" },
];

const CSS = `
.mf:focus-visible{outline:2px solid ${brand.accentColor};outline-offset:2px;border-radius:1px}
@keyframes mfRise{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
@keyframes mfFade{from{opacity:0}to{opacity:1}}
.mfRise{animation:mfRise 300ms cubic-bezier(.23,1,.32,1)}
.mfFade{animation:mfFade 180ms cubic-bezier(.23,1,.32,1)}
@media (prefers-reduced-motion: reduce){.mfRise,.mfFade{animation:none}}
`;

function frameStyle(i) {
  const a = [40, 28, 34, 22, 31][i % 5];
  const b = [18, 12, 22, 14, 16][i % 5];
  return {
    backgroundColor: brand.neutralColor + "14",
    backgroundImage:
      "linear-gradient(" +
      (118 + i * 29) +
      "deg, " +
      brand.accentColor +
      a +
      " 0%, " +
      brand.primaryColor +
      b +
      " 58%, " +
      brand.accentColor +
      "10 100%)",
  };
}

function PhotoFrame({ index, alt, id, tag }) {
  return (
    <div
      className="relative aspect-[4/3] w-full"
      style={frameStyle(index)}
      role="img"
      aria-label={alt}
    >
      <div
        className="absolute inset-2 border"
        style={{ borderColor: brand.backgroundColor + "66" }}
      />
      <span
        className="absolute bottom-3 left-3 px-2 py-1 text-xs"
        style={{
          backgroundColor: brand.backgroundColor,
          color: brand.primaryColor,
          fontVariantNumeric: "tabular-nums",
        }}
      >
        {id}
      </span>
      {tag ? (
        <span
          className="absolute bottom-3 right-3 px-2 py-1 text-xs"
          style={{ backgroundColor: brand.backgroundColor, color: MUTED }}
        >
          {tag}
        </span>
      ) : null}
    </div>
  );
}

function Post({ post, index, onToggleLike, onAddComment }) {
  const [draft, setDraft] = React.useState("");
  const [err, setErr] = React.useState("");
  const inputRef = React.useRef(null);
  const fieldId = "comment-" + post.id;

  const submit = (e) => {
    e.preventDefault();
    const body = draft.trim();
    if (!body) {
      setErr("Write something before posting.");
      return;
    }
    if (body.length > COMMENT_MAX) {
      setErr(
        "That is " +
          body.length +
          " characters. Trim " +
          (body.length - COMMENT_MAX) +
          " to fit 280.",
      );
      return;
    }
    setErr("");
    setDraft("");
    onAddComment(post.id, body);
  };

  return (
    <article
      className={"border " + (post.isNew ? "mfRise" : "")}
      style={{ borderColor: HAIR, borderRadius: 1 }}
    >
      <header className="flex items-center gap-3 p-4">
        <Avatar name={post.display_name} />
        <div className="min-w-0">
          <button
            type="button"
            onClick={() => navigate("profile")}
            className="mf block truncate text-sm font-semibold hover:underline"
            style={{ color: brand.primaryColor }}
          >
            {post.display_name}
          </button>
          <span className="block truncate text-xs" style={{ color: MUTED }}>
            @{post.username}
          </span>
        </div>
        <span
          className="ml-auto shrink-0 text-xs"
          style={{ color: MUTED, fontVariantNumeric: "tabular-nums" }}
        >
          {post.created_at}
        </span>
      </header>

      <PhotoFrame
        index={index}
        id={post.id}
        alt={"Photo by " + post.display_name + ": " + post.caption}
        tag={post.exif_stripped ? "Location data removed" : null}
      />

      <div className="space-y-3 p-4">
        <p className="text-sm leading-relaxed" style={{ color: brand.primaryColor }}>
          {post.caption}
        </p>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            aria-pressed={post.liked}
            onClick={() => onToggleLike(post.id)}
            className="mf inline-flex min-h-[36px] items-center gap-2 rounded-full border px-3 text-sm transition-colors duration-150"
            style={{
              borderColor: post.liked ? brand.accentColor : HAIR,
              backgroundColor: post.liked ? brand.accentColor : "transparent",
              color: post.liked ? brand.backgroundColor : brand.primaryColor,
            }}
          >
            {post.liked ? <Check size={14} aria-hidden="true" /> : null}
            {post.liked ? "Liked" : "Like"}
            <span style={{ fontVariantNumeric: "tabular-nums" }}>{post.like_count}</span>
          </button>
          <button
            type="button"
            onClick={() => inputRef.current && inputRef.current.focus()}
            className="mf inline-flex min-h-[36px] items-center gap-2 rounded-full border px-3 text-sm"
            style={{ borderColor: HAIR, color: brand.primaryColor }}
          >
            Comment <span style={{ fontVariantNumeric: "tabular-nums" }}>{post.comment_count}</span>
          </button>
          <Button
            variant="ghost"
            size="sm"
            className="mf ml-auto"
            onClick={() => navigate("photo-detail")}
          >
            Open photo
          </Button>
        </div>

        {post.comments.length > 0 ? (
          <ul className="space-y-2">
            {post.comments.slice(-2).map((c) => (
              <li key={c.id} className="text-sm">
                <span className="font-semibold" style={{ color: brand.primaryColor }}>
                  @{c.author}
                </span>{" "}
                <span style={{ color: MUTED }}>{c.body}</span>
              </li>
            ))}
          </ul>
        ) : null}
        {post.comment_count > post.comments.slice(-2).length ? (
          <button
            type="button"
            onClick={() => navigate("photo-detail")}
            className="mf text-xs underline"
            style={{ color: MUTED }}
          >
            View all {post.comment_count} comments
          </button>
        ) : null}

        <form onSubmit={submit} className="space-y-2 border-t pt-3" style={{ borderColor: HAIR }}>
          <Label htmlFor={fieldId} className="text-xs" style={{ color: MUTED }}>
            Add a comment as @{ME.username}
          </Label>
          <div className="flex gap-2">
            <Input
              id={fieldId}
              ref={inputRef}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Say something useful"
              aria-invalid={err ? "true" : undefined}
              aria-describedby={err ? fieldId + "-err" : undefined}
              className="mf flex-1"
            />
            <Button type="submit" variant="secondary" size="md" className="mf">
              Post
            </Button>
          </div>
          {err ? (
            <p
              id={fieldId + "-err"}
              role="alert"
              className="flex items-center gap-2 text-xs"
              style={{ color: brand.primaryColor }}
            >
              <AlertCircle size={14} aria-hidden="true" /> {err}
            </p>
          ) : draft.length > 0 ? (
            <p className="text-xs" style={{ color: MUTED, fontVariantNumeric: "tabular-nums" }}>
              {draft.length}/{COMMENT_MAX}
            </p>
          ) : null}
        </form>
      </div>
    </article>
  );
}

export default function Screen() {
  const navigate = useNavigate();
  const [posts, setPosts] = React.useState(SEED_POSTS);
  const [feedState, setFeedState] = React.useState("ready");
  const [notifs, setNotifs] = React.useState(SEED_NOTIFS);
  const [trayOpen, setTrayOpen] = React.useState(false);
  const [logoutOpen, setLogoutOpen] = React.useState(false);

  const [file, setFile] = React.useState(null);
  const [caption, setCaption] = React.useState("");
  const [upErr, setUpErr] = React.useState({});
  const [phase, setPhase] = React.useState("idle");
  const [progress, setProgress] = React.useState(0);

  const bellRef = React.useRef(null);
  const trayRef = React.useRef(null);
  const logoutRef = React.useRef(null);
  const fileInputRef = React.useRef(null);

  const unread = notifs.filter((n) => !n.is_read).length;

  React.useEffect(() => {
    let active = true;
    const checkSession = async () => {
      if (!getSessionToken()) {
        navigate("auth");
        return;
      }
      const { response } = await api.GET("/auth/me");
      if (!active) return;
      if (response.status === 401) {
        clearSessionToken();
        navigate("auth");
      }
    };
    checkSession();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once on mount only
  }, []);

  React.useEffect(() => {
    const onKey = (e) => {
      if (e.key !== "Escape") return;
      if (trayOpen) {
        setTrayOpen(false);
        if (bellRef.current) bellRef.current.focus();
      }
      if (logoutOpen) setLogoutOpen(false);
    };
    const onDown = (e) => {
      if (
        trayOpen &&
        trayRef.current &&
        !trayRef.current.contains(e.target) &&
        !bellRef.current.contains(e.target)
      )
        setTrayOpen(false);
      if (logoutOpen && logoutRef.current && !logoutRef.current.contains(e.target))
        setLogoutOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onDown);
    };
  }, [trayOpen, logoutOpen]);

  React.useEffect(() => {
    if (phase !== "uploading") return;
    const t = setInterval(() => setProgress((p) => Math.min(100, p + 20)), 180);
    return () => clearInterval(t);
  }, [phase]);

  React.useEffect(() => {
    if (phase !== "uploading" || progress < 100) return;
    setPosts((prev) => [
      {
        id: "ph_8147",
        username: ME.username,
        display_name: ME.display_name,
        caption: caption.trim() || "No caption",
        like_count: 0,
        liked: false,
        created_at: "Just now",
        comments: [],
        comment_count: 0,
        isNew: true,
        exif_stripped: true,
      },
      ...prev,
    ]);
    setPhase("done");
    setCaption("");
    setFile(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }, [phase, progress, caption]);

  const doLogout = async () => {
    try {
      await api.POST("/auth/logout");
    } finally {
      clearSessionToken();
      navigate("auth");
    }
  };

  const openTray = () => {
    const next = !trayOpen;
    setTrayOpen(next);
    if (next)
      setNotifs((ns) => ns.map((n) => (n.is_read ? n : { ...n, is_read: true, was_new: true })));
  };

  const toggleLike = (id) =>
    setPosts((prev) =>
      prev.map((p) =>
        p.id === id ? { ...p, liked: !p.liked, like_count: p.like_count + (p.liked ? -1 : 1) } : p,
      ),
    );

  const addComment = (id, body) =>
    setPosts((prev) =>
      prev.map((p) =>
        p.id === id
          ? {
              ...p,
              comments: p.comments.concat([{ id: "c_" + Date.now(), author: ME.username, body }]),
              comment_count: p.comment_count + 1,
            }
          : p,
      ),
    );

  const onFile = (e) => {
    const f = e.target.files && e.target.files[0];
    if (!f) {
      setFile(null);
      return;
    }
    if (f.type !== "image/jpeg" && f.type !== "image/png") {
      setFile(null);
      setUpErr({
        file: "JPG or PNG only. " + f.name + " is " + (f.type || "an unrecognised type") + ".",
      });
      return;
    }
    if (f.size > MAX_BYTES) {
      setFile(null);
      setUpErr({
        file: "That file is " + (f.size / 1048576).toFixed(1) + " MB. The limit is 5 MB.",
      });
      return;
    }
    setUpErr({});
    setPhase("idle");
    setFile({ name: f.name, size: f.size });
  };

  const submitUpload = (e) => {
    e.preventDefault();
    const errs = {};
    if (!file) errs.file = "Choose a JPG or PNG to upload.";
    if (caption.trim().length > CAPTION_MAX)
      errs.caption =
        "Captions stop at 180 characters. Remove " + (caption.trim().length - CAPTION_MAX) + ".";
    setUpErr(errs);
    if (Object.keys(errs).length) return;
    setProgress(0);
    setPhase("uploading");
  };

  const busy = phase === "uploading";

  return (
    <div
      className="mx-auto max-w-[1280px] p-4"
      style={{
        fontFamily: brand.fontBody,
        color: brand.primaryColor,
        backgroundColor: brand.backgroundColor,
      }}
    >
      <style>{CSS}</style>

      <header
        className="flex flex-wrap items-start justify-between gap-3 border-b pb-4"
        style={{ borderColor: HAIR }}
      >
        <div>
          <h1 className="text-xl font-semibold" style={{ fontFamily: brand.fontHeading }}>
            Home
          </h1>
          <p className="mt-1 text-sm" style={{ color: MUTED }}>
            Photos from the 86 people you follow on midea-343, newest first.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <button
              ref={bellRef}
              type="button"
              onClick={openTray}
              aria-expanded={trayOpen}
              aria-haspopup="dialog"
              className="mf inline-flex min-h-[40px] items-center gap-2 border px-3 text-sm"
              style={{ borderColor: HAIR, borderRadius: 1 }}
            >
              <Bell size={16} aria-hidden="true" />
              Notifications
              <span
                className="rounded-full px-2 text-xs"
                style={{
                  fontVariantNumeric: "tabular-nums",
                  backgroundColor: unread ? brand.accentColor : brand.neutralColor + "26",
                  color: unread ? brand.backgroundColor : MUTED,
                }}
              >
                {unread ? unread + " new" : "0"}
              </span>
            </button>
            {trayOpen ? (
              <div
                ref={trayRef}
                role="dialog"
                aria-label="Notifications"
                className="mfFade absolute right-0 z-20 mt-2 w-[340px] border bg-white"
                style={{
                  borderColor: HAIR,
                  borderRadius: 1,
                  boxShadow: "0 8px 24px " + brand.primaryColor + "1f",
                  backgroundColor: brand.backgroundColor,
                }}
              >
                <div
                  className="flex items-center justify-between border-b p-3"
                  style={{ borderColor: HAIR }}
                >
                  <h2 className="text-sm font-semibold">Activity</h2>
                  <button
                    type="button"
                    onClick={() => {
                      setTrayOpen(false);
                      bellRef.current.focus();
                    }}
                    className="mf p-1"
                    aria-label="Close notifications"
                  >
                    <X size={16} aria-hidden="true" />
                  </button>
                </div>
                <ul className="max-h-[320px] overflow-auto">
                  {notifs.map((n) => (
                    <li
                      key={n.id}
                      className="flex gap-3 border-b p-3 last:border-b-0"
                      style={{ borderColor: HAIR }}
                    >
                      <span className="mt-0.5" style={{ color: MUTED }} aria-hidden="true">
                        {n.type === "follow" ? (
                          <Users size={14} />
                        ) : n.type === "like" ? (
                          <CheckCircle size={14} />
                        ) : (
                          <FileText size={14} />
                        )}
                      </span>
                      <div className="min-w-0 text-sm">
                        <p>
                          <span className="font-semibold">@{n.actor}</span>{" "}
                          <span style={{ color: MUTED }}>{n.text}</span>
                        </p>
                        <p
                          className="mt-1 text-xs"
                          style={{ color: MUTED, fontVariantNumeric: "tabular-nums" }}
                        >
                          {n.at}
                          {n.was_new ? " · marked read just now" : ""}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>

          <div className="relative" ref={logoutRef}>
            <Button
              variant="ghost"
              size="md"
              className="mf"
              aria-expanded={logoutOpen}
              onClick={() => setLogoutOpen((v) => !v)}
            >
              Log out
            </Button>
            {logoutOpen ? (
              <div
                className="mfFade absolute right-0 z-20 mt-2 w-[280px] border p-3"
                style={{
                  borderColor: HAIR,
                  borderRadius: 1,
                  backgroundColor: brand.backgroundColor,
                  boxShadow: "0 8px 24px " + brand.primaryColor + "1f",
                }}
              >
                <p className="text-sm">
                  End this session? You will need your email and password to sign back in.
                </p>
                <div className="mt-3 flex gap-2">
                  <Button
                    size="sm"
                    className="mf"
                    style={{
                      backgroundColor: brand.primaryColor,
                      color: brand.backgroundColor,
                      borderRadius: 1,
                    }}
                    onClick={doLogout}
                  >
                    Log out
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="mf"
                    onClick={() => setLogoutOpen(false)}
                  >
                    Stay signed in
                  </Button>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </header>

      <section className="mt-4">
        <h2 className="sr-only">Your week at a glance</h2>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label="New in your feed" value={String(posts.length)} hint="since Tuesday" />
          <Stat label="People you follow" value="86" hint="+3 this week" />
          <Stat label="Likes on your photos" value="214" hint="last 7 days" />
          <Stat
            label="Unread notifications"
            value={String(unread)}
            hint={unread ? "open the tray to read" : "all caught up"}
          />
        </div>
      </section>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <section className="space-y-4 lg:col-span-2">
          <div className="flex items-baseline justify-between">
            <h2 className="text-base font-semibold">Your feed</h2>
            <span className="text-xs" style={{ color: MUTED }}>
              Newest first
            </span>
          </div>

          {feedState === "stale" ? (
            <p
              className="flex items-center gap-2 border p-3 text-sm"
              style={{ borderColor: HAIR, color: MUTED, borderRadius: 1 }}
            >
              <Clock size={14} aria-hidden="true" />
              Showing photos cached at 09:12. Reconnecting to midea-343.
            </p>
          ) : null}

          {feedState === "loading" ? (
            <div aria-busy="true" aria-live="polite" className="space-y-4">
              <p className="text-sm" style={{ color: MUTED }}>
                Loading photos from the people you follow.
              </p>
              {[0, 1].map((i) => (
                <div key={i} className="border" style={{ borderColor: HAIR, borderRadius: 1 }}>
                  <div className="flex items-center gap-3 p-4">
                    <div
                      className="h-10 w-10 animate-pulse rounded-full"
                      style={{ backgroundColor: brand.neutralColor + "26" }}
                    />
                    <div
                      className="h-3 w-40 animate-pulse"
                      style={{ backgroundColor: brand.neutralColor + "26" }}
                    />
                  </div>
                  <div
                    className="aspect-[4/3] w-full animate-pulse"
                    style={{ backgroundColor: brand.neutralColor + "1a" }}
                  />
                  <div className="space-y-2 p-4">
                    <div
                      className="h-3 w-3/4 animate-pulse"
                      style={{ backgroundColor: brand.neutralColor + "26" }}
                    />
                    <div
                      className="h-3 w-1/3 animate-pulse"
                      style={{ backgroundColor: brand.neutralColor + "26" }}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : feedState === "error" ? (
            <div className="border p-4" style={{ borderColor: HAIR, borderRadius: 1 }}>
              <h3 className="flex items-center gap-2 text-sm font-semibold">
                <AlertCircle size={16} aria-hidden="true" /> The feed stopped at 09:02
              </h3>
              <p className="mt-2 text-sm" style={{ color: MUTED }}>
                Photo storage did not answer in time, so the newest posts are missing. Your likes
                and comments were saved.
              </p>
              <Button
                size="sm"
                variant="secondary"
                className="mf mt-3"
                onClick={() => setFeedState("ready")}
              >
                Load the feed again
              </Button>
            </div>
          ) : feedState === "empty" ? (
            <Empty
              title="Your feed is quiet"
              description="You are not following anyone who has posted yet. Find people on Explore and their newest photos land here."
              action={
                <Button
                  className="mf"
                  style={{
                    backgroundColor: brand.accentColor,
                    color: brand.backgroundColor,
                    borderRadius: 1,
                  }}
                  onClick={() => navigate("explore")}
                >
                  Browse Explore
                </Button>
              }
            />
          ) : (
            posts.map((p, i) => (
              <Post
                key={p.id}
                post={p}
                index={i}
                onToggleLike={toggleLike}
                onAddComment={addComment}
              />
            ))
          )}
        </section>

        <aside className="space-y-4">
          <section className="border p-4" style={{ borderColor: HAIR, borderRadius: 1 }}>
            <h2 className="text-base font-semibold">Share a photo</h2>
            <p className="mt-1 text-xs" style={{ color: MUTED }}>
              JPG or PNG, up to 5 MB. Location data is stripped before it is stored.
            </p>

            <form onSubmit={submitUpload} className="mt-4 space-y-4" noValidate>
              <div className="space-y-2">
                <Label htmlFor="photo-file">Photo file</Label>
                <Input
                  id="photo-file"
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png"
                  onChange={onFile}
                  disabled={busy}
                  aria-invalid={upErr.file ? "true" : undefined}
                  aria-describedby={upErr.file ? "photo-file-err" : "photo-file-hint"}
                  className="mf w-full text-sm"
                />
                {file ? (
                  <p
                    id="photo-file-hint"
                    className="text-xs"
                    style={{ color: MUTED, fontVariantNumeric: "tabular-nums" }}
                  >
                    {file.name} · {(file.size / 1048576).toFixed(1)} MB
                  </p>
                ) : (
                  <p id="photo-file-hint" className="text-xs" style={{ color: MUTED }}>
                    Nothing selected yet.
                  </p>
                )}
                {upErr.file ? (
                  <p id="photo-file-err" role="alert" className="flex items-start gap-2 text-xs">
                    <AlertCircle size={14} aria-hidden="true" /> {upErr.file}
                  </p>
                ) : null}
              </div>

              <div className="space-y-2">
                <Label htmlFor="photo-caption">Caption</Label>
                <Textarea
                  id="photo-caption"
                  rows={3}
                  value={caption}
                  disabled={busy}
                  onChange={(e) => setCaption(e.target.value)}
                  placeholder="Where it was taken, or why it matters"
                  aria-invalid={upErr.caption ? "true" : undefined}
                  aria-describedby={upErr.caption ? "photo-caption-err" : "photo-caption-count"}
                  className="mf w-full"
                />
                <p
                  id="photo-caption-count"
                  className="text-xs"
                  style={{ color: MUTED, fontVariantNumeric: "tabular-nums" }}
                >
                  {caption.length}/{CAPTION_MAX}
                </p>
                {upErr.caption ? (
                  <p id="photo-caption-err" role="alert" className="flex items-start gap-2 text-xs">
                    <AlertCircle size={14} aria-hidden="true" /> {upErr.caption}
                  </p>
                ) : null}
              </div>

              {busy ? (
                <div className="space-y-2">
                  <p
                    className="text-xs"
                    style={{ color: MUTED, fontVariantNumeric: "tabular-nums" }}
                  >
                    Uploading and making a thumbnail, {progress}%
                  </p>
                  <div
                    role="progressbar"
                    aria-label="Upload progress"
                    aria-valuenow={progress}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    className="h-1 w-full"
                    style={{ backgroundColor: brand.neutralColor + "26" }}
                  >
                    <div
                      className="h-1 transition-all duration-150"
                      style={{ width: progress + "%", backgroundColor: brand.accentColor }}
                    />
                  </div>
                </div>
              ) : null}

              <Button
                type="submit"
                disabled={busy}
                className="mf w-full justify-center"
                style={{
                  backgroundColor: busy ? brand.neutralColor : brand.accentColor,
                  color: brand.backgroundColor,
                  borderRadius: 1,
                }}
              >
                <Upload size={14} aria-hidden="true" /> {busy ? "Posting…" : "Post photo"}
              </Button>

              {phase === "done" ? (
                <div
                  className="mfFade border p-3"
                  style={{ borderColor: brand.accentColor, borderRadius: 1 }}
                >
                  <p className="flex items-center gap-2 text-sm">
                    <CheckCircle size={16} aria-hidden="true" /> Posted. It is at the top of your
                    feed.
                  </p>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="mf mt-2"
                    onClick={() => navigate("profile")}
                  >
                    See it on your profile
                  </Button>
                </div>
              ) : null}
            </form>
          </section>

          <section className="border p-4" style={{ borderColor: HAIR, borderRadius: 1 }}>
            <h2 className="text-base font-semibold">Latest activity</h2>
            <ul className="mt-3 space-y-3">
              {notifs.slice(0, 3).map((n) => (
                <li key={n.id} className="text-sm">
                  <span className="font-semibold">@{n.actor}</span>{" "}
                  <span style={{ color: MUTED }}>{n.text}</span>
                  <span
                    className="mt-1 block text-xs"
                    style={{ color: MUTED, fontVariantNumeric: "tabular-nums" }}
                  >
                    {n.at}
                  </span>
                </li>
              ))}
            </ul>
            <Button variant="ghost" size="sm" className="mf mt-3" onClick={openTray}>
              Open the tray
            </Button>
          </section>
        </aside>
      </div>

      <div className="mt-4">
        <Separator />
        <div className="flex flex-wrap items-center gap-3 pt-4">
          <Label htmlFor="feed-state" className="text-xs" style={{ color: MUTED }}>
            Feed state preview
          </Label>
          <Select
            id="feed-state"
            value={feedState}
            onChange={(e) => setFeedState(e.target.value)}
            options={FEED_STATES}
            className="mf w-48"
          />
        </div>
      </div>
    </div>
  );
}
