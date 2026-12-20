// @ts-nocheck -- generated from the approved design under its JS runtime contract; not hand-written TypeScript.
import React from "react";
import { useNavigate as useRouterNavigate } from "react-router-dom";

import * as UI from "@/lib/ui";
import { Icons } from "@/lib/icons";
import { brand } from "@/lib/brand";
import { api } from "@/api/client";
import { mediaUrl } from "@/lib/api";

const { Button, Input, Label, Avatar, Separator, Tabs, Empty } = UI;

const { Search, X, ChevronRight, AlertCircle } = Icons;

const SEARCH_FALLBACK_ERROR_MESSAGE = "The search could not be completed.";
const EXPLORE_FALLBACK_ERROR_MESSAGE = "The explore feed could not be loaded.";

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
  const routerNavigate = useRouterNavigate();
  const fg = brand.primaryColor;
  const muted = brand.neutralColor;
  const accent = brand.accentColor;
  const bg = brand.backgroundColor;
  const line = rgba(brand.primaryColor, 0.12);

  const [tab, setTab] = React.useState("photos");
  const [photos, setPhotos] = React.useState([]);
  const [gridState, setGridState] = React.useState("loading"); // loading | ready | error
  const [gridError, setGridError] = React.useState("");
  const [query, setQuery] = React.useState("");
  const [searchState, setSearchState] = React.useState("idle"); // idle | searching | error | done
  const [results, setResults] = React.useState([]);
  const [emptyStateMessage, setEmptyStateMessage] = React.useState("");
  const [searchError, setSearchError] = React.useState("");
  const searchRequestId = React.useRef(0);

  const openPhoto = (id) => routerNavigate("/photo-detail?id=" + encodeURIComponent(id));

  const loadExplore = React.useCallback(async () => {
    setGridState("loading");
    setGridError("");
    const { data, error } = await api.GET("/explore");
    if (error) {
      setGridState("error");
      setGridError(error.message ?? EXPLORE_FALLBACK_ERROR_MESSAGE);
      return;
    }
    setPhotos(data.items ?? []);
    setGridState("ready");
  }, []);

  React.useEffect(() => {
    loadExplore();
  }, [loadExplore]);

  React.useEffect(() => {
    const term = query.trim();
    if (!term) {
      searchRequestId.current += 1;
      setSearchState("idle");
      setResults([]);
      setEmptyStateMessage("");
      setSearchError("");
      return;
    }
    const requestId = ++searchRequestId.current;
    setSearchState("searching");
    const t = setTimeout(async () => {
      const { data, error } = await api.GET("/search/users", { params: { query: { q: term } } });
      if (searchRequestId.current !== requestId) return;
      if (error) {
        setSearchState("error");
        setSearchError(error.message ?? SEARCH_FALLBACK_ERROR_MESSAGE);
        return;
      }
      setResults(data.items ?? []);
      setEmptyStateMessage(data.emptyStateMessage ?? "");
      setSearchState("done");
    }, 320);
    return () => clearTimeout(t);
  }, [query]);

  const q = query.trim();

  const card = { border: "1px solid " + line, borderRadius: 1, backgroundColor: bg };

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
      </header>

      <div className="pt-4">
        <Tabs tabs={TABS} active={tab} onChange={setTab} />
      </div>

      {tab === "photos" ? (
        <section aria-label="Recent public photos" className="pt-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3">
            <h2 className="text-[16px] font-semibold">Newest first</h2>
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
                {gridError}
              </p>
              <div className="flex items-center gap-2 pt-3">
                <Button
                  onClick={loadExplore}
                  className="md-focus"
                  style={{ backgroundColor: accent, color: bg, borderRadius: 1, minHeight: 36 }}
                >
                  Try again
                </Button>
              </div>
            </div>
          ) : photos.length === 0 ? (
            <Empty
              title="No public photos yet"
              description="Nobody has posted a public photo yet. Check back soon, or search for people whose photos you want in your feed."
            />
          ) : (
            <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {photos.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => openPhoto(p.id)}
                    aria-label={"Open photo: " + p.caption + ", by " + p.ownerUsername}
                    className="md-tile md-focus flex h-full w-full flex-col overflow-hidden text-left"
                    style={card}
                  >
                    <div
                      className="relative flex-1 overflow-hidden"
                      style={{ aspectRatio: "1 / 1" }}
                    >
                      <img
                        src={mediaUrl(p.thumbnailUrl ?? p.photoUrl)}
                        alt={p.caption}
                        className="md-img h-full w-full object-cover"
                      />
                    </div>
                    <div className="p-3" style={{ borderTop: "1px solid " + line }}>
                      <p className="text-[14px] font-medium leading-snug">{p.caption}</p>
                      <p className="pt-1 text-[12px]" style={{ color: muted }}>
                        @{p.ownerUsername}
                      </p>
                      <p className="md-num flex gap-3 pt-2 text-[12px]" style={{ color: muted }}>
                        <span style={{ color: accent }}>{p.likesCount} likes</span>
                        <span>{p.commentsCount} comments</span>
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

          {q ? (
            <div className="flex items-baseline justify-between gap-3 pb-3 pt-4">
              <h2 className="text-[16px] font-semibold">Search results</h2>
              <p className="md-num text-[12px]" style={{ color: muted }} aria-live="polite">
                {searchState === "searching"
                  ? "Searching accounts"
                  : searchState === "done"
                    ? results.length +
                      (results.length === 1 ? " account matches" : " accounts match")
                    : ""}
              </p>
            </div>
          ) : (
            <p className="pt-4 text-[14px]" style={{ color: muted }}>
              Enter a username or name above to find people to follow.
            </p>
          )}

          {!q ? null : searchState === "searching" ? (
            <ul style={card} aria-live="polite">
              <li className="sr-only">Searching accounts</li>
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
          ) : searchState === "error" ? (
            <div
              className="p-4 md-in"
              style={{ ...card, borderColor: rgba(accent, 0.45) }}
              role="alert"
            >
              <h3 className="flex items-center gap-2 text-[16px] font-semibold">
                <AlertCircle size={16} aria-hidden="true" style={{ color: accent }} />
                Search failed
              </h3>
              <p className="max-w-xl pt-2 text-[14px]" style={{ color: muted }}>
                {searchError}
              </p>
            </div>
          ) : results.length === 0 ? (
            <Empty
              title={emptyStateMessage || 'No account matches "' + query.trim() + '"'}
              description="Check the spelling, or try part of a display name. Usernames never contain spaces."
            />
          ) : (
            <ul style={card}>
              {results.map((u, i) => (
                <li key={u.username} style={{ borderTop: i > 0 ? "1px solid " + line : "none" }}>
                  <button
                    type="button"
                    onClick={() =>
                      routerNavigate("/profile?username=" + encodeURIComponent(u.username))
                    }
                    className="md-row md-focus flex w-full items-center gap-3 p-4 text-left"
                    onMouseEnter={(e) => {
                      e.currentTarget.style.backgroundColor = rgba(accent, 0.05);
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.backgroundColor = "transparent";
                    }}
                    aria-label={"Open the profile of " + u.username}
                  >
                    <Avatar name={u.username} src={mediaUrl(u.avatarUrl)} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14px] font-medium">@{u.username}</span>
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
