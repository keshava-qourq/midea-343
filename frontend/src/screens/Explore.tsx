// @ts-nocheck -- generated from the approved design under its JS runtime contract; not hand-written TypeScript.
/* eslint-disable @typescript-eslint/no-unused-vars */
import React from "react";

import * as UI from "@/lib/ui";
import { Icons } from "@/lib/icons";
import { brand } from "@/lib/brand";
import { useNavigate } from "@/lib/navigate";

const { Button, Input, Label, Badge, Avatar, Separator, Tabs, Stat, Empty } = UI;

const { Search, Check, X, ChevronRight, Clock, Filter, AlertCircle } = Icons;

const PHOTOS = [
  {
    id: "p-8841",
    caption: "Low tide at Kommetjie, just before six",
    username: "thandi.mokoena",
    display_name: "Thandi Mokoena",
    like_count: 2431,
    comment_count: 48,
    age: "2 hours ago",
    hours: 2,
    tone: ["accent", 0.22],
    feature: true,
  },
  {
    id: "p-8838",
    caption: "Rooftop laundry lines, Alfama",
    username: "marisol.ferran",
    display_name: "Marisol Ferran",
    like_count: 1208,
    comment_count: 31,
    age: "5 hours ago",
    hours: 5,
    tone: ["accent", 0.1],
  },
  {
    id: "p-8835",
    caption: "Toyosu market at closing time",
    username: "kenji.arai",
    display_name: "Kenji Arai",
    like_count: 864,
    comment_count: 19,
    age: "9 hours ago",
    hours: 9,
    tone: ["primary", 0.1],
  },
  {
    id: "p-8829",
    caption: "Fog on the IJ, shot from the ferry",
    username: "lotte.vandenberg",
    display_name: "Lotte van den Berg",
    like_count: 2044,
    comment_count: 57,
    age: "Yesterday",
    hours: 26,
    tone: ["neutral", 0.2],
  },
  {
    id: "p-8824",
    caption: "Mint tea before the rain, Casablanca",
    username: "omar.benali",
    display_name: "Omar Benali",
    like_count: 517,
    comment_count: 12,
    age: "2 days ago",
    hours: 52,
    tone: ["accent", 0.32],
  },
  {
    id: "p-8817",
    caption: "Monsoon light on the Marina, Chennai",
    username: "priya.raghavan",
    display_name: "Priya Raghavan",
    like_count: 3106,
    comment_count: 92,
    age: "4 days ago",
    hours: 97,
    tone: ["primary", 0.06],
  },
  {
    id: "p-8809",
    caption: "Harmattan dust over Ogbete market",
    username: "dani.okonkwo",
    display_name: "Dani Okonkwo",
    like_count: 742,
    comment_count: 23,
    age: "6 days ago",
    hours: 141,
    tone: ["neutral", 0.1],
  },
];

const NEW_PHOTO = {
  id: "p-8852",
  caption: "First ice on Lake Pyhajarvi",
  username: "mikko.rautio",
  display_name: "Mikko Rautio",
  like_count: 38,
  comment_count: 2,
  age: "4 minutes ago",
  hours: 0.1,
  tone: ["accent", 0.16],
  isNew: true,
};

const PEOPLE = [
  {
    id: "u-204",
    username: "marisol.ferran",
    display_name: "Marisol Ferran",
    followers: 1208,
    photos: 46,
    note: "Lisbon",
  },
  {
    id: "u-311",
    username: "kenji.arai",
    display_name: "Kenji Arai",
    followers: 612,
    photos: 128,
    note: "Tokyo",
  },
  {
    id: "u-129",
    username: "mariam.haddad",
    display_name: "Mariam Haddad",
    followers: 3415,
    photos: 77,
    note: "Beirut",
  },
  {
    id: "u-452",
    username: "lotte.vandenberg",
    display_name: "Lotte van den Berg",
    followers: 894,
    photos: 54,
    note: "Amsterdam",
  },
  {
    id: "u-038",
    username: "omar.benali",
    display_name: "Omar Benali",
    followers: 231,
    photos: 18,
    note: "Casablanca",
    fresh: true,
  },
  {
    id: "u-517",
    username: "thandi.mokoena",
    display_name: "Thandi Mokoena",
    followers: 5972,
    photos: 203,
    note: "Cape Town",
  },
  {
    id: "u-660",
    username: "priya.raghavan",
    display_name: "Priya Raghavan",
    followers: 1744,
    photos: 91,
    note: "Chennai",
  },
];

