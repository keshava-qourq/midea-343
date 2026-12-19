// @ts-nocheck -- generated from the approved design under its JS runtime contract; not hand-written TypeScript.

import React from "react";

import * as UI from "@/lib/ui";
import { Icons } from "@/lib/icons";
import { brand } from "@/lib/brand";
import { useNavigate } from "@/lib/navigate";
import { DataForm, DataList } from "@/blocks";

const { Button, Textarea, Label, Select, Avatar, Stat, Empty } = UI;

const { Plus, Check, X, Trash, Edit, Upload, AlertCircle, CheckCircle } = Icons;

// Profile - midea-343. Analytics-dashboard look: hairlines, 1px corners, one accent.
const hexA = (hex, a) => {
  const n = parseInt(hex.slice(1), 16);
  return "rgba(" + ((n >> 16) & 255) + "," + ((n >> 8) & 255) + "," + (n & 255) + "," + a + ")";
};
const tile = (a, b) =>
  "data:image/svg+xml;charset=utf-8," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="320"><rect width="320" height="320" fill="' +
      a +
      '"/><rect y="196" width="320" height="124" fill="' +
      b +
      '"/></svg>',
  );
const SHOT = (i) =>
  tile(hexA(brand.accentColor, 0.06 + i * 0.03), hexA(brand.accentColor, 0.2 + i * 0.07));

