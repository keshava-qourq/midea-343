// @ts-nocheck -- generated from the approved design under its JS runtime contract; not hand-written TypeScript.

import React from "react";
import { useSearchParams } from "react-router-dom";

import * as UI from "@/lib/ui";
import { Icons } from "@/lib/icons";
import { brand } from "@/lib/brand";
import { useNavigate } from "@/lib/navigate";
import { api } from "@/api/client";
import { mediaUrl } from "@/lib/api";

const { Button, Textarea, Label, Select, Avatar, Stat, Empty } = UI;

const { Check, ChevronRight, Trash, AlertCircle, CheckCircle } = Icons;

const REASONS = [
  "Spam or scam",
  "Nudity or sexual content",
  "Harassment or bullying",
  "Hate speech",
  "Something else",
];

const LIMIT = 500;

export default function Screen() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const photoId = searchParams.get("id");

  const FG = brand.primaryColor;
  const MUTED = brand.neutralColor;
  const BG = brand.backgroundColor;
  const ACCENT = brand.accentColor;
  const LINE = brand.neutralColor + "40";
  const FILL = brand.neutralColor + "14";

  const [status, setStatus] = React.useState("loading"); // loading | ready | error
  const [loadError, setLoadError] = React.useState("");
  const [photo, setPhoto] = React.useState(null);

  const [liked, setLiked] = React.useState(false);
  const [likes, setLikes] = React.useState(0);
  const [likeError, setLikeError] = React.useState("");
  const [liking, setLiking] = React.useState(false);
  const [comments, setComments] = React.useState([]);
  const [commentsStatus, setCommentsStatus] = React.useState("loading"); // loading | ready | error
  const [commentsError, setCommentsError] = React.useState("");
  const [draft, setDraft] = React.useState("");
  const [fieldError, setFieldError] = React.useState("");
  const [posting, setPosting] = React.useState(false);
  const [reportTarget, setReportTarget] = React.useState(null); // { type: "photo" | "comment", id }
  const [reportReason, setReportReason] = React.useState("");
  const [reportSubmitting, setReportSubmitting] = React.useState(false);
  const [reportError, setReportError] = React.useState("");
  const [reportResults, setReportResults] = React.useState({}); // `${type}:${id}` -> ReportResponse
  const [commentConfirm, setCommentConfirm] = React.useState(null);
  const [commentDeleteError, setCommentDeleteError] = React.useState("");
  const [deletingCommentId, setDeletingCommentId] = React.useState(null);

  const [confirm, setConfirm] = React.useState(false);
  const [deleteStatus, setDeleteStatus] = React.useState("idle"); // idle | deleting | error | done
  const [deleteError, setDeleteError] = React.useState("");

  const [img, setImg] = React.useState("loading");
  const [attempt, setAttempt] = React.useState(0);
  const [toast, setToast] = React.useState("");

  const reasonRef = React.useRef(null);

  React.useEffect(() => {
    let cancelled = false;
    if (!photoId) {
      setStatus("error");
      setLoadError("No photo was requested.");
      return undefined;
    }
    (async () => {
      setStatus("loading");
      setLoadError("");
      const { data, error } = await api.GET("/photos/{id}", {
        params: { path: { id: photoId } },
      });
      if (cancelled) return;
      if (error) {
        setStatus("error");
        setLoadError(error.message ?? "This photo could not be loaded.");
        return;
      }
      setPhoto(data);
      setLikes(data.likesCount ?? 0);
      setLiked(Boolean(data.likedByMe));
      setImg("loading");
      setAttempt((a) => a + 1);
      setStatus("ready");
    })();
    return () => {
      cancelled = true;
    };
  }, [photoId]);

  React.useEffect(() => {
    let cancelled = false;
    if (!photoId) return undefined;
    (async () => {
      setCommentsStatus("loading");
      setCommentsError("");
      const { data, error } = await api.GET("/photos/{id}/comments", {
        params: { path: { id: photoId } },
      });
      if (cancelled) return;
      if (error) {
        setCommentsStatus("error");
        setCommentsError(error.message ?? "Comments could not be loaded.");
        return;
      }
      setComments(data.items ?? []);
      setCommentsStatus("ready");
    })();
    return () => {
      cancelled = true;
    };
  }, [photoId]);

  React.useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  React.useEffect(() => {
    if (!reportTarget && !confirm) return;
    const onKey = (e) => {
      if (e.key === "Escape") {
        setReportTarget(null);
        setConfirm(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [reportTarget, confirm]);

  React.useEffect(() => {
    const key = reportTarget ? reportTarget.type + ":" + reportTarget.id : null;
    if (reportTarget && !reportResults[key] && reasonRef.current) reasonRef.current.focus();
  }, [reportTarget, reportResults]);

  const toggleLike = async () => {
    if (!photo || liking) return;
    setLiking(true);
    setLikeError("");
    const { data, error } = await api.POST("/photos/{id}/like", {
      params: { path: { id: photo.id } },
    });
    setLiking(false);
    if (error) {
      setLikeError(error.message ?? "This like could not be saved.");
      return;
    }
    setLiked(data.liked);
    setLikes(data.likesCount);
  };

  const submitComment = async (e) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text) {
      setFieldError("Write something before posting.");
      return;
    }
    if (text.length > LIMIT) {
      setFieldError(
        "Comments stop at " + LIMIT + " characters. Remove " + (text.length - LIMIT) + ".",
      );
      return;
    }
    setFieldError("");
    setPosting(true);
    const { data, error } = await api.POST("/photos/{id}/comments", {
      params: { path: { id: photo.id } },
      body: { text },
    });
    setPosting(false);
    if (error) {
      setFieldError(error.message ?? "This comment could not be posted.");
      return;
    }
    setComments((c) => [...c, data]);
    setDraft("");
    setToast("Comment posted.");
  };

  const sendReport = async (e) => {
    e.preventDefault();
    if (!reportTarget) return;
    setReportSubmitting(true);
    setReportError("");
    const body =
      reportTarget.type === "photo"
        ? { photoId: reportTarget.id, reason: reportReason || undefined }
        : { commentId: reportTarget.id, reason: reportReason || undefined };
    const { data, error } = await api.POST("/reports", { body });
    setReportSubmitting(false);
    if (error) {
      setReportError(error.message ?? "This report could not be sent.");
      return;
    }
    const key = reportTarget.type + ":" + reportTarget.id;
    setReportResults((r) => Object.assign({}, r, { [key]: data }));
    if (!data.alreadyReported) {
      setToast(data.message ?? "Report sent. It is in the moderation queue.");
      setReportTarget(null);
    }
    setReportReason("");
  };

  const removeComment = async (id) => {
    setDeletingCommentId(id);
    setCommentDeleteError("");
    const { error } = await api.DELETE("/comments/{id}", {
      params: { path: { id } },
    });
    setDeletingCommentId(null);
    if (error) {
      setCommentDeleteError(error.message ?? "This comment could not be deleted.");
      return;
    }
    setComments((c) => c.filter((x) => x.id !== id));
    setCommentConfirm(null);
    setToast("Comment deleted.");
  };

  const deletePhoto = async () => {
    setDeleteStatus("deleting");
    setDeleteError("");
    const { error } = await api.DELETE("/photos/{id}", {
      params: { path: { id: photo.id } },
    });
    if (error) {
      setDeleteStatus("error");
      setDeleteError(error.message ?? "This photo could not be deleted.");
      return;
    }
    setConfirm(false);
    setDeleteStatus("done");
  };

  const css =
    "@keyframes mvIn{from{opacity:0;transform:translateY(-4px)}to{opacity:1;transform:none}}" +
    "@keyframes mvPulse{0%,100%{opacity:.5}50%{opacity:.9}}" +
    ".mv-in{animation:mvIn 180ms cubic-bezier(0.23,1,0.32,1)}" +
    ".mv-skel{animation:mvPulse 1200ms ease-in-out infinite}" +
    ".mv-root :focus-visible{outline:2px solid " +
    ACCENT +
    ";outline-offset:2px}" +
    ".mv-root button,.mv-root a{transition:background-color 150ms cubic-bezier(0.23,1,0.32,1),color 150ms cubic-bezier(0.23,1,0.32,1),border-color 150ms cubic-bezier(0.23,1,0.32,1)}" +
    "@media (prefers-reduced-motion: reduce){.mv-root *{animation:none!important;transition:none!important}}";

  const card = { border: "1px solid " + LINE, borderRadius: 1, backgroundColor: BG };
  const label = { fontSize: 12, color: MUTED };

  const crumbs = (
    <nav
      aria-label="Breadcrumb"
      className="flex items-center gap-1"
      style={{ fontSize: 12, color: MUTED }}
    >
      <button
        className="underline underline-offset-2"
        style={{ minHeight: 44, paddingRight: 4 }}
        onClick={() => navigate("explore")}
      >
        Explore
      </button>
      <ChevronRight size={12} aria-hidden="true" />
      <span style={{ color: FG, fontVariantNumeric: "tabular-nums" }}>Photo</span>
    </nav>
  );

  const root = (children) => (
    <div
      className="mv-root mx-auto w-full max-w-[1280px] px-4 py-6 md:px-6"
      style={{ fontFamily: brand.fontBody, color: FG, backgroundColor: BG }}
    >
      <style>{css}</style>
      {crumbs}
      {children}
    </div>
  );

  if (status === "loading") {
    return root(
      <p role="status" className="mt-4" style={{ fontSize: 14, color: MUTED }}>
        Loading photo...
      </p>,
    );
  }

  if (status === "error") {
    return root(
      <p role="alert" className="mt-4 flex items-center gap-2" style={{ fontSize: 14 }}>
        <AlertCircle size={16} aria-hidden="true" /> {loadError}
      </p>,
    );
  }

  if (deleteStatus === "done") {
    return root(
      <>
        <h1 className="mt-3 font-semibold" style={{ fontSize: 20, fontFamily: brand.fontHeading }}>
          Photo
        </h1>
        <div className="mt-4" style={card}>
          <Empty
            title="Photo deleted"
            description="This photo, its thumbnail, likes and comments are off your grid, the home feed and explore."
            action={<Button onClick={() => navigate("profile")}>Back to your profile</Button>}
          />
        </div>
      </>,
    );
  }

  return root(
    <>
      <header className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h1 className="font-semibold" style={{ fontSize: 20, fontFamily: brand.fontHeading }}>
            Photo
          </h1>
          {photo.canDelete ? (
            <span
              className="rounded-full px-3 py-1"
              style={{ fontSize: 12, backgroundColor: FILL, color: FG }}
            >
              Your photo
            </span>
          ) : null}
        </div>
        <div className="flex gap-2">
          <Button
            variant="secondary"
            onClick={() => navigate("profile")}
            style={{ borderRadius: 1 }}
          >
            Open your grid
          </Button>
          {photo.canDelete ? (
            <Button
              data-testid="delete-photo-btn"
              variant="secondary"
              onClick={() => {
                setConfirm(true);
                setDeleteStatus("idle");
                setDeleteError("");
              }}
              style={{ borderRadius: 1, borderColor: LINE }}
            >
              <Trash size={14} aria-hidden="true" /> Delete photo
            </Button>
          ) : null}
          {!photo.canDelete ? (
            <Button
              data-testid="report-photo-btn"
              variant="secondary"
              onClick={() => {
                setReportTarget({ type: "photo", id: photo.id });
                setReportError("");
              }}
              style={{ borderRadius: 1, borderColor: LINE }}
            >
              <AlertCircle size={14} aria-hidden="true" /> Report photo
            </Button>
          ) : null}
        </div>
      </header>

      {reportTarget && reportTarget.type === "photo" ? (
        <div
          className="mv-in mt-4 p-4"
          style={Object.assign({}, card, { borderColor: FG })}
          role="dialog"
          aria-label="Report photo"
        >
          {reportResults["photo:" + reportTarget.id] ? (
            <div>
              <p style={{ fontSize: 14 }}>{reportResults["photo:" + reportTarget.id].message}</p>
              <Button
                variant="secondary"
                className="mt-2"
                style={{ borderRadius: 1 }}
                onClick={() => setReportTarget(null)}
              >
                Close
              </Button>
            </div>
          ) : (
            <form onSubmit={sendReport} noValidate>
              <Label htmlFor="reason-photo" style={{ fontSize: 12 }}>
                Why are you reporting this photo? (optional)
              </Label>
              <Select
                id="reason-photo"
                ref={reasonRef}
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value)}
                className="mt-2"
                style={{ borderRadius: 1, borderColor: LINE, fontSize: 14 }}
              >
                <option value="">No reason given</option>
                {REASONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </Select>
              {reportError ? (
                <p role="alert" className="mt-2 flex items-center gap-2" style={{ fontSize: 12 }}>
                  <AlertCircle size={14} aria-hidden="true" /> {reportError}
                </p>
              ) : null}
              <div className="mt-3 flex gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  style={{ borderRadius: 1 }}
                  disabled={reportSubmitting}
                  onClick={() => setReportTarget(null)}
                >
                  Cancel
                </Button>
                <Button
                  data-testid="send-report-btn"
                  type="submit"
                  style={{ borderRadius: 1 }}
                  disabled={reportSubmitting}
                >
                  {reportSubmitting ? "Sending…" : "Send report"}
                </Button>
              </div>
            </form>
          )}
        </div>
      ) : null}

      {confirm ? (
        <div
          role="alertdialog"
          aria-label="Confirm photo deletion"
          className="mv-in mt-4 p-4"
          style={Object.assign({}, card, { borderColor: FG })}
        >
          <h2 className="font-semibold" style={{ fontSize: 16 }}>
            Delete this photo?
          </h2>
          <p className="mt-1" style={{ fontSize: 14, color: MUTED }}>
            The photo, its thumbnail, likes and comments are removed from your grid, the feed and
            explore. This cannot be undone.
          </p>
          {deleteError ? (
            <p role="alert" className="mt-2 flex items-center gap-2" style={{ fontSize: 12 }}>
              <AlertCircle size={14} aria-hidden="true" /> {deleteError}
            </p>
          ) : null}
          <div className="mt-3 flex gap-2">
            <Button
              variant="secondary"
              style={{ borderRadius: 1 }}
              disabled={deleteStatus === "deleting"}
              onClick={() => setConfirm(false)}
            >
              Keep photo
            </Button>
            <Button
              data-testid="confirm-delete-btn"
              style={{ borderRadius: 1 }}
              disabled={deleteStatus === "deleting"}
              onClick={deletePhoto}
            >
              {deleteStatus === "deleting" ? "Deleting…" : "Delete photo"}
            </Button>
          </div>
        </div>
      ) : null}

      <div className="mt-4 grid gap-6 lg:grid-cols-12">
        <section aria-labelledby="plate-h" className="lg:col-span-7">
          <h2 id="plate-h" className="sr-only">
            Full-size photo
          </h2>
          <figure className="lg:sticky lg:top-6" style={card}>
            <div className="relative w-full" style={{ backgroundColor: FG, aspectRatio: "4 / 5" }}>
              {img === "loading" ? (
                <div
                  className="mv-skel absolute inset-0 flex items-end p-4"
                  style={{ backgroundColor: FG }}
                >
                  <span style={{ fontSize: 12, color: BG }}>
                    Loading full-size image from storage…
                  </span>
                </div>
              ) : null}
              {img !== "error" ? (
                <img
                  key={attempt}
                  src={mediaUrl(photo.photoUrl)}
                  alt={photo.caption}
                  onLoad={() => setImg("ready")}
                  onError={() => setImg("error")}
                  className="h-full w-full object-cover"
                  style={{
                    opacity: img === "ready" ? 1 : 0,
                    transition: "opacity 300ms cubic-bezier(0.23,1,0.32,1)",
                  }}
                />
              ) : (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-6 text-center">
                  <AlertCircle size={20} aria-hidden="true" style={{ color: BG }} />
                  <p style={{ fontSize: 14, color: BG }}>
                    The full-size file did not come back from storage. Your caption, likes and
                    comments are untouched.
                  </p>
                  <Button
                    variant="secondary"
                    style={{ borderRadius: 1 }}
                    onClick={() => {
                      setImg("loading");
                      setAttempt((a) => a + 1);
                    }}
                  >
                    Try loading again
                  </Button>
                </div>
              )}
            </div>
            <figcaption
              className="grid grid-cols-2 gap-x-4 gap-y-2 p-4"
              style={{ borderTop: "1px solid " + LINE, fontVariantNumeric: "tabular-nums" }}
            >
              <div>
                <div style={label}>Status</div>
                <div style={{ fontSize: 14 }}>
                  {photo.status === "processing" ? "Processing" : "Ready"}
                </div>
              </div>
              <div>
                <div style={label}>Location data</div>
                <div className="flex items-center gap-1" style={{ fontSize: 14, color: ACCENT }}>
                  <Check size={14} aria-hidden="true" /> Removed
                </div>
              </div>
            </figcaption>
          </figure>
        </section>

        <section aria-labelledby="detail-h" className="lg:col-span-5">
          <h2 id="detail-h" className="sr-only">
            Caption, engagement and comments
          </h2>

          <div className="flex items-center gap-3">
            <Avatar name={photo.ownerUsername} />
            <div className="min-w-0">
              <button
                className="block truncate font-medium underline-offset-2 hover:underline"
                style={{ fontSize: 14 }}
                onClick={() => navigate("profile")}
              >
                {photo.ownerUsername}
              </button>
              <span style={label}>@{photo.ownerUsername}</span>
            </div>
            <span
              className="ml-auto text-right"
              style={Object.assign({}, label, { fontVariantNumeric: "tabular-nums" })}
            >
              {photo.createdAt}
            </span>
          </div>

          <p className="mt-4" style={{ fontSize: 16, lineHeight: 1.5, maxWidth: "64ch" }}>
            {photo.caption}
          </p>

          <div
            className="mt-4 grid grid-cols-3"
            style={Object.assign({}, card, { fontVariantNumeric: "tabular-nums" })}
          >
            <div className="p-3">
              <Stat
                label="Likes"
                value={String(likes)}
                hint={liked ? "including yours" : "tap like to join"}
              />
            </div>
            <div className="p-3" style={{ borderLeft: "1px solid " + LINE }}>
              <Stat label="Comments" value={String(comments.length)} hint="oldest first" />
            </div>
            <div className="p-3" style={{ borderLeft: "1px solid " + LINE }}>
              <Stat label="Shown in" value="Explore" hint="public photo" />
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Button
              onClick={toggleLike}
              disabled={liking}
              aria-pressed={liked}
              className="grow sm:grow-0"
              style={{
                borderRadius: 1,
                minHeight: 44,
                backgroundColor: liked ? ACCENT : FG,
                color: BG,
                fontVariantNumeric: "tabular-nums",
              }}
            >
              {liked ? <CheckCircle size={14} aria-hidden="true" /> : null}
              {liked ? "Liked" : "Like"} {likes}
            </Button>
          </div>
          {likeError ? (
            <p role="alert" className="mt-2 flex items-center gap-2" style={{ fontSize: 12 }}>
              <AlertCircle size={14} aria-hidden="true" /> {likeError}
            </p>
          ) : null}

          <div className="my-5" style={{ borderTop: "1px solid " + LINE }} />

          <h3 className="font-semibold" style={{ fontSize: 16 }}>
            Comments
          </h3>

          <form className="mt-3" onSubmit={submitComment} noValidate>
            <Label htmlFor="comment-body" style={{ fontSize: 12 }}>
              Add a comment
            </Label>
            <p style={Object.assign({}, label, { marginTop: 4 })}>Up to {LIMIT} characters.</p>
            <Textarea
              id="comment-body"
              rows={3}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              aria-invalid={fieldError ? true : undefined}
              aria-describedby={fieldError ? "comment-error" : undefined}
              className="mt-2"
              style={{ borderRadius: 1, borderColor: fieldError ? FG : LINE, fontSize: 14 }}
            />
            {fieldError ? (
              <p
                id="comment-error"
                className="mv-in mt-2 flex items-center gap-2"
                style={{ fontSize: 12, color: FG }}
              >
                <AlertCircle size={14} aria-hidden="true" /> {fieldError}
              </p>
            ) : null}
            <div className="mt-3 flex items-center justify-between gap-3">
              <span style={Object.assign({}, label, { fontVariantNumeric: "tabular-nums" })}>
                {draft.trim().length} / {LIMIT}
              </span>
              <Button
                type="submit"
                variant="secondary"
                disabled={posting}
                style={{ borderRadius: 1, minHeight: 44 }}
              >
                {posting ? "Posting…" : "Post comment"}
              </Button>
            </div>
          </form>

          {commentsStatus === "loading" ? (
            <p role="status" className="mt-4" style={{ fontSize: 14, color: MUTED }}>
              Loading comments...
            </p>
          ) : commentsStatus === "error" ? (
            <p role="alert" className="mt-4 flex items-center gap-2" style={{ fontSize: 14 }}>
              <AlertCircle size={16} aria-hidden="true" /> {commentsError}
            </p>
          ) : comments.length === 0 ? (
            <div className="mt-4" style={card}>
              <Empty
                title="No comments on this photo"
                description="Nobody has written anything yet. Say what you saw up there and others usually follow."
              />
            </div>
          ) : (
            <ul className="mt-4">
              {comments.map((c) => (
                <li key={c.id} className="mv-in py-3" style={{ borderTop: "1px solid " + LINE }}>
                  <div className="flex gap-3">
                    <Avatar name={c.authorUsername} />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline gap-x-2">
                        <span className="font-medium" style={{ fontSize: 14 }}>
                          {c.authorUsername}
                        </span>
                        <span className="ml-auto" style={label}>
                          {c.createdAt}
                        </span>
                      </div>
                      <p className="mt-1" style={{ fontSize: 14, lineHeight: 1.5 }}>
                        {c.text}
                      </p>
                      <div className="flex flex-wrap items-center gap-3">
                        {reportResults["comment:" + c.id] ? (
                          <span
                            className="flex items-center gap-1 rounded-full px-3 py-1"
                            style={{ fontSize: 12, backgroundColor: FILL }}
                          >
                            <Check size={12} aria-hidden="true" /> Reported
                          </span>
                        ) : null}
                        {!c.canDelete ? (
                          <button
                            className="underline underline-offset-2"
                            style={{ fontSize: 12, color: MUTED, minHeight: 44, paddingRight: 4 }}
                            onClick={() => {
                              setReportTarget({ type: "comment", id: c.id });
                              setCommentConfirm(null);
                              setReportError("");
                            }}
                          >
                            Report comment
                          </button>
                        ) : null}
                        {c.canDelete ? (
                          <button
                            className="underline underline-offset-2"
                            style={{ fontSize: 12, color: MUTED, minHeight: 44, paddingInline: 4 }}
                            onClick={() => {
                              setCommentConfirm(c.id);
                              setReportTarget(null);
                              setCommentDeleteError("");
                            }}
                          >
                            Delete comment
                          </button>
                        ) : null}
                      </div>

                      {commentConfirm === c.id ? (
                        <div
                          role="alertdialog"
                          aria-label="Confirm comment deletion"
                          className="mv-in mt-1 p-3"
                          style={Object.assign({}, card, { backgroundColor: FILL })}
                        >
                          <p style={{ fontSize: 14 }}>
                            Delete this comment from {c.authorUsername}? It disappears for everyone.
                          </p>
                          {commentDeleteError ? (
                            <p
                              role="alert"
                              className="mt-2 flex items-center gap-2"
                              style={{ fontSize: 12 }}
                            >
                              <AlertCircle size={14} aria-hidden="true" /> {commentDeleteError}
                            </p>
                          ) : null}
                          <div className="mt-2 flex gap-2">
                            <Button
                              size="sm"
                              variant="secondary"
                              style={{ borderRadius: 1 }}
                              disabled={deletingCommentId === c.id}
                              onClick={() => setCommentConfirm(null)}
                            >
                              Keep it
                            </Button>
                            <Button
                              size="sm"
                              style={{ borderRadius: 1 }}
                              disabled={deletingCommentId === c.id}
                              onClick={() => removeComment(c.id)}
                            >
                              {deletingCommentId === c.id ? "Deleting…" : "Delete comment"}
                            </Button>
                          </div>
                        </div>
                      ) : null}

                      {reportTarget &&
                      reportTarget.type === "comment" &&
                      reportTarget.id === c.id ? (
                        <div
                          className="mv-in mt-1 p-3"
                          style={Object.assign({}, card, { borderColor: FG })}
                          role="dialog"
                          aria-label={"Report comment by " + c.authorUsername}
                        >
                          {reportResults["comment:" + c.id] ? (
                            <div>
                              <p style={{ fontSize: 14 }}>
                                {reportResults["comment:" + c.id].message}
                              </p>
                              <Button
                                size="sm"
                                variant="secondary"
                                className="mt-2"
                                style={{ borderRadius: 1 }}
                                onClick={() => setReportTarget(null)}
                              >
                                Close
                              </Button>
                            </div>
                          ) : (
                            <form onSubmit={sendReport} noValidate>
                              <Label htmlFor={"reason-" + c.id} style={{ fontSize: 12 }}>
                                Why are you reporting this comment? (optional)
                              </Label>
                              <Select
                                id={"reason-" + c.id}
                                ref={reasonRef}
                                value={reportReason}
                                onChange={(e) => setReportReason(e.target.value)}
                                className="mt-2"
                                style={{ borderRadius: 1, borderColor: LINE, fontSize: 14 }}
                              >
                                <option value="">No reason given</option>
                                {REASONS.map((r) => (
                                  <option key={r} value={r}>
                                    {r}
                                  </option>
                                ))}
                              </Select>
                              {reportError ? (
                                <p
                                  role="alert"
                                  className="mt-2 flex items-center gap-2"
                                  style={{ fontSize: 12 }}
                                >
                                  <AlertCircle size={14} aria-hidden="true" /> {reportError}
                                </p>
                              ) : null}
                              <div className="mt-3 flex gap-2">
                                <Button
                                  size="sm"
                                  type="button"
                                  variant="secondary"
                                  style={{ borderRadius: 1 }}
                                  disabled={reportSubmitting}
                                  onClick={() => setReportTarget(null)}
                                >
                                  Cancel
                                </Button>
                                <Button
                                  data-testid="send-report-btn"
                                  size="sm"
                                  type="submit"
                                  style={{ borderRadius: 1 }}
                                  disabled={reportSubmitting}
                                >
                                  {reportSubmitting ? "Sending…" : "Send report"}
                                </Button>
                              </div>
                            </form>
                          )}
                        </div>
                      ) : null}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <div aria-live="polite" className="fixed bottom-4 right-4 z-10">
        {toast ? (
          <p
            className="mv-in flex items-center gap-2 px-4 py-3"
            style={Object.assign({}, card, { backgroundColor: FG, color: BG, fontSize: 14 })}
          >
            <CheckCircle size={14} aria-hidden="true" /> {toast}
          </p>
        ) : null}
      </div>
    </>,
  );
}