const RANGES = [
  { key: "all", label: "All time", max: Infinity },
  { key: "week", label: "This week", max: 168 },
  { key: "today", label: "Last 24 hours", max: 24 },
];

const TABS = [
  { key: "photos", label: "Recent photos" },
  { key: "people", label: "Find people" },
];

function rgba(hex, a) {
  const h = String(hex).replace("#", "");
  const full =
    h.length === 3
      ? h
          .split("")
          .map((c) => c + c)
          .join("")
      : h;
  const n = parseInt(full, 16);
  return "rgba(" + ((n >> 16) & 255) + "," + ((n >> 8) & 255) + "," + (n & 255) + "," + a + ")";
}

export default function Screen() {
  const navigate = useNavigate();
  const fg = brand.primaryColor;
  const muted = brand.neutralColor;
  const accent = brand.accentColor;
  const bg = brand.backgroundColor;
  const line = rgba(brand.primaryColor, 0.12);

  const [tab, setTab] = React.useState("photos");
  const [range, setRange] = React.useState("all");
  const [photos, setPhotos] = React.useState(PHOTOS);
  const [gridState, setGridState] = React.useState("ready");
  const [attempt, setAttempt] = React.useState(0);
  const [updated, setUpdated] = React.useState("Cached 6 minutes ago");
  const [query, setQuery] = React.useState("");
  const [searchState, setSearchState] = React.useState("idle");
  const refreshTimer = React.useRef(null);

  React.useEffect(() => () => clearTimeout(refreshTimer.current), []);

  React.useEffect(() => {
    if (!query.trim()) {
      setSearchState("idle");
      return;
    }
    setSearchState("searching");
    const t = setTimeout(() => setSearchState("done"), 320);
    return () => clearTimeout(t);
  }, [query]);

  const toneOf = (p) =>
    rgba(p.tone[0] === "accent" ? accent : p.tone[0] === "primary" ? fg : muted, p.tone[1]);
  const activeRange = RANGES.find((r) => r.key === range) || RANGES[0];
  const visible = photos.filter((p) => p.hours <= activeRange.max);

  const q = query.trim().toLowerCase();
  const results = q
    ? PEOPLE.filter((u) => u.username.includes(q) || u.display_name.toLowerCase().includes(q))
    : PEOPLE;

  function refresh() {
    const next = attempt + 1;
    setAttempt(next);
    setGridState("loading");
    clearTimeout(refreshTimer.current);
    refreshTimer.current = setTimeout(() => {
      if (next === 2) {
        setGridState("error");
        return;
      }
      setGridState("ready");
      setUpdated("Updated just now");
      setPhotos((prev) => (prev.some((p) => p.id === NEW_PHOTO.id) ? prev : [NEW_PHOTO, ...prev]));
    }, 800);
  }

  const card = { border: "1px solid " + line, borderRadius: 1, backgroundColor: bg };
  const chip = (on) => ({
    borderRadius: 999,
    border: "1px solid " + (on ? accent : line),
    backgroundColor: on ? accent : bg,
    color: on ? bg : fg,
    minHeight: 36,
  });

  return (
    <div
      className="md-root p-4"
      style={{
        fontFamily: brand.fontBody,
        color: fg,
        backgroundColor: bg,
        ["--md-accent"]: accent,
      }}
    >
      <style>{`
        .md-root { max-width: 1280px; margin: 0 auto; }
        .md-focus:focus-visible { outline: 2px solid var(--md-accent); outline-offset: 2px; }
        @keyframes mdIn { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }
        @keyframes mdPulse { 0%, 100% { opacity: .5 } 50% { opacity: 1 } }
        .md-in { animation: mdIn 300ms cubic-bezier(0.23,1,0.32,1) both; }
        .md-skel { animation: mdPulse 1.5s cubic-bezier(0.23,1,0.32,1) infinite; }
        .md-img { transition: transform 150ms cubic-bezier(0.23,1,0.32,1); }
        .md-tile:hover .md-img, .md-tile:focus-visible .md-img { transform: scale(1.03); }
        .md-row { transition: background-color 150ms cubic-bezier(0.23,1,0.32,1); }
        .md-num { font-variant-numeric: tabular-nums; }
        @media (prefers-reduced-motion: reduce) {
          .md-in, .md-skel { animation: none; }
          .md-img, .md-row { transition: none; }
          .md-tile:hover .md-img { transform: none; }
        }
      `}</style>

      <header className="flex flex-wrap items-end justify-between gap-3 pb-4">
        <div>
          <h1
            className="text-[20px] font-semibold leading-tight"
            style={{ fontFamily: brand.fontHeading }}
          >
            Explore
          </h1>
          <p className="pt-1 text-[14px]" style={{ color: muted }}>
            Recent public photos from everyone on midea-343, and the people behind them.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-2 text-[12px] md-num" style={{ color: muted }}>
            <Clock size={14} aria-hidden="true" />
            {updated}
          </span>
          <Button
            onClick={refresh}
            disabled={gridState === "loading"}
            aria-busy={gridState === "loading"}
            className="md-focus"
            style={{
              backgroundColor: gridState === "loading" ? rgba(accent, 0.5) : accent,
              color: bg,
              borderRadius: 1,
              minHeight: 36,
            }}
          >
            {gridState === "loading" ? "Checking for new photos" : "Load newest photos"}
          </Button>
        </div>
      </header>

      <div className="grid sm:grid-cols-3" style={card}>
        {[
          { label: "Public photos today", value: "184", hint: "23 added since 06:00" },
          { label: "Accounts posting this week", value: "1,042", hint: "38 countries" },
          {
            label: "Showing in Explore",
            value: String(visible.length),
            hint: activeRange.label.toLowerCase(),
          },
        ].map((s, i) => (
          <div
            key={s.label}
            className="p-4"
            style={{ borderTop: i > 0 ? "1px solid " + line : "none" }}
          >
            <div style={{ borderLeft: "none" }}>
              <Stat className="md-num" label={s.label} value={s.value} hint={s.hint} />
            </div>
          </div>
        ))}
      </div>

      <div className="pt-4">
        <Tabs tabs={TABS} active={tab} onChange={setTab} />
      </div>

      {tab === "photos" ? (
        <section aria-label="Recent public photos" className="pt-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3">
            <h2 className="text-[16px] font-semibold">Newest first</h2>
            <div role="group" aria-label="Filter photos by time" className="flex flex-wrap gap-2">
              {RANGES.map((r) => (
                <button
                  key={r.key}
                  type="button"
                  aria-pressed={range === r.key}
                  onClick={() => setRange(r.key)}
                  className="md-focus md-row px-3 text-[12px] font-medium"
                  style={chip(range === r.key)}
                >
                  {range === r.key ? (
                    <Check size={12} aria-hidden="true" className="mr-1 inline" />
                  ) : null}
                  {r.label}
                </button>
              ))}
            </div>
          </div>

          {gridState === "loading" ? (
            <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4" aria-live="polite">
              <li className="sr-only">Loading recent photos</li>
              {[0, 1, 2, 3].map((i) => (
                <li key={i} className="md-skel" style={{ ...card, animationDelay: i * 120 + "ms" }}>
                  <div style={{ aspectRatio: "1 / 1", backgroundColor: rgba(muted, 0.14) }} />
                  <div className="p-3" style={{ borderTop: "1px solid " + line }}>
                    <div style={{ height: 10, width: "80%", backgroundColor: rgba(muted, 0.22) }} />
                    <div
                      className="mt-2"
                      style={{ height: 10, width: "45%", backgroundColor: rgba(muted, 0.14) }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          ) : gridState === "error" ? (
            <div
              className="p-4 md-in"
              style={{ ...card, borderColor: rgba(accent, 0.45) }}
              role="alert"
            >
              <h3 className="flex items-center gap-2 text-[16px] font-semibold">
                <AlertCircle size={16} aria-hidden="true" style={{ color: accent }} />
                Explore stopped loading
              </h3>
              <p className="max-w-xl pt-2 text-[14px]" style={{ color: muted }}>
                The photo service did not answer in time. Your {activeRange.label.toLowerCase()}{" "}
                filter and the {visible.length} photos already loaded are still here.
              </p>
              <div className="flex items-center gap-2 pt-3">
                <Button
                  onClick={refresh}
                  className="md-focus"
                  style={{ backgroundColor: accent, color: bg, borderRadius: 1, minHeight: 36 }}
                >
                  Try again
                </Button>
                <Button
                  onClick={() => setGridState("ready")}
                  className="md-focus"
                  style={{
                    backgroundColor: bg,
                    color: fg,
                    border: "1px solid " + line,
                    borderRadius: 1,
                    minHeight: 36,
                  }}
                >
                  Keep what loaded
                </Button>
              </div>
            </div>
          ) : visible.length === 0 ? (
            <Empty
              title={"Nothing posted in the " + activeRange.label.toLowerCase()}
              description="Widen the time range to all time, or search for people whose photos you want in your feed."
              action={
                <Button
                  onClick={() => setRange("all")}
                  className="md-focus"
                  style={{ backgroundColor: accent, color: bg, borderRadius: 1, minHeight: 36 }}
                >
                  Show all time
                </Button>
              }
            />
          ) : (
            <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {visible.map((p) => (
                <li key={p.id} className={p.feature ? "sm:col-span-2 lg:row-span-2" : ""}>
                  <button
                    type="button"
                    onClick={() => navigate("photo-detail")}
                    aria-label={
                      "Open photo: " + p.caption + ", by " + p.display_name + ", posted " + p.age
                    }
                    className={
                      "md-tile md-focus flex h-full w-full flex-col overflow-hidden text-left" +
                      (p.isNew ? " md-in" : "")
                    }
                    style={card}
                  >
                    <div
                      className="relative flex-1 overflow-hidden"
                      style={{
                        aspectRatio: p.feature ? undefined : "1 / 1",
                        minHeight: p.feature ? 220 : undefined,
                      }}
                    >
                      <div
                        className="md-img h-full w-full"
                        style={{ backgroundColor: toneOf(p) }}
                      />
                      {p.isNew ? (
                        <span
                          className="absolute left-2 top-2 px-2 py-[2px] text-[12px] font-medium"
                          style={{ backgroundColor: accent, color: bg, borderRadius: 999 }}
                        >
                          New
                        </span>
                      ) : null}
                      {p.feature ? (
                        <span
                          className="absolute left-2 top-2 px-2 py-[2px] text-[12px] font-medium"
                          style={{
                            backgroundColor: bg,
                            color: fg,
                            border: "1px solid " + line,
                            borderRadius: 999,
                          }}
                        >
                          Most liked today
                        </span>
                      ) : null}
                    </div>
                    <div className="p-3" style={{ borderTop: "1px solid " + line }}>
                      <p className="text-[14px] font-medium leading-snug">{p.caption}</p>
                      <p className="pt-1 text-[12px]" style={{ color: muted }}>
                        @{p.username} · {p.age}
                      </p>
                      <p className="md-num flex gap-3 pt-2 text-[12px]" style={{ color: muted }}>
                        <span style={{ color: accent }}>{p.like_count.toLocaleString()} likes</span>
                        <span>{p.comment_count} comments</span>
                      </p>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : (
        <section aria-label="Find people" className="pt-4">
          <div className="p-4" style={card}>
            <Label htmlFor="people-search" className="text-[14px] font-medium">
              Search by username or name
            </Label>
            <p className="pt-1 text-[12px]" style={{ color: muted }}>
              Usernames look like marisol.ferran. Partial names work too.
            </p>
            <div className="flex items-center gap-2 pt-2">
              <div className="relative flex-1">
                <Search
                  size={14}
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2"
                  style={{ color: muted }}
                />
                <Input
                  id="people-search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") setQuery("");
                  }}
                  autoComplete="off"
                  className="md-focus w-full pl-9 text-[14px]"
                  style={{ borderRadius: 1, borderColor: line, minHeight: 40 }}
                />
              </div>
              {query ? (
                <Button
                  onClick={() => setQuery("")}
                  aria-label="Clear the people search"
                  className="md-focus"
                  style={{
                    backgroundColor: bg,
                    color: fg,
                    border: "1px solid " + line,
                    borderRadius: 1,
                    minHeight: 40,
                    minWidth: 44,
                  }}
                >
                  <X size={14} aria-hidden="true" />
                </Button>
              ) : null}
            </div>
          </div>

          <div className="flex items-baseline justify-between gap-3 pb-3 pt-4">
            <h2 className="text-[16px] font-semibold">
              {q ? "Search results" : "People posting this week"}
            </h2>
            <p className="md-num text-[12px]" style={{ color: muted }} aria-live="polite">
              {searchState === "searching"
                ? "Searching accounts"
                : q
                  ? results.length + (results.length === 1 ? " account matches" : " accounts match")
                  : PEOPLE.length + " accounts"}
            </p>
          </div>

          {searchState === "searching" ? (
            <ul style={card}>
              {[0, 1, 2].map((i) => (
                <li
                  key={i}
                  className="md-skel flex items-center gap-3 p-4"
                  style={{
                    borderTop: i > 0 ? "1px solid " + line : "none",
                    animationDelay: i * 120 + "ms",
                  }}
                >
                  <span
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: 999,
                      backgroundColor: rgba(muted, 0.2),
                    }}
                  />
                  <span className="flex-1">
                    <span
                      className="block"
                      style={{ height: 10, width: "35%", backgroundColor: rgba(muted, 0.22) }}
                    />
                    <span
                      className="mt-2 block"
                      style={{ height: 10, width: "20%", backgroundColor: rgba(muted, 0.14) }}
                    />
                  </span>
                </li>
              ))}
            </ul>
          ) : results.length === 0 ? (
            <Empty
              title={'No account matches "' + query.trim() + '"'}
              description="Check the spelling, or try part of a display name such as Mariam. Usernames never contain spaces."
              action={
                <Button
                  onClick={() => setTab("photos")}
                  className="md-focus"
                  style={{ backgroundColor: accent, color: bg, borderRadius: 1, minHeight: 36 }}
                >
                  Browse recent photos
                </Button>
              }
            />
          ) : (
            <ul style={card}>
              {results.map((u, i) => (
                <li key={u.id} style={{ borderTop: i > 0 ? "1px solid " + line : "none" }}>
                  <button
                    type="button"
                    onClick={() => navigate("profile")}
                    className="md-row md-focus flex w-full items-center gap-3 p-4 text-left"
                    onMouseEnter={(e) => {
                      e.currentTarget.style.backgroundColor = rgba(accent, 0.05);
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.backgroundColor = "transparent";
                    }}
                    aria-label={
                      "Open the profile of " + u.display_name + ", username " + u.username
                    }
                  >
                    <Avatar name={u.display_name} />
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="text-[14px] font-medium">{u.display_name}</span>
                        {u.fresh ? (
                          <Badge
                            style={{
                              borderRadius: 999,
                              backgroundColor: rgba(accent, 0.1),
                              color: accent,
                              border: "1px solid " + rgba(accent, 0.3),
                            }}
                          >
                            Joined this week
                          </Badge>
                        ) : null}
                      </span>
                      <span className="block truncate text-[12px]" style={{ color: muted }}>
                        @{u.username} · {u.note}
                      </span>
                    </span>
                    <span
                      className="md-num hidden text-right text-[12px] sm:block"
                      style={{ color: muted }}
                    >
                      <span className="block">{u.followers.toLocaleString()} followers</span>
                      <span className="block">{u.photos} photos</span>
                    </span>
                    <ChevronRight size={16} aria-hidden="true" style={{ color: muted }} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <div className="pt-4">
        <Separator className="opacity-40" />
        <p className="pt-3 text-[12px]" style={{ color: muted }}>
          Explore hides photos removed by their owner or by a moderator. Photos open full size with
          their caption, likes and comments.
        </p>
      </div>
    </div>
  );
}
