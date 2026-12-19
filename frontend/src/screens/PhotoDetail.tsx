// @ts-nocheck -- generated from the approved design under its JS runtime contract; not hand-written TypeScript.

import React from "react";

import * as UI from "@/lib/ui";
import { Icons } from "@/lib/icons";
import { brand } from "@/lib/brand";
import { useNavigate } from "@/lib/navigate";

const { Button, Textarea, Label, Select, Avatar, Stat, Empty } = UI;

const { Check, ChevronRight, Trash, AlertCircle, CheckCircle } = Icons;

const PHOTO = {
  id: "ph_8f21",
  file: "jotunheimen-night.jpg",
  caption:
    "Clear night over Jotunheimen. Stood on the ridge until my hands stopped working, then stayed ten minutes more.",
  owner: { name: "Mara Vangen", handle: "mara.v" },
  posted: "16 Dec 2026, 14:22",
  src: "https://images.unsplash.com/photo-1519681393784-d120267933ba?auto=format&fit=crop&w=1100&q=70",
  dims: "2048 × 2560",
  size: "2.1 MB",
};

const COMMENTS = [
  {
    id: "c_91",
    name: "Jonas Reinholt",
    handle: "jonasrh",
    body: "The light on the left ridge is doing all the work here.",
    when: "2 hours ago",
    mine: false,
  },
  {
    id: "c_88",
    name: "Priya Nandakumar",
    handle: "priyan.k",
    body: "Which lens? The falloff at the edges is lovely.",
    when: "4 hours ago",
    mine: false,
  },
  {
    id: "c_86",
    name: "Sofie Brandt",
    handle: "sofieb",
    body: "I walked that path on Tuesday and missed the whole sky.",
    when: "6 hours ago",
    mine: false,
  },
  {
    id: "c_84",
    name: "Mara Vangen",
    handle: "mara.v",
    body: "Shot it at dusk, about ten past four, tripod on a rock.",
    when: "7 hours ago",
    mine: true,
  },
  {
    id: "c_80",
    name: "Tomás Herrera",
    handle: "t.herrera",
    body: "Printing this one for the studio wall if you ever sell it.",
    when: "Yesterday",
    mine: false,
  },
];

const OLDER = [
  {
    id: "c_72",
    name: "Ida Løvgren",
    handle: "idalov",
    body: "Third time I have come back to this one today.",
    when: "2 days ago",
    mine: false,
  },
  {
    id: "c_70",
    name: "Mikkel Overgaard",
    handle: "mikkelo",
    body: "Cold just looking at it. Worth the hands.",
    when: "2 days ago",
    mine: false,
  },
];

const REASONS = [
  "Spam or scam",
  "Nudity or sexual content",
  "Harassment or bullying",
  "Hate speech",
  "Something else",
];

const LIMIT = 280;

