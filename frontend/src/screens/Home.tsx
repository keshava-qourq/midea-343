// @ts-nocheck -- generated from the approved design under its JS runtime contract; not hand-written TypeScript.
/* eslint-disable @typescript-eslint/no-unused-vars */
import React from "react";

import * as UI from "@/lib/ui";
import { Icons } from "@/lib/icons";
import { brand } from "@/lib/brand";
import { useNavigate } from "@/lib/navigate";
import { api } from "@/api/client";
import { clearSessionToken, getSessionToken, mediaUrl } from "@/lib/api";
import { PhotoUpload } from "@/blocks/photo-upload";

const { Button, Input, Label, Avatar, Separator, Stat, Empty } = UI;

const { Check, X, Users, Bell, FileText, AlertCircle, CheckCircle } = Icons;

// Home: feed from followed users (US-009), notification tray, upload composer, log out.
const COMMENT_MAX = 280;
const HAIR = brand.neutralColor + "33";
const MUTED = brand.neutralColor;

function notificationText(n) {
  if (n.type === "follow") return "started following you";
  if (n.type === "like") return "liked your photo";
  if (n.type === "comment") return "commented on your photo";
  return "";
}

const FALLBACK_NOTIFS_ERROR_MESSAGE = "Your notifications could not be loaded.";
const FALLBACK_EMPTY_MESSAGE =
  "Your feed is empty. Find people to follow or visit the explore page to see photos.";
const FALLBACK_ERROR_MESSAGE = "The feed could not be loaded.";

const CSS = `
.mf:focus-visible{outline:2px solid ${brand.accentColor};outline-offset:2px;border-radius:1px}
@keyframes mfRise{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
@keyframes mfFade{from{opacity:0}to{opacity:1}}
.mfRise{animation:mfRise 300ms cubic-bezier(.23,1,.32,1)}
.mfFade{animation:mfFade 180ms cubic-bezier(.23,1,.32,1)}
@media (prefers-reduced-motion: reduce){.mfRise,.mfFade{animation:none}}
`;

function Post({ item, onToggleLike, liking, navigate }) {
  const imgSrc = mediaUrl(item.thumbnailUrl || item.photoUrl);

  return (
    <article className="border" style={{ borderColor: HAIR, borderRadius: 1 }}>
      <header className="flex items-center gap-3 p-4">
        <Avatar name={item.ownerUsername} />
        <div className="min-w-0">
          <button
            type="button"
            onClick={() => navigate("profile")}
            className="mf block truncate text-sm font-semibold hover:underline"
            style={{ color: brand.primaryColor }}
          >
            @{item.ownerUsername}
          </button>
        </div>
        <span
          className="ml-auto shrink-0 text-xs"
          style={{ color: MUTED, fontVariantNumeric: "tabular-nums" }}
        >
          {item.createdAt}
        </span>
      </header>

      <img
        src={imgSrc}
        alt={"Photo by " + item.ownerUsername + ": " + item.caption}
        className="aspect-[4/3] w-full object-cover"
      />

      <div className="space-y-3 p-4">
        <p className="text-sm leading-relaxed" style={{ color: brand.primaryColor }}>
          {item.caption}
        </p>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            aria-pressed={!!item.liked}
            disabled={liking}
            onClick={() => onToggleLike(item.id)}
            className="mf inline-flex min-h-[36px] items-center gap-2 rounded-full border px-3 text-sm transition-colors duration-150"
            style={{
              borderColor: item.liked ? brand.accentColor : HAIR,
              backgroundColor: item.liked ? brand.accentColor : "transparent",
              color: item.liked ? brand.backgroundColor : brand.primaryColor,
            }}
          >
            {item.liked ? <Check size={14} aria-hidden="true" /> : null}
            {item.liked ? "Liked" : "Like"}
            <span style={{ fontVariantNumeric: "tabular-nums" }}>{item.likesCount}</span>
          </button>
          <Button variant="ghost" size="sm" className="mf" onClick={() => navigate("photo-detail")}>
            Comment <span style={{ fontVariantNumeric: "tabular-nums" }}>{item.commentsCount}</span>
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="mf ml-auto"
            onClick={() => navigate("photo-detail")}
          >
            Open photo
          </Button>
        </div>
        {item.likeError ? (
          <p role="alert" className="flex items-center gap-2 text-xs" style={{ color: MUTED }}>
            <AlertCircle size={12} aria-hidden="true" /> {item.likeError}
          </p>
        ) : null}
      </div>
    </article>
  );
}