const PROFILES = {
  "tomas.ferreira": {
    username: "tomas.ferreira",
    display_name: "Tomas Ferreira",
    bio: "Tiles, trams and the 7am light in Graca. Lisbon. Shoots a Mamiya 6 and nothing else.",
    joined: "Joined January 2023",
    avatar: null,
    since: "Following since 4 Nov 2026",
  },
  "hanne.sorensen": {
    username: "hanne.sorensen",
    display_name: "Hanne Sorensen",
    bio: "Bergen. Weather, boats and the fish market before it opens.",
    joined: "Joined August 2025",
    avatar: null,
  },
  "marcus.b": {
    username: "marcus.b",
    display_name: "Marcus Boateng",
    bio: "Just joined. Mostly here to look at other people's film scans.",
    joined: "Joined 11 December 2026",
    avatar: null,
  },
};
const SELF_START = {
  username: "priya.r",
  display_name: "Priya Raghunathan",
  bio: "Street photographer in Bengaluru. Portra 400, mostly mornings. Prints at cost for anyone who asks.",
  joined: "Joined March 2024",
  avatar: null,
};
const PHOTOS_START = {
  "priya.r": [
    {
      id: "ph-8912",
      caption: "Contact sheet, roll 37",
      created_at: "18 Dec 2026",
      likes: 0,
      comments: 0,
      status: "processing",
    },
    {
      id: "ph-8903",
      caption: "Fog over Lalbagh before the gates open",
      created_at: "18 Dec 2026",
      likes: 142,
      comments: 11,
      status: "ready",
    },
    {
      id: "ph-8887",
      caption: "Flower seller on Avenue Road, 5.40am",
      created_at: "16 Dec 2026",
      likes: 96,
      comments: 7,
      status: "ready",
    },
    {
      id: "ph-8861",
      caption: "Monsoon bus window, Hosur Road",
      created_at: "12 Dec 2026",
      likes: 211,
      comments: 24,
      status: "ready",
    },
    {
      id: "ph-8840",
      caption: "Rooftop cricket, Shivajinagar",
      created_at: "9 Dec 2026",
      likes: 64,
      comments: 3,
      status: "ready",
    },
    {
      id: "ph-8822",
      caption: "Last bus out of Majestic",
      created_at: "4 Dec 2026",
      likes: 158,
      comments: 19,
      status: "ready",
    },
  ],
  "tomas.ferreira": [
    {
      id: "ph-8899",
      caption: "Tram 28 waiting out the rain",
      created_at: "17 Dec 2026",
      likes: 320,
      comments: 28,
      status: "ready",
    },
    {
      id: "ph-8874",
      caption: "Azulejo wall, Rua da Bica",
      created_at: "14 Dec 2026",
      likes: 188,
      comments: 9,
      status: "ready",
    },
    {
      id: "ph-8852",
      caption: "Ferry to Cacilhas, six minutes late",
      created_at: "10 Dec 2026",
      likes: 241,
      comments: 16,
      status: "ready",
    },
    {
      id: "ph-8808",
      caption: "Graca at 7am, the only good hour",
      created_at: "2 Dec 2026",
      likes: 402,
      comments: 34,
      status: "ready",
    },
  ],
  "hanne.sorensen": [
    {
      id: "ph-8891",
      caption: "Bryggen in sideways rain",
      created_at: "16 Dec 2026",
      likes: 77,
      comments: 4,
      status: "ready",
    },
    {
      id: "ph-8869",
      caption: "Fish market, before it opens",
      created_at: "11 Dec 2026",
      likes: 54,
      comments: 2,
      status: "ready",
    },
    {
      id: "ph-8831",
      caption: "Floyen funicular, last car down",
      created_at: "5 Dec 2026",
      likes: 91,
      comments: 6,
      status: "ready",
    },
  ],
  "marcus.b": [],
};
const COUNTS_START = {
  "priya.r": { followers: 1284, following: 302, likes: 9140 },
  "tomas.ferreira": { followers: 3418, following: 184, likes: 22760 },
  "hanne.sorensen": { followers: 742, following: 611, likes: 3980 },
  "marcus.b": { followers: 38, following: 96, likes: 0 },
};
const UPLOADS_START = {
  "priya.r": [
    { m: "Jul", n: 4 },
    { m: "Aug", n: 9 },
    { m: "Sep", n: 6 },
    { m: "Oct", n: 12 },
    { m: "Nov", n: 7 },
    { m: "Dec", n: 6 },
  ],
  "tomas.ferreira": [
    { m: "Jul", n: 8 },
    { m: "Aug", n: 5 },
    { m: "Sep", n: 11 },
    { m: "Oct", n: 9 },
    { m: "Nov", n: 6 },
    { m: "Dec", n: 4 },
  ],
  "hanne.sorensen": [
    { m: "Jul", n: 2 },
    { m: "Aug", n: 3 },
    { m: "Sep", n: 0 },
    { m: "Oct", n: 5 },
    { m: "Nov", n: 4 },
    { m: "Dec", n: 3 },
  ],
  "marcus.b": [
    { m: "Jul", n: 0 },
    { m: "Aug", n: 0 },
    { m: "Sep", n: 0 },
    { m: "Oct", n: 0 },
    { m: "Nov", n: 0 },
    { m: "Dec", n: 0 },
  ],
};
const ORDER = ["priya.r", "tomas.ferreira", "hanne.sorensen", "marcus.b"];
const fmt = (n) => n.toLocaleString("en-GB");
const mb = (b) => (b / 1048576).toFixed(1);
const CSS = `
@keyframes miPanel { from { opacity: 0; transform: translateY(-4px); } to { opacity: 1; transform: none; } }
.mi-panel { animation: miPanel 180ms cubic-bezier(0.23,1,0.32,1); }
.mi-bar { transition: height 300ms cubic-bezier(0.23,1,0.32,1); }
.mi-f:focus-visible { outline: 2px solid var(--mi-accent); outline-offset: 2px; }
@media (prefers-reduced-motion: reduce) { .mi-panel, .mi-bar { animation: none; transition: none; } }
`;