export default function Screen() {
  const navigate = useNavigate();
  const FG = brand.primaryColor;
  const MUTED = brand.neutralColor;
  const BG = brand.backgroundColor;
  const ACCENT = brand.accentColor;
  const LINE = brand.neutralColor + "40";
  const FILL = brand.neutralColor + "14";

  const [liked, setLiked] = React.useState(false);
  const [likes, setLikes] = React.useState(143);
  const [comments, setComments] = React.useState(COMMENTS);
  const [older, setOlder] = React.useState("idle");
  const [draft, setDraft] = React.useState("");
  const [fieldError, setFieldError] = React.useState("");
  const [posting, setPosting] = React.useState(false);
  const [reportFor, setReportFor] = React.useState(null);
  const [reason, setReason] = React.useState("");
  const [reasonError, setReasonError] = React.useState("");
  const [reported, setReported] = React.useState({});
  const [confirm, setConfirm] = React.useState(null);
  const [phase, setPhase] = React.useState("ready");
  const [img, setImg] = React.useState("loading");
  const [attempt, setAttempt] = React.useState(0);
  const [synced, setSynced] = React.useState("4 minutes ago");
  const [syncing, setSyncing] = React.useState(false);
  const [toast, setToast] = React.useState("");

  const reasonRef = React.useRef(null);

  React.useEffect(() => {
    if (phase !== "deleting") return;
    const t = setTimeout(() => setPhase("removed"), 700);
    return () => clearTimeout(t);
  }, [phase]);

  React.useEffect(() => {
    if (older !== "loading") return;
    const t = setTimeout(() => {
      setComments((c) => c.concat(OLDER));
      setOlder("done");
    }, 600);
    return () => clearTimeout(t);
  }, [older]);

  React.useEffect(() => {
    if (!posting) return;
    const t = setTimeout(() => {
      setComments((c) => [
        {
          id: "c_" + (100 + c.length),
          name: "Mara Vangen",
          handle: "mara.v",
          body: draft.trim(),
          when: "Just now",
          mine: true,
        },
        ...c,
      ]);
      setDraft("");
      setPosting(false);
      setToast("Comment posted.");
    }, 450);
    return () => clearTimeout(t);
  }, [posting, draft]);

  React.useEffect(() => {
    if (!syncing) return;
    const t = setTimeout(() => {
      setSyncing(false);
      setSynced("just now");
    }, 550);
    return () => clearTimeout(t);
  }, [syncing]);

  React.useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  React.useEffect(() => {
    if (!reportFor && !confirm) return;
    const onKey = (e) => {
      if (e.key === "Escape") {
        setReportFor(null);
        setConfirm(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [reportFor, confirm]);

  React.useEffect(() => {
    if (reportFor && !reported[reportFor] && reasonRef.current) reasonRef.current.focus();
  }, [reportFor, reported]);

  const toggleLike = () => {
    setLiked((v) => {
      setLikes((n) => (v ? n - 1 : n + 1));
      return !v;
    });
  };

  const submitComment = (e) => {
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
  };

  const sendReport = (e) => {
    e.preventDefault();
    if (!reason) {
      setReasonError("Pick a reason so the moderators know what to look for.");
      return;
    }
    setReported((r) => Object.assign({}, r, { [reportFor]: "18 Dec 2026" }));
    setToast("Report sent. It is in the moderation queue.");
    setReportFor(null);
    setReason("");
    setReasonError("");
  };

  const removeComment = (id) => {
    setComments((c) => c.filter((x) => x.id !== id));
    setConfirm(null);
    setToast("Comment deleted.");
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
      <span style={{ color: FG, fontVariantNumeric: "tabular-nums" }}>{PHOTO.file}</span>
    </nav>
  );

  if (phase === "removed") {
    return (
      <div
        className="mv-root mx-auto w-full max-w-[1280px] px-4 py-6 md:px-6"
        style={{ fontFamily: brand.fontBody, color: FG, backgroundColor: BG }}
      >
        <style>{css}</style>
        {crumbs}
        <h1 className="mt-3 font-semibold" style={{ fontSize: 20, fontFamily: brand.fontHeading }}>
          Photo
        </h1>
        <div className="mt-4" style={card}>
          <Empty
            title="Photo deleted"
            description={
              "jotunheimen-night.jpg is off your grid, the home feed and explore. Its 143 likes and 7 comments went with it."
            }
            action={<Button onClick={() => navigate("explore")}>Back to explore</Button>}
          />
        </div>
      </div>
    );
  }

  return (
    <div
      className="mv-root mx-auto w-full max-w-[1280px] px-4 py-6 md:px-6"
      style={{ fontFamily: brand.fontBody, color: FG, backgroundColor: BG }}
    >
      <style>{css}</style>
      {crumbs}

      <header className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h1 className="font-semibold" style={{ fontSize: 20, fontFamily: brand.fontHeading }}>
            Photo
          </h1>
          <span
            className="rounded-full px-3 py-1"
            style={{ fontSize: 12, backgroundColor: FILL, color: FG }}
          >
            Your photo
          </span>
        </div>
        <div className="flex gap-2">
          <Button
            variant="secondary"
            onClick={() => navigate("profile")}
            style={{ borderRadius: 1 }}
          >
            Open your grid
          </Button>
          <Button
            variant="secondary"
            onClick={() => setConfirm("photo")}
            style={{ borderRadius: 1, borderColor: LINE }}
          >
            <Trash size={14} aria-hidden="true" /> Delete photo
          </Button>
        </div>
      </header>

      {confirm === "photo" ? (
        <div
          role="alertdialog"
          aria-label="Confirm photo deletion"
          className="mv-in mt-4 p-4"
          style={Object.assign({}, card, { borderColor: FG })}
        >
          <h2 className="font-semibold" style={{ fontSize: 16 }}>
            Delete {PHOTO.file}?
          </h2>
          <p className="mt-1" style={{ fontSize: 14, color: MUTED }}>
            The photo, its thumbnail, 143 likes and {comments.length} comments are removed from your
            grid, the feed and explore. This cannot be undone.
          </p>
          <div className="mt-3 flex gap-2">
            <Button
              variant="secondary"
              style={{ borderRadius: 1 }}
              onClick={() => setConfirm(null)}
            >
              Keep photo
            </Button>
            <Button
              style={{ borderRadius: 1 }}
              disabled={phase === "deleting"}
              onClick={() => setPhase("deleting")}
            >
              {phase === "deleting" ? "Deleting…" : "Delete photo"}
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
                  src={PHOTO.src}
                  alt={PHOTO.caption}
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
              className="grid grid-cols-2 gap-x-4 gap-y-2 p-4 sm:grid-cols-4"
              style={{ borderTop: "1px solid " + LINE, fontVariantNumeric: "tabular-nums" }}
            >
              <div>
                <div style={label}>Format</div>
                <div style={{ fontSize: 14 }}>JPG</div>
              </div>
              <div>
                <div style={label}>Dimensions</div>
                <div style={{ fontSize: 14 }}>{PHOTO.dims}</div>
              </div>
              <div>
                <div style={label}>File size</div>
                <div style={{ fontSize: 14 }}>{PHOTO.size}</div>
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
            <Avatar name={PHOTO.owner.name} />
            <div className="min-w-0">
              <button
                className="block truncate font-medium underline-offset-2 hover:underline"
                style={{ fontSize: 14 }}
                onClick={() => navigate("profile")}
              >
                {PHOTO.owner.name}
              </button>
              <span style={label}>@{PHOTO.owner.handle}</span>
            </div>
            <span
              className="ml-auto text-right"
              style={Object.assign({}, label, { fontVariantNumeric: "tabular-nums" })}
            >
              {PHOTO.posted}
            </span>
          </div>

          <p className="mt-4" style={{ fontSize: 16, lineHeight: 1.5, maxWidth: "64ch" }}>
            {PHOTO.caption}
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
              <Stat label="Comments" value={String(comments.length)} hint="newest first" />
            </div>
            <div className="p-3" style={{ borderLeft: "1px solid " + LINE }}>
              <Stat label="Shown in" value="Explore" hint="public photo" />
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Button
              onClick={toggleLike}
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
            <span style={label}>Counts synced {synced}</span>
            <button
              className="underline underline-offset-2 disabled:opacity-60"
              style={{ fontSize: 12, color: MUTED, minHeight: 44, paddingInline: 4 }}
              onClick={() => setSyncing(true)}
              disabled={syncing}
            >
              {syncing ? "Syncing…" : "Refresh counts"}
            </button>
          </div>

          <div className="my-5" style={{ borderTop: "1px solid " + LINE }} />

          <h3 className="font-semibold" style={{ fontSize: 16 }}>
            Comments
          </h3>

          <form className="mt-3" onSubmit={submitComment} noValidate>
            <Label htmlFor="comment-body" style={{ fontSize: 12 }}>
              Add a comment
            </Label>
            <p style={Object.assign({}, label, { marginTop: 4 })}>
              Posted as @{PHOTO.owner.handle}, up to {LIMIT} characters.
            </p>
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

          {comments.length === 0 ? (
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
                    <Avatar name={c.name} />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline gap-x-2">
                        <span className="font-medium" style={{ fontSize: 14 }}>
                          {c.name}
                        </span>
                        <span style={label}>@{c.handle}</span>
                        <span className="ml-auto" style={label}>
                          {c.when}
                        </span>
                      </div>
                      <p className="mt-1" style={{ fontSize: 14, lineHeight: 1.5 }}>
                        {c.body}
                      </p>
                      <div className="flex flex-wrap items-center gap-3">
                        {reported[c.id] ? (
                          <span
                            className="flex items-center gap-1 rounded-full px-3 py-1"
                            style={{ fontSize: 12, backgroundColor: FILL }}
                          >
                            <Check size={12} aria-hidden="true" /> Reported
                          </span>
                        ) : null}
                        {!c.mine ? (
                          <button
                            className="underline underline-offset-2"
                            style={{ fontSize: 12, color: MUTED, minHeight: 44, paddingRight: 4 }}
                            onClick={() => {
                              setReportFor(c.id);
                              setConfirm(null);
                              setReasonError("");
                            }}
                          >
                            Report comment
                          </button>
                        ) : null}
                        <button
                          className="underline underline-offset-2"
                          style={{ fontSize: 12, color: MUTED, minHeight: 44, paddingInline: 4 }}
                          onClick={() => {
                            setConfirm(c.id);
                            setReportFor(null);
                          }}
                        >
                          Delete comment
                        </button>
                      </div>

                      {confirm === c.id ? (
                        <div
                          role="alertdialog"
                          aria-label="Confirm comment deletion"
                          className="mv-in mt-1 p-3"
                          style={Object.assign({}, card, { backgroundColor: FILL })}
                        >
                          <p style={{ fontSize: 14 }}>
                            Delete this comment from {c.mine ? "yourself" : c.name}? It disappears
                            for everyone.
                          </p>
                          <div className="mt-2 flex gap-2">
                            <Button
                              size="sm"
                              variant="secondary"
                              style={{ borderRadius: 1 }}
                              onClick={() => setConfirm(null)}
                            >
                              Keep it
                            </Button>
                            <Button
                              size="sm"
                              style={{ borderRadius: 1 }}
                              onClick={() => removeComment(c.id)}
                            >
                              Delete comment
                            </Button>
                          </div>
                        </div>
                      ) : null}

                      {reportFor === c.id ? (
                        <div
                          className="mv-in mt-1 p-3"
                          style={Object.assign({}, card, { borderColor: FG })}
                          role="dialog"
                          aria-label={"Report comment by " + c.name}
                        >
                          {reported[c.id] ? (
                            <div>
                              <p style={{ fontSize: 14 }}>
                                You reported this comment on {reported[c.id]}. It is already in the
                                moderation queue, so there is nothing else to do.
                              </p>
                              <Button
                                size="sm"
                                variant="secondary"
                                className="mt-2"
                                style={{ borderRadius: 1 }}
                                onClick={() => setReportFor(null)}
                              >
                                Close
                              </Button>
                            </div>
                          ) : (
                            <form onSubmit={sendReport} noValidate>
                              <Label htmlFor={"reason-" + c.id} style={{ fontSize: 12 }}>
                                Why are you reporting this comment?
                              </Label>
                              <Select
                                id={"reason-" + c.id}
                                ref={reasonRef}
                                value={reason}
                                onChange={(e) => setReason(e.target.value)}
                                aria-describedby={reasonError ? "reason-error-" + c.id : undefined}
                                className="mt-2"
                                style={{ borderRadius: 1, borderColor: LINE, fontSize: 14 }}
                              >
                                <option value="">Choose a reason</option>
                                {REASONS.map((r) => (
                                  <option key={r} value={r}>
                                    {r}
                                  </option>
                                ))}
                              </Select>
                              {reasonError ? (
                                <p
                                  id={"reason-error-" + c.id}
                                  className="mt-2 flex items-center gap-2"
                                  style={{ fontSize: 12 }}
                                >
                                  <AlertCircle size={14} aria-hidden="true" /> {reasonError}
                                </p>
                              ) : null}
                              <div className="mt-3 flex gap-2">
                                <Button
                                  size="sm"
                                  type="button"
                                  variant="secondary"
                                  style={{ borderRadius: 1 }}
                                  onClick={() => setReportFor(null)}
                                >
                                  Cancel
                                </Button>
                                <Button size="sm" type="submit" style={{ borderRadius: 1 }}>
                                  Send report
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

          {older === "loading" ? (
            <ul className="mt-3" aria-live="polite">
              {[0, 1].map((i) => (
                <li key={i} className="flex gap-3 py-3" style={{ borderTop: "1px solid " + LINE }}>
                  <span
                    className="mv-skel block h-10 w-10 shrink-0"
                    style={{ backgroundColor: FILL }}
                  />
                  <span className="flex-1 space-y-2">
                    <span className="mv-skel block h-3 w-32" style={{ backgroundColor: FILL }} />
                    <span className="mv-skel block h-3 w-full" style={{ backgroundColor: FILL }} />
                  </span>
                </li>
              ))}
            </ul>
          ) : null}

          {older === "idle" && comments.length > 0 ? (
            <button
              className="mt-3 underline underline-offset-2"
              style={{ fontSize: 14, color: MUTED, minHeight: 44 }}
              onClick={() => setOlder("loading")}
            >
              Load earlier comments
            </button>
          ) : null}
          {older === "done" ? (
            <p className="mt-3" style={label}>
              That is every comment on this photo.
            </p>
          ) : null}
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
    </div>
  );
}