export default function Screen() {
  const navigate = useNavigate();
  const [feedStatus, setFeedStatus] = React.useState("loading"); // loading | error | ready
  const [feedItems, setFeedItems] = React.useState([]);
  const [feedError, setFeedError] = React.useState("");
  const [emptyMessage, setEmptyMessage] = React.useState("");
  const [notifStatus, setNotifStatus] = React.useState("loading"); // loading | error | ready
  const [notifs, setNotifs] = React.useState([]);
  const [notifError, setNotifError] = React.useState("");
  const [trayOpen, setTrayOpen] = React.useState(false);
  const [logoutOpen, setLogoutOpen] = React.useState(false);
  const [justPosted, setJustPosted] = React.useState(false);

  const bellRef = React.useRef(null);
  const trayRef = React.useRef(null);
  const logoutRef = React.useRef(null);

  const unread = notifs.filter((n) => !n.isRead).length;

  const loadNotifications = React.useCallback(async () => {
    setNotifStatus("loading");
    setNotifError("");
    const { data, error } = await api.GET("/notifications");
    if (error) {
      setNotifStatus("error");
      setNotifError(error.message ?? FALLBACK_NOTIFS_ERROR_MESSAGE);
      return;
    }
    setNotifs(data.items ?? []);
    setNotifStatus("ready");
  }, []);

  const loadFeed = React.useCallback(async () => {
    setFeedStatus("loading");
    setFeedError("");
    const { data, error } = await api.GET("/feed");
    if (error) {
      setFeedStatus("error");
      setFeedError(error.message ?? FALLBACK_ERROR_MESSAGE);
      return;
    }
    setFeedItems((data.items ?? []).map((item) => ({ ...item, liked: false, likeError: "" })));
    setEmptyMessage(data.emptyStateMessage ?? FALLBACK_EMPTY_MESSAGE);
    setFeedStatus("ready");
  }, []);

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
        return;
      }
      loadFeed();
      loadNotifications();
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

  const doLogout = async () => {
    try {
      await api.POST("/auth/logout");
    } finally {
      clearSessionToken();
      navigate("auth");
    }
  };

  const openTray = () => {
    setTrayOpen((v) => !v);
  };

  const [likingId, setLikingId] = React.useState(null);

  const toggleLike = async (id) => {
    if (likingId) return;
    setLikingId(id);
    setFeedItems((prev) => prev.map((p) => (p.id === id ? { ...p, likeError: "" } : p)));
    const { data, error } = await api.POST("/photos/{id}/like", {
      params: { path: { id } },
    });
    setLikingId(null);
    if (error) {
      setFeedItems((prev) =>
        prev.map((p) =>
          p.id === id ? { ...p, likeError: error.message ?? "This like could not be saved." } : p,
        ),
      );
      return;
    }
    setFeedItems((prev) =>
      prev.map((p) => (p.id === id ? { ...p, liked: data.liked, likesCount: data.likesCount } : p)),
    );
  };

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
            Photos from the people you follow, newest first.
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
                {notifStatus === "loading" ? (
                  <p className="p-3 text-sm" style={{ color: MUTED }}>
                    Loading notifications.
                  </p>
                ) : notifStatus === "error" ? (
                  <div className="p-3">
                    <h3 className="flex items-center gap-2 text-sm font-semibold">
                      <AlertCircle size={14} aria-hidden="true" /> Notifications could not load
                    </h3>
                    <p className="mt-2 text-sm" style={{ color: MUTED }}>
                      {notifError}
                    </p>
                    <Button
                      size="sm"
                      variant="secondary"
                      className="mf mt-2"
                      onClick={loadNotifications}
                    >
                      Try again
                    </Button>
                  </div>
                ) : notifs.length === 0 ? (
                  <p className="p-3 text-sm" style={{ color: MUTED }}>
                    No notifications yet.
                  </p>
                ) : (
                  <ul className="max-h-[320px] overflow-auto">
                    {notifs.map((n) => (
                      <li
                        key={n.id}
                        className="flex gap-3 border-b p-3 last:border-b-0"
                        style={{
                          borderColor: HAIR,
                          backgroundColor: n.isRead ? "transparent" : brand.accentColor + "11",
                        }}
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
                            <span className="font-semibold">@{n.actorUsername}</span>{" "}
                            <span style={{ color: MUTED }}>{notificationText(n)}</span>
                          </p>
                          <p
                            className="mt-1 text-xs"
                            style={{ color: MUTED, fontVariantNumeric: "tabular-nums" }}
                          >
                            {n.createdAt}
                            {n.isRead ? "" : " · new"}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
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

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <section className="space-y-4 lg:col-span-2">
          <div className="flex items-baseline justify-between">
            <h2 className="text-base font-semibold">Your feed</h2>
            <span className="text-xs" style={{ color: MUTED }}>
              Newest first
            </span>
          </div>

          {feedStatus === "loading" ? (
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
          ) : feedStatus === "error" ? (
            <div className="border p-4" style={{ borderColor: HAIR, borderRadius: 1 }}>
              <h3 className="flex items-center gap-2 text-sm font-semibold">
                <AlertCircle size={16} aria-hidden="true" /> The feed could not load
              </h3>
              <p className="mt-2 text-sm" style={{ color: MUTED }}>
                {feedError}
              </p>
              <Button size="sm" variant="secondary" className="mf mt-3" onClick={loadFeed}>
                Load the feed again
              </Button>
            </div>
          ) : feedItems.length === 0 ? (
            <Empty
              title="Your feed is quiet"
              description={emptyMessage}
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
            feedItems.map((item) => (
              <Post
                key={item.id}
                item={item}
                liking={likingId === item.id}
                onToggleLike={toggleLike}
                navigate={navigate}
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
            <div className="mt-4">
              <PhotoUpload
                onUploaded={() => {
                  setJustPosted(true);
                }}
              />
            </div>
            {justPosted ? (
              <div
                className="mfFade mt-3 border p-3"
                style={{ borderColor: brand.accentColor, borderRadius: 1 }}
              >
                <p className="flex items-center gap-2 text-sm">
                  <CheckCircle size={16} aria-hidden="true" /> Posted. It is on your profile grid.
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
          </section>

          <section className="border p-4" style={{ borderColor: HAIR, borderRadius: 1 }}>
            <h2 className="text-base font-semibold">Latest activity</h2>
            {notifStatus === "loading" ? (
              <p className="mt-3 text-sm" style={{ color: MUTED }}>
                Loading notifications.
              </p>
            ) : notifStatus === "error" ? (
              <p className="mt-3 text-sm" style={{ color: MUTED }}>
                {notifError}
              </p>
            ) : notifs.length === 0 ? (
              <p className="mt-3 text-sm" style={{ color: MUTED }}>
                No notifications yet.
              </p>
            ) : (
              <ul className="mt-3 space-y-3">
                {notifs.slice(0, 3).map((n) => (
                  <li key={n.id} className="text-sm">
                    <span className="font-semibold">@{n.actorUsername}</span>{" "}
                    <span style={{ color: MUTED }}>{notificationText(n)}</span>
                    <span
                      className="mt-1 block text-xs"
                      style={{ color: MUTED, fontVariantNumeric: "tabular-nums" }}
                    >
                      {n.createdAt}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <Button variant="ghost" size="sm" className="mf mt-3" onClick={openTray}>
              Open the tray
            </Button>
          </section>
        </aside>
      </div>
    </div>
  );
}