export default function Screen() {
  const navigate = useNavigate();
  const FG = brand.primaryColor;
  const MUT = brand.neutralColor;
  const AC = brand.accentColor;
  const line = hexA(FG, 0.12);

  const [who, setWho] = React.useState("priya.r");
  const [self, setSelf] = React.useState(SELF_START);
  const [photos, setPhotos] = React.useState(PHOTOS_START);
  const [counts, setCounts] = React.useState(COUNTS_START);
  const [uploads, setUploads] = React.useState(UPLOADS_START);
  const [follows, setFollows] = React.useState({
    "tomas.ferreira": true,
    "hanne.sorensen": false,
    "marcus.b": false,
  });
  const [grid, setGrid] = React.useState("ready");
  const [failed, setFailed] = React.useState({ "hanne.sorensen": true });
  const [editing, setEditing] = React.useState(false);
  const [bioError, setBioError] = React.useState("");
  const [avatarDraft, setAvatarDraft] = React.useState(null);
  const [avatarError, setAvatarError] = React.useState("");
  const [file, setFile] = React.useState(null);
  const [caption, setCaption] = React.useState("");
  const [upErr, setUpErr] = React.useState("");
  const [progress, setProgress] = React.useState(0);
  const [pending, setPending] = React.useState(null);
  const [notice, setNotice] = React.useState(null);
  const [synced, setSynced] = React.useState("4 minutes ago");
  const timers = React.useRef([]);
  const cancelRef = React.useRef(null);

  React.useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const after = (ms, fn) => timers.current.push(setTimeout(fn, ms));

  React.useEffect(() => {
    if (!pending) return;
    const h = (e) => {
      if (e.key === "Escape") setPending(null);
    };
    document.addEventListener("keydown", h);
    if (cancelRef.current) cancelRef.current.focus();
    return () => document.removeEventListener("keydown", h);
  }, [pending]);

  const isSelf = who === "priya.r";
  const prof = isSelf ? self : PROFILES[who];
  const list = photos[who] || [];
  const c = counts[who];
  const months = uploads[who];
  const maxUp = Math.max(1, ...months.map((x) => x.n));

  const switchTo = (u) => {
    setWho(u);
    setEditing(false);
    setNotice(null);
    setUpErr("");
    setGrid("loading");
    after(450, () => setGrid(failed[u] ? "error" : "ready"));
  };
  const retry = () => {
    setFailed((f) => ({ ...f, [who]: false }));
    setGrid("loading");
    after(500, () => setGrid("ready"));
  };
  const toggleFollow = () => {
    const now = !follows[who];
    setFollows({ ...follows, [who]: now });
    setCounts({ ...counts, [who]: { ...c, followers: c.followers + (now ? 1 : -1) } });
    setNotice({
      tone: "success",
      text: now
        ? "You follow @" + who + ". Their photos join your home feed, newest first."
        : "You unfollowed @" + who + ". Their photos leave your home feed.",
    });
  };

  const pickFile = (e, forAvatar) => {
    const f = e.target.files && e.target.files[0];
    const setErr = forAvatar ? setAvatarError : setUpErr;
    if (!f) return;
    if (f.type !== "image/jpeg" && f.type !== "image/png") {
      setErr("That file is " + (f.type || "an unknown type") + ". Upload a JPG or PNG.");
      e.target.value = "";
      if (forAvatar) setAvatarDraft(null);
      else setFile(null);
      return;
    }
    if (f.size > 5 * 1024 * 1024) {
      setErr("That file is " + mb(f.size) + " MB. The limit is 5 MB.");
      e.target.value = "";
      if (forAvatar) setAvatarDraft(null);
      else setFile(null);
      return;
    }
    setErr("");
    if (forAvatar) setAvatarDraft({ name: f.name, url: URL.createObjectURL(f) });
    else setFile({ name: f.name, size: f.size });
  };

  const share = (e) => {
    e.preventDefault();
    if (!file) {
      setUpErr("Choose a JPG or PNG to upload. Nothing is posted until you pick a file.");
      return;
    }
    const text = caption.trim();
    if (text.length > 220) {
      setUpErr(
        "Your caption is " +
          text.length +
          " characters. Trim " +
          (text.length - 220) +
          " to fit the 220 limit.",
      );
      return;
    }
    setUpErr("");
    setProgress(10);
    after(160, () => setProgress(45));
    after(340, () => setProgress(78));
    after(540, () => setProgress(100));
    after(760, () => {
      const row = {
        id: "ph-89" + Math.floor(20 + Math.random() * 70),
        caption: text || file.name.replace(/\.[a-z]+$/i, ""),
        created_at: "18 Dec 2026",
        likes: 0,
        comments: 0,
        status: "ready",
      };
      setPhotos((p) => ({ ...p, "priya.r": [row, ...p["priya.r"]] }));
      setUploads((u) => ({
        ...u,
        "priya.r": u["priya.r"].map((m, i) => (i === 5 ? { ...m, n: m.n + 1 } : m)),
      }));
      setProgress(0);
      setFile(null);
      setCaption("");
      setNotice({
        tone: "success",
        text: "Posted to your grid. The thumbnail is rendered and location data was removed before storing.",
      });
    });
  };

  const confirmDelete = () => {
    setPhotos((p) => ({ ...p, "priya.r": p["priya.r"].filter((x) => x.id !== pending.id) }));
    setNotice({
      tone: "success",
      text:
        "Deleted " +
        pending.caption +
        ". Its thumbnail, likes and comments are gone from every grid and feed.",
    });
    setPending(null);
  };

  const saveProfile = (values) => {
    const bio = (values.bio || "").trim();
    if (bio.length > 160) {
      setBioError(
        "Your bio is " +
          bio.length +
          " characters. The limit is 160, so remove " +
          (bio.length - 160) +
          ".",
      );
      return;
    }
    setBioError("");
    setSelf({
      ...self,
      display_name: (values.display_name || self.display_name).trim(),
      bio,
      avatar: avatarDraft ? avatarDraft.url : self.avatar,
    });
    setEditing(false);
    setNotice({
      tone: "success",
      text: avatarDraft
        ? "Profile saved. Your new avatar is stored and live on your grid."
        : "Profile saved. Your bio is live on your profile.",
    });
    setAvatarDraft(null);
  };

  const items = list.map((p, i) => ({
    id: p.id,
    title: p.caption,
    subtitle:
      p.status === "processing"
        ? "Thumbnail still rendering"
        : fmt(p.likes) + " likes, " + p.comments + " comments",
    meta: p.created_at,
    badge: p.status === "processing" ? "Processing" : undefined,
    image: SHOT(i % 5),
  }));

  const cardStyle = {
    backgroundColor: brand.backgroundColor,
    borderColor: line,
    borderWidth: 1,
    borderRadius: 1,
  };
  const label12 = "text-[12px]";

  return (
    <div
      className="mi-root mx-auto max-w-[1280px] p-4"
      style={{
        fontFamily: brand.fontBody,
        color: FG,
        backgroundColor: brand.backgroundColor,
        "--mi-accent": AC,
      }}
    >
      <style>{CSS}</style>

      <header
        className="flex flex-wrap items-end justify-between gap-4 border-b pb-4"
        style={{ borderColor: line }}
      >
        <div className="flex items-center gap-3">
          <Avatar name={prof.display_name} src={prof.avatar || undefined} className="h-16 w-16" />
          <div>
            <h1
              className="text-[20px] font-semibold leading-tight"
              style={{ fontFamily: brand.fontHeading }}
            >
              {prof.display_name}
            </h1>
            <p className="text-[14px]" style={{ color: MUT }}>
              @{prof.username}, {prof.joined.toLowerCase()}
              {isSelf ? ", this is you" : ""}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex flex-col gap-1">
            <Label htmlFor="profile-switch" className={label12} style={{ color: MUT }}>
              Open a profile
            </Label>
            <Select
              id="profile-switch"
              className="mi-f w-56"
              value={who}
              onChange={(e) => switchTo(e.target.value)}
              options={ORDER.map((u) => ({
                value: u,
                label: u === "priya.r" ? "Your profile, @priya.r" : "@" + u,
              }))}
            />
          </div>
          {isSelf ? (
            <Button
              className="mi-f min-h-[44px]"
              variant="secondary"
              onClick={() => {
                setEditing(!editing);
                setBioError("");
              }}
              aria-expanded={editing}
            >
              <Edit size={16} aria-hidden="true" /> {editing ? "Close editor" : "Edit profile"}
            </Button>
          ) : (
            <Button
              className="mi-f min-h-[44px]"
              aria-pressed={!!follows[who]}
              onClick={toggleFollow}
              style={
                follows[who]
                  ? { backgroundColor: "transparent", color: FG, border: "1px solid " + line }
                  : { backgroundColor: AC, color: "#ffffff", border: "1px solid " + AC }
              }
            >
              {follows[who] ? (
                <>
                  <Check size={16} aria-hidden="true" /> Following
                </>
              ) : (
                <>
                  <Plus size={16} aria-hidden="true" /> Follow
                </>
              )}
            </Button>
          )}
        </div>
      </header>

      {notice ? (
        <div
          role="status"
          className="mi-panel mt-4 flex items-start justify-between gap-3 border p-3 text-[14px]"
          style={{ borderColor: hexA(AC, 0.4), backgroundColor: hexA(AC, 0.06), borderRadius: 1 }}
        >
          <span className="flex items-start gap-2">
            <CheckCircle size={16} aria-hidden="true" style={{ color: AC, marginTop: 2 }} />
            {notice.text}
          </span>
          <button
            type="button"
            aria-label="Dismiss this message"
            className="mi-f p-1"
            onClick={() => setNotice(null)}
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>
      ) : null}

      <section className="mt-4 border p-4" style={cardStyle} aria-labelledby="about-h">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="max-w-[62ch]">
            <h2 id="about-h" className="text-[16px] font-semibold">
              About {isSelf ? "you" : prof.display_name.split(" ")[0]}
            </h2>
            <p className="mt-2 text-[14px] leading-[1.5]">{prof.bio || "No bio yet."}</p>
          </div>
          <div className="flex items-center gap-2">
            <span className={label12} style={{ color: MUT }}>
              Counts synced {synced}
            </span>
            <Button
              className="mi-f min-h-[44px]"
              variant="ghost"
              size="sm"
              onClick={() => setSynced("just now")}
            >
              Refresh counts
            </Button>
          </div>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat
            className="tabular-nums"
            label="Photos"
            value={fmt(list.length)}
            hint={
              list.some((p) => p.status === "processing") ? "1 still processing" : "newest first"
            }
          />
          <Stat
            className="tabular-nums"
            label="Followers"
            value={fmt(c.followers)}
            hint={
              isSelf
                ? "+18 this week"
                : follows[who]
                  ? "you are one of them"
                  : "you are not following"
            }
          />
          <Stat className="tabular-nums" label="Following" value={fmt(c.following)} />
          <Stat
            className="tabular-nums"
            label="Likes received"
            value={fmt(c.likes)}
            hint="all time"
          />
        </div>
      </section>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <section className="border p-4 lg:col-span-2" style={cardStyle} aria-labelledby="grid-h">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="grid-h" className="text-[16px] font-semibold">
              Photo grid
            </h2>
            <p className={label12} style={{ color: MUT }}>
              {isSelf
                ? "Newest first. Delete removes the photo everywhere."
                : "Newest first. Only @" + who + " can delete these."}
            </p>
          </div>
          <div className="mt-3">
            {grid === "error" ? (
              <div
                className="flex flex-col items-start gap-3 border p-4"
                style={{ borderColor: hexA(FG, 0.2), borderRadius: 1 }}
              >
                <p className="flex items-center gap-2 text-[14px] font-medium">
                  <AlertCircle size={16} aria-hidden="true" /> The photo store did not answer
                </p>
                <p className="text-[14px]" style={{ color: MUT }}>
                  We reached the profile but not the thumbnails in S3. The counts above are from the
                  last sync.
                </p>
                <Button className="mi-f min-h-[44px]" variant="secondary" onClick={retry}>
                  Load the grid again
                </Button>
              </div>
            ) : (
              <DataList
                items={items}
                layout="cards"
                searchable
                state={grid === "loading" ? "loading" : items.length ? "ready" : "empty"}
                emptyText={
                  isSelf
                    ? "Your grid is empty. Share a JPG or PNG to start it."
                    : prof.display_name.split(" ")[0] + " has not posted a photo yet."
                }
                actions={isSelf ? [{ key: "delete", label: "Delete" }] : undefined}
                onAction={(key, item) => {
                  if (key === "delete") setPending(item);
                }}
                onItemClick={() => navigate("photo-detail")}
              />
            )}
          </div>
        </section>

        <div className="space-y-4">
          {isSelf && editing ? (
            <section className="mi-panel border p-4" style={cardStyle} aria-labelledby="edit-h">
              <h2 id="edit-h" className="text-[16px] font-semibold">
                Edit your profile
              </h2>
              <div className="mt-3 flex flex-col gap-1">
                <Label htmlFor="avatar-file" className={label12}>
                  Avatar image
                </Label>
                <p className={label12} style={{ color: MUT }}>
                  JPG or PNG, up to 5 MB. Stored in S3.
                </p>
                <input
                  id="avatar-file"
                  type="file"
                  accept="image/jpeg,image/png"
                  onChange={(e) => pickFile(e, true)}
                  className="mi-f mt-1 w-full border p-2 text-[14px]"
                  style={{ borderColor: line, borderRadius: 1 }}
                />
                {avatarDraft ? (
                  <p className="mt-1 flex items-center gap-2 text-[12px]" style={{ color: AC }}>
                    <Check size={14} aria-hidden="true" />
                    {avatarDraft.name} ready to save
                  </p>
                ) : null}
                {avatarError ? (
                  <p
                    role="alert"
                    className="mt-1 flex items-start gap-2 text-[12px]"
                    style={{ color: FG }}
                  >
                    <AlertCircle size={14} aria-hidden="true" />
                    {avatarError}
                  </p>
                ) : null}
              </div>
              {bioError ? (
                <p
                  role="alert"
                  className="mt-3 flex items-start gap-2 border p-2 text-[14px]"
                  style={{ borderColor: hexA(FG, 0.3), borderRadius: 1 }}
                >
                  <AlertCircle size={16} aria-hidden="true" />
                  {bioError}
                </p>
              ) : null}
              <div className="mt-3">
                <DataForm
                  fields={[
                    { key: "display_name", label: "Display name", required: true },
                    { key: "bio", label: "Bio, 160 characters or fewer", type: "textarea" },
                  ]}
                  defaultValues={{ display_name: self.display_name, bio: self.bio }}
                  submitLabel="Save profile"
                  onSubmit={saveProfile}
                />
              </div>
            </section>
          ) : null}

          {isSelf ? (
            <section className="border p-4" style={cardStyle} aria-labelledby="up-h">
              <h2 id="up-h" className="text-[16px] font-semibold">
                Share a photo
              </h2>
              <p className="mt-1 text-[14px]" style={{ color: MUT }}>
                JPG or PNG, up to 5 MB. Location data is stripped before the photo is stored.
              </p>
              <form className="mt-3 space-y-3" onSubmit={share} noValidate>
                <div className="flex flex-col gap-1">
                  <Label htmlFor="photo-file" className={label12}>
                    Photo file
                  </Label>
                  <input
                    id="photo-file"
                    type="file"
                    accept="image/jpeg,image/png"
                    onChange={(e) => pickFile(e, false)}
                    aria-describedby="photo-help"
                    className="mi-f w-full border p-2 text-[14px]"
                    style={{ borderColor: line, borderRadius: 1 }}
                  />
                  <p id="photo-help" className={label12} style={{ color: MUT }}>
                    No file to hand?{" "}
                    <button
                      type="button"
                      className="mi-f underline"
                      style={{ color: AC }}
                      onClick={() => {
                        setFile({ name: "roll-38-frame-11.jpg", size: 2411520 });
                        setUpErr("");
                      }}
                    >
                      Use a sample shot
                    </button>
                  </p>
                  {file ? (
                    <p
                      className="mt-1 flex items-center justify-between gap-2 border p-2 text-[12px] tabular-nums"
                      style={{ borderColor: line, borderRadius: 1 }}
                    >
                      <span>
                        {file.name}, {mb(file.size)} MB
                      </span>
                      <button
                        type="button"
                        aria-label={"Remove " + file.name}
                        className="mi-f p-1"
                        onClick={() => setFile(null)}
                      >
                        <X size={14} aria-hidden="true" />
                      </button>
                    </p>
                  ) : null}
                </div>
                <div className="flex flex-col gap-1">
                  <Label htmlFor="caption" className={label12}>
                    Caption
                  </Label>
                  <Textarea
                    id="caption"
                    rows={3}
                    className="mi-f"
                    value={caption}
                    onChange={(e) => setCaption(e.target.value)}
                  />
                  <p
                    className={"tabular-nums " + label12}
                    style={{ color: caption.trim().length > 220 ? FG : MUT }}
                  >
                    {caption.trim().length} of 220 characters
                  </p>
                </div>
                {upErr ? (
                  <p
                    role="alert"
                    className="flex items-start gap-2 border p-2 text-[14px]"
                    style={{ borderColor: hexA(FG, 0.3), borderRadius: 1 }}
                  >
                    <AlertCircle size={16} aria-hidden="true" />
                    {upErr}
                  </p>
                ) : null}
                {progress > 0 ? (
                  <div>
                    <div
                      role="progressbar"
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={progress}
                      aria-label="Upload progress"
                      className="h-2 w-full"
                      style={{ backgroundColor: hexA(FG, 0.08) }}
                    >
                      <div
                        className="mi-bar h-2"
                        style={{
                          width: progress + "%",
                          backgroundColor: AC,
                          transition: "width 150ms cubic-bezier(0.23,1,0.32,1)",
                        }}
                      />
                    </div>
                    <p className={"mt-1 tabular-nums " + label12} style={{ color: MUT }}>
                      Processing {progress}%, stripping location data and making the thumbnail.
                    </p>
                  </div>
                ) : null}
                <Button
                  type="submit"
                  disabled={progress > 0}
                  className="mi-f min-h-[44px] w-full"
                  style={{
                    backgroundColor: progress > 0 ? hexA(AC, 0.5) : AC,
                    color: "#ffffff",
                    borderRadius: 1,
                  }}
                >
                  <Upload size={16} aria-hidden="true" />{" "}
                  {progress > 0 ? "Uploading photo" : "Share photo"}
                </Button>
              </form>
            </section>
          ) : (
            <section className="border p-4" style={cardStyle} aria-labelledby="conn-h">
              <h2 id="conn-h" className="text-[16px] font-semibold">
                Your connection
              </h2>
              <p className="mt-2 text-[14px] leading-[1.5]" style={{ color: MUT }}>
                {follows[who]
                  ? (PROFILES[who].since || "You follow this account") +
                    ". Their photos show in your home feed, newest first."
                  : "You do not follow @" +
                    who +
                    " yet. Following adds their photos to your home feed."}
              </p>
              <div className="mt-3 flex flex-col gap-2">
                <Button
                  className="mi-f min-h-[44px] w-full"
                  aria-pressed={!!follows[who]}
                  onClick={toggleFollow}
                  style={
                    follows[who]
                      ? {
                          backgroundColor: "transparent",
                          color: FG,
                          border: "1px solid " + line,
                          borderRadius: 1,
                        }
                      : { backgroundColor: AC, color: "#ffffff", borderRadius: 1 }
                  }
                >
                  {follows[who] ? "Unfollow @" + who : "Follow @" + who}
                </Button>
                <Button
                  variant="ghost"
                  className="mi-f min-h-[44px] w-full"
                  onClick={() => navigate("home")}
                >
                  Open home feed
                </Button>
              </div>
            </section>
          )}

          <section className="border p-4" style={cardStyle} aria-labelledby="chart-h">
            <h2 id="chart-h" className="text-[16px] font-semibold">
              Uploads, last 6 months
            </h2>
            {months.every((m) => m.n === 0) ? (
              <div className="mt-2">
                <Empty
                  title="No uploads yet"
                  description={
                    isSelf
                      ? "Share your first photo and this chart starts filling."
                      : prof.display_name.split(" ")[0] + " has not posted in the last six months."
                  }
                />
              </div>
            ) : (
              <figure className="mt-3">
                <ul className="flex items-end gap-2" style={{ height: 112 }}>
                  {months.map((m) => (
                    <li key={m.m} className="flex flex-1 flex-col items-center justify-end gap-1">
                      <span className="text-[12px] tabular-nums" style={{ color: MUT }}>
                        {m.n}
                      </span>
                      <div
                        className="mi-bar w-full"
                        aria-hidden="true"
                        style={{
                          height: Math.max(2, (m.n / maxUp) * 72) + "px",
                          backgroundColor: m.m === "Dec" ? AC : hexA(AC, 0.28),
                          borderTop: m.n === 0 ? "1px solid " + line : "none",
                        }}
                      />
                      <span className="text-[12px]" style={{ color: MUT }}>
                        {m.m}
                      </span>
                    </li>
                  ))}
                </ul>
                <figcaption
                  className="mt-2 border-t pt-2 text-[12px]"
                  style={{ borderColor: line, color: MUT }}
                >
                  Photos posted per month. December is this month to date.
                </figcaption>
              </figure>
            )}
          </section>
        </div>
      </div>

      {pending ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ backgroundColor: hexA(FG, 0.45) }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="del-h"
            className="mi-panel w-full max-w-md border p-4"
            style={{
              backgroundColor: brand.backgroundColor,
              borderColor: line,
              borderRadius: 1,
              boxShadow: "0 12px 32px " + hexA(FG, 0.2),
            }}
          >
            <h2 id="del-h" className="text-[16px] font-semibold">
              Delete this photo?
            </h2>
            <p className="mt-2 text-[14px] leading-[1.5]" style={{ color: MUT }}>
              "{pending.title}", posted {pending.meta}. The photo, its thumbnail, {pending.subtitle}{" "}
              go with it, and it leaves your grid, every feed and explore. This cannot be undone.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <Button
                ref={cancelRef}
                variant="secondary"
                className="mi-f min-h-[44px]"
                onClick={() => setPending(null)}
              >
                Keep photo
              </Button>
              <Button
                className="mi-f min-h-[44px]"
                onClick={confirmDelete}
                style={{ backgroundColor: FG, color: "#ffffff", borderRadius: 1 }}
              >
                <Trash size={16} aria-hidden="true" /> Delete photo
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
