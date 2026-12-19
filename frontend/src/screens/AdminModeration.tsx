// @ts-nocheck -- generated from the approved design under its JS runtime contract; not hand-written TypeScript.
/* eslint-disable @typescript-eslint/no-unused-vars */
import React from "react";

import * as UI from "@/lib/ui";
import { Icons } from "@/lib/icons";
import { brand } from "@/lib/brand";
import { useNavigate } from "@/lib/navigate";
import { DataTable } from "@/blocks";

const { Button, Input, Label, Select, Badge, Avatar, Tabs, Stat, Empty } = UI;

const { Search, X, AlertCircle, CheckCircle } = Icons;

const PRODUCT = "midea-343";
const SESSION = { username: "r.achterberg", display_name: "Rosa Achterberg", is_admin: true };

const rgba = (hex, a) => {
  const n = parseInt(String(hex).replace("#", ""), 16);
  return "rgba(" + ((n >> 16) & 255) + "," + ((n >> 8) & 255) + "," + (n & 255) + "," + a + ")";
};

const REASONS = [
  "Spam or scam",
  "Harassment",
  "Hate speech",
  "Nudity or sexual content",
  "Violence or gore",
  "Copyright",
];

const OPEN_REPORTS = [
  {
    id: "R-4821",
    type: "photo",
    ref: "ph_8f2c41",
    owner: "tomasz.w",
    name: "Tomasz Wiśniewski",
    body: "Giveaway! DM me for free camera gear, 12 sets left",
    reason: "Spam or scam",
    reporters: 11,
    first: "18 Dec, 08:41",
    last: "18 Dec, 12:06",
    age: "4h open",
    meta: "1440 x 1080, 2.1 MB, uploaded 17 Dec",
  },
  {
    id: "R-4818",
    type: "comment",
    ref: "cm_30b7a9",
    owner: "marc.dupont",
    name: "Marc Dupont",
    body: "Nobody wants to see this. Do everyone a favour and delete your account.",
    reason: "Harassment",
    reporters: 6,
    first: "18 Dec, 07:55",
    last: "18 Dec, 10:12",
    age: "5h open",
    meta: "On photo ph_7a1104 by @lena.kraus",
  },
  {
    id: "R-4815",
    type: "photo",
    ref: "ph_5c90de",
    owner: "dan.okafor",
    name: "Dan Okafor",
    body: "Night ride through the Rotterdam tunnel",
    reason: "Violence or gore",
    reporters: 4,
    first: "17 Dec, 22:30",
    last: "18 Dec, 06:48",
    age: "14h open",
    meta: "1080 x 1350, 3.4 MB, uploaded 17 Dec",
    fails: true,
  },
  {
    id: "R-4809",
    type: "comment",
    ref: "cm_2f4411",
    owner: "ines.ferreira",
    name: "Inês Ferreira",
    body: "People like you should not be allowed to post here at all.",
    reason: "Hate speech",
    reporters: 3,
    first: "17 Dec, 19:02",
    last: "17 Dec, 23:55",
    age: "17h open",
  },
  {
    id: "R-4806",
    type: "photo",
    ref: "ph_11ba77",
    owner: "sofia.rinaldi",
    name: "Sofia Rinaldi",
    body: "Trail markers above Lago di Braies",
    reason: "Copyright",
    reporters: 2,
    first: "17 Dec, 15:20",
    last: "17 Dec, 18:40",
    age: "21h open",
    meta: "2048 x 1365, 4.6 MB, uploaded 16 Dec",
  },
  {
    id: "R-4802",
    type: "comment",
    ref: "cm_9d0c15",
    owner: "kirsten.vos",
    name: "Kirsten Vos",
    body: "Follow back and I will send you 2k likes, link in my bio.",
    reason: "Spam or scam",
    reporters: 2,
    first: "17 Dec, 11:08",
    last: "17 Dec, 12:44",
    age: "1d open",
  },
  {
    id: "R-4798",
    type: "photo",
    ref: "ph_6e2200",
    owner: "lena.kraus",
    name: "Lena Kraus",
    body: "Studio test roll, Kreuzberg rooftops",
    reason: "Nudity or sexual content",
    reporters: 1,
    first: "16 Dec, 20:15",
    last: "16 Dec, 20:15",
    age: "2d open",
    meta: "1200 x 1600, 1.8 MB, uploaded 16 Dec",
  },
];

const INCOMING = {
  id: "R-4824",
  type: "comment",
  ref: "cm_4b8f02",
  owner: "pieter.boone",
  name: "Pieter Boone",
  body: "Cheap followers here, DM for the price list.",
  reason: "Spam or scam",
  reporters: 3,
  first: "18 Dec, 13:02",
  last: "18 Dec, 13:19",
  age: "Just now",
};

const RESOLVED = [
  {
    id: "R-4791",
    target: "@tomasz.w photo",
    reason: "Spam or scam",
    action: "Removed and banned",
    admin: "Rosa Achterberg",
    closed: "17 Dec, 16:20",
  },
  {
    id: "R-4787",
    target: "@marc.dupont comment",
    reason: "Harassment",
    action: "Removed",
    admin: "Rosa Achterberg",
    closed: "17 Dec, 14:02",
  },
  {
    id: "R-4780",
    target: "@hana.suzuki photo",
    reason: "Copyright",
    action: "Dismissed",
    admin: "Joost Bakker",
    closed: "17 Dec, 09:47",
  },
  {
    id: "R-4776",
    target: "@gavin.mull photo",
    reason: "Violence or gore",
    action: "Removed",
    admin: "Joost Bakker",
    closed: "16 Dec, 18:33",
  },
  {
    id: "R-4769",
    target: "@ella.fonseca comment",
    reason: "Hate speech",
    action: "Removed and banned",
    admin: "Rosa Achterberg",
    closed: "16 Dec, 11:15",
  },
  {
    id: "R-4761",
    target: "@amir.haddad photo",
    reason: "Nudity or sexual content",
    action: "Dismissed",
    admin: "Joost Bakker",
    closed: "15 Dec, 17:50",
  },
  {
    id: "R-4755",
    target: "@kirsten.vos comment",
    reason: "Spam or scam",
    action: "Removed",
    admin: "Rosa Achterberg",
    closed: "15 Dec, 10:04",
  },
];

const RESOLVED_COLUMNS = [
  { key: "id", label: "Report" },
  { key: "target", label: "Target" },
  { key: "reason", label: "Reason" },
  { key: "action", label: "Action taken" },
  { key: "admin", label: "Closed by" },
  { key: "closed", label: "Closed" },
];

export default function Screen() {
  const navigate = useNavigate();
  const [tab, setTab] = React.useState("open");
  const [open, setOpen] = React.useState(OPEN_REPORTS);
  const [resolved, setResolved] = React.useState(RESOLVED);
  const [query, setQuery] = React.useState("");
  const [reason, setReason] = React.useState("all");
  const [selId, setSelId] = React.useState(OPEN_REPORTS[0].id);
  const [confirm, setConfirm] = React.useState(null);
  const [busy, setBusy] = React.useState("");
  const [error, setError] = React.useState("");
  const [notice, setNotice] = React.useState("");
  const [syncing, setSyncing] = React.useState(false);
  const [synced, setSynced] = React.useState("12:58");
  const [freshId, setFreshId] = React.useState(null);
  const [revealed, setRevealed] = React.useState({});
  const timers = React.useRef([]);
  const retried = React.useRef({});

  React.useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const later = (fn, ms) => timers.current.push(setTimeout(fn, ms));

  React.useEffect(() => {
    if (!confirm) return;
    const onKey = (e) => {
      if (e.key === "Escape") setConfirm(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [confirm]);

  const hair = rgba(brand.primaryColor, 0.14);
  const muted = brand.neutralColor;
  const accent = brand.accentColor;

  if (!SESSION.is_admin) {
    return (
      <div
        className="mx-auto max-w-[1280px] p-6"
        style={{
          fontFamily: brand.fontBody,
          color: brand.primaryColor,
          "--hair": hair,
          "--ring": accent,
        }}
      >
        <h1 className="text-xl font-semibold">Moderation queue</h1>
        <div className="mt-4 border p-4 border-[color:var(--hair)]">
          <h2 className="text-base font-semibold">Moderation is limited to admins</h2>
          <p className="mt-2 max-w-xl text-sm" style={{ color: muted }}>
            You are signed in as @{SESSION.username}, a standard member. Admin rights on {PRODUCT}{" "}
            are granted by hand, so nobody can add themselves. Ask an admin to add you, then open
            this page again.
          </p>
          <Button className="mt-4" onClick={() => navigate("explore")}>
            Back to explore
          </Button>
        </div>
      </div>
    );
  }

  const visible = open.filter(
    (r) =>
      (reason === "all" || r.reason === reason) &&
      (query.trim() === "" ||
        (r.id + " " + r.owner + " " + r.name + " " + r.body + " " + r.reason)
          .toLowerCase()
          .includes(query.trim().toLowerCase())),
  );
  const sel = visible.find((r) => r.id === selId) || visible[0] || null;

  const Tally = ({ n }) => (
    <span aria-hidden="true" className="flex items-end gap-[2px]">
      {Array.from({ length: Math.min(n, 10) }).map((_, i) => (
        <span
          key={i}
          className="w-[2px]"
          style={{ height: 10, backgroundColor: n >= 6 ? brand.primaryColor : muted }}
        />
      ))}
    </span>
  );

  const close = (report, action, line) => {
    setOpen((prev) =>
      prev.filter((r) =>
        action === "Removed and banned" ? r.owner !== report.owner : r.id !== report.id,
      ),
    );
    setResolved((prev) => [
      {
        id: report.id,
        target: "@" + report.owner + " " + report.type,
        reason: report.reason,
        action,
        admin: SESSION.display_name,
        closed: "18 Dec, 13:24",
      },
      ...prev,
    ]);
    setConfirm(null);
    setError("");
    setNotice(line);
  };

  const act = (kind) => {
    setBusy(kind);
    setError("");
    later(() => {
      setBusy("");
      if (kind === "remove" && sel.fails && !retried.current[sel.id]) {
        retried.current[sel.id] = true;
        setError(
          "The photo file in S3 did not confirm the delete, so " +
            sel.id +
            " is still open. Nothing was changed. Try again.",
        );
        return;
      }
      if (kind === "remove")
        close(
          sel,
          "Removed",
          "Removed the " +
            sel.type +
            " in " +
            sel.id +
            ". It is gone from every feed, grid and explore page.",
        );
      if (kind === "dismiss")
        close(
          sel,
          "Dismissed",
          "Closed " + sel.id + " with no action. The " + sel.type + " stays up.",
        );
      if (kind === "ban") {
        const also = open.filter((r) => r.owner === sel.owner).length - 1;
        close(
          sel,
          "Removed and banned",
          "Banned @" +
            sel.owner +
            ". Sessions ended, their photos are no longer public" +
            (also > 0 ? ", and " + also + " other open report closed with them." : "."),
        );
      }
    }, 650);
  };

  const refresh = () => {
    setSyncing(true);
    setNotice("");
    later(() => {
      setSyncing(false);
      setSynced("13:24");
      setOpen((prev) => (prev.some((r) => r.id === INCOMING.id) ? prev : [INCOMING, ...prev]));
      setFreshId(INCOMING.id);
    }, 800);
  };

  return (
    <div
      className="mx-auto max-w-[1280px] p-6"
      style={{
        fontFamily: brand.fontBody,
        color: brand.primaryColor,
        backgroundColor: brand.backgroundColor,
        "--hair": hair,
        "--ring": accent,
      }}
    >
      <style>
        {
          "@keyframes rowIn{from{opacity:0;transform:translateY(-6px)}to{opacity:1;transform:none}}@media (prefers-reduced-motion: reduce){*{animation:none!important;transition:none!important}}"
        }
      </style>

      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold" style={{ fontFamily: brand.fontHeading }}>
            Moderation queue
          </h1>
          <p className="mt-1 text-sm" style={{ color: muted }}>
            Reported photos and comments across {PRODUCT}, oldest report first.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-xs tabular-nums" style={{ color: muted }}>
            {syncing ? "Checking for new reports" : "Synced at " + synced}
          </span>
          <Button
            variant="secondary"
            onClick={refresh}
            disabled={syncing}
            className="focus-visible:[outline:2px_solid_var(--ring)] focus-visible:[outline-offset:2px]"
          >
            {syncing ? "Refreshing" : "Refresh queue"}
          </Button>
        </div>
      </header>

      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat
          className="border p-3 border-[color:var(--hair)] tabular-nums"
          label="Open reports"
          value={String(open.length)}
          hint="Waiting on an admin"
        />
        <Stat
          className="border p-3 border-[color:var(--hair)] tabular-nums"
          label="Open over 24h"
          value="2"
          hint="Oldest is R-4798"
        />
        <Stat
          className="border p-3 border-[color:var(--hair)] tabular-nums"
          label="Removed this week"
          value="18"
          hint="Photos and comments"
        />
        <Stat
          className="border p-3 border-[color:var(--hair)] tabular-nums"
          label="Accounts banned"
          value="3"
          hint="Since 15 Dec"
        />
      </div>

      <div className="mt-4">
        <Tabs
          tabs={[
            { key: "open", label: "Open reports (" + open.length + ")" },
            { key: "resolved", label: "Resolved" },
          ]}
          active={tab}
          onChange={setTab}
        />
      </div>

      <div aria-live="polite" className="mt-3">
        {notice ? (
          <div
            className="flex items-start gap-2 border p-3 text-sm border-[color:var(--hair)]"
            style={{ backgroundColor: rgba(accent, 0.07) }}
          >
            <CheckCircle size={16} aria-hidden="true" style={{ color: accent, marginTop: 2 }} />
            <p className="flex-1">{notice}</p>
            <button
              type="button"
              aria-label="Dismiss this message"
              onClick={() => setNotice("")}
              className="p-1 focus-visible:[outline:2px_solid_var(--ring)]"
            >
              <X size={14} aria-hidden="true" />
            </button>
          </div>
        ) : null}
      </div>

      {tab === "resolved" ? (
        <div className="mt-4">
          <h2 className="text-base font-semibold">Closed reports</h2>
          <p className="mb-3 mt-1 text-sm" style={{ color: muted }}>
            A read-only record of every decision. Entries cannot be edited or deleted.
          </p>
          <div className="tabular-nums">
            <DataTable
              columns={RESOLVED_COLUMNS}
              rows={resolved}
              searchKeys={["id", "target", "reason", "admin"]}
              filterKey="action"
              pageSize={6}
              emptyText="No reports have been closed yet."
            />
          </div>
        </div>
      ) : (
        <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_380px]">
          <section aria-label="Open reports" className="border border-[color:var(--hair)]">
            <div className="flex flex-wrap items-end gap-3 border-b p-3 border-[color:var(--hair)]">
              <div className="min-w-[220px] flex-1">
                <Label htmlFor="mq-search" className="text-xs">
                  Search reports
                </Label>
                <Input
                  id="mq-search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Username, report ID or wording"
                  className="mt-1 focus-visible:[outline:2px_solid_var(--ring)]"
                />
              </div>
              <div className="w-56">
                <Label htmlFor="mq-reason" className="text-xs">
                  Reason
                </Label>
                <Select
                  id="mq-reason"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="mt-1 focus-visible:[outline:2px_solid_var(--ring)]"
                  options={[{ value: "all", label: "All reasons" }].concat(
                    REASONS.map((r) => ({ value: r, label: r })),
                  )}
                />
              </div>
            </div>

            {syncing ? (
              <ul className="divide-y divide-[color:var(--hair)]">
                {[0, 1, 2].map((i) => (
                  <li key={i} className="px-4 py-3">
                    <div
                      className="h-4 w-48 animate-pulse"
                      style={{ backgroundColor: rgba(brand.primaryColor, 0.09) }}
                    />
                    <div
                      className="mt-2 h-3 w-72 animate-pulse"
                      style={{ backgroundColor: rgba(brand.primaryColor, 0.06) }}
                    />
                    <div
                      className="mt-3 h-3 w-32 animate-pulse"
                      style={{ backgroundColor: rgba(brand.primaryColor, 0.06) }}
                    />
                  </li>
                ))}
              </ul>
            ) : visible.length === 0 ? (
              <div className="p-4">
                {open.length === 0 ? (
                  <Empty
                    title="Queue clear"
                    description={
                      "Every report on " +
                      PRODUCT +
                      " has been dealt with. New reports land here the moment someone reports a photo or a comment."
                    }
                    action={
                      <Button variant="secondary" onClick={() => navigate("explore")}>
                        Browse explore
                      </Button>
                    }
                  />
                ) : (
                  <Empty
                    title="No reports match that search"
                    description="Nothing in the open queue matches those words and that reason. Clear the search or pick another reason."
                    action={
                      <Button
                        variant="secondary"
                        onClick={() => {
                          setQuery("");
                          setReason("all");
                        }}
                      >
                        Clear filters
                      </Button>
                    }
                  />
                )}
              </div>
            ) : (
              <ul className="divide-y divide-[color:var(--hair)]">
                {visible.map((r) => {
                  const on = sel && sel.id === r.id;
                  return (
                    <li
                      key={r.id}
                      style={
                        r.id === freshId
                          ? { animation: "rowIn 300ms cubic-bezier(0.23,1,0.32,1)" }
                          : undefined
                      }
                    >
                      <button
                        type="button"
                        aria-current={on ? "true" : undefined}
                        onClick={() => {
                          setSelId(r.id);
                          setConfirm(null);
                          setError("");
                        }}
                        className="flex w-full items-start gap-3 px-4 py-3 text-left transition-colors duration-150 focus-visible:[outline:2px_solid_var(--ring)] focus-visible:[outline-offset:-2px]"
                        style={{
                          backgroundColor: on ? rgba(accent, 0.06) : "transparent",
                          borderLeft: "2px solid " + (on ? accent : "transparent"),
                        }}
                      >
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center gap-2">
                            <span className="text-sm font-medium">{r.reason}</span>
                            <Badge>{r.type === "photo" ? "Photo" : "Comment"}</Badge>
                            <span className="text-xs tabular-nums" style={{ color: muted }}>
                              {r.id}
                            </span>
                          </span>
                          <span className="mt-1 block truncate text-xs" style={{ color: muted }}>
                            {r.type === "comment" ? "“" + r.body + "”" : r.body}
                          </span>
                          <span className="mt-2 flex items-center gap-2">
                            <Tally n={r.reporters} />
                            <span className="text-xs tabular-nums">{r.reporters} reports</span>
                            <span className="text-xs" style={{ color: muted }}>
                              @{r.owner}
                            </span>
                          </span>
                        </span>
                        <span
                          className="whitespace-nowrap text-xs tabular-nums"
                          style={{ color: muted }}
                        >
                          {r.age}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <aside
            aria-label="Report detail"
            className="h-fit border border-[color:var(--hair)] lg:sticky lg:top-4"
          >
            {!sel ? (
              <div className="p-4">
                <h2 className="text-base font-semibold">Nothing selected</h2>
                <p className="mt-2 text-sm" style={{ color: muted }}>
                  Pick a report on the left to see what was reported, who reported it, and what you
                  can do about it.
                </p>
              </div>
            ) : (
              <div>
                <div className="flex items-center justify-between gap-2 border-b p-3 border-[color:var(--hair)]">
                  <h2 className="text-base font-semibold tabular-nums">{sel.id}</h2>
                  <Badge>{sel.type === "photo" ? "Photo" : "Comment"}</Badge>
                </div>

                <div className="space-y-3 p-4">
                  {sel.type === "photo" ? (
                    <div className="border p-3 border-[color:var(--hair)]">
                      {revealed[sel.id] ? (
                        <div>
                          <div
                            className="flex h-28 items-center justify-center text-xs tabular-nums"
                            style={{
                              backgroundColor: rgba(brand.primaryColor, 0.07),
                              color: muted,
                            }}
                          >
                            {sel.ref}.jpg
                          </div>
                          <p className="mt-2 text-xs tabular-nums" style={{ color: muted }}>
                            {sel.meta}
                          </p>
                        </div>
                      ) : (
                        <div>
                          <div
                            className="flex h-28 items-center justify-center"
                            style={{
                              backgroundImage:
                                "repeating-linear-gradient(135deg," +
                                rgba(brand.primaryColor, 0.08) +
                                "," +
                                rgba(brand.primaryColor, 0.08) +
                                " 6px, transparent 6px, transparent 12px)",
                            }}
                          >
                            <span className="text-xs" style={{ color: muted }}>
                              Hidden until you open it
                            </span>
                          </div>
                          <Button
                            variant="secondary"
                            className="mt-2 w-full focus-visible:[outline:2px_solid_var(--ring)]"
                            onClick={() => setRevealed({ ...revealed, [sel.id]: true })}
                          >
                            Show reported photo
                          </Button>
                        </div>
                      )}
                      <p className="mt-2 text-sm">{sel.body}</p>
                    </div>
                  ) : (
                    <blockquote
                      className="border-l-2 p-3 text-sm border-[color:var(--hair)]"
                      style={{ backgroundColor: rgba(brand.primaryColor, 0.03) }}
                    >
                      {"“" + sel.body + "”"}
                      <footer className="mt-2 text-xs tabular-nums" style={{ color: muted }}>
                        {sel.meta || "Comment " + sel.ref}
                      </footer>
                    </blockquote>
                  )}

                  <div className="flex items-center gap-3 border-t pt-3 border-[color:var(--hair)]">
                    <Avatar name={sel.name} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{sel.name}</p>
                      <p className="truncate text-xs" style={{ color: muted }}>
                        @{sel.owner}
                      </p>
                    </div>
                    <Button
                      variant="ghost"
                      onClick={() => navigate("profile")}
                      className="focus-visible:[outline:2px_solid_var(--ring)]"
                    >
                      View profile
                    </Button>
                  </div>

                  <dl className="grid grid-cols-[110px_1fr] gap-x-3 gap-y-2 border-t pt-3 text-sm border-[color:var(--hair)]">
                    <dt style={{ color: muted }}>Reason</dt>
                    <dd>{sel.reason}</dd>
                    <dt style={{ color: muted }}>Reporters</dt>
                    <dd className="flex items-center gap-2 tabular-nums">
                      <Tally n={sel.reporters} />
                      {sel.reporters}
                    </dd>
                    <dt style={{ color: muted }}>First report</dt>
                    <dd className="tabular-nums">{sel.first}</dd>
                    <dt style={{ color: muted }}>Latest</dt>
                    <dd className="tabular-nums">{sel.last}</dd>
                  </dl>

                  {sel.type === "photo" ? (
                    <Button
                      variant="ghost"
                      className="px-0 focus-visible:[outline:2px_solid_var(--ring)]"
                      onClick={() => navigate("photo-detail")}
                    >
                      Open photo in the app
                    </Button>
                  ) : null}
                </div>

                {error ? (
                  <div
                    role="alert"
                    className="mx-4 mb-3 flex items-start gap-2 border p-3 text-sm border-[color:var(--hair)]"
                    style={{ backgroundColor: rgba(brand.primaryColor, 0.04) }}
                  >
                    <AlertCircle size={16} aria-hidden="true" style={{ marginTop: 2 }} />
                    <p>{error}</p>
                  </div>
                ) : null}

                <div className="border-t p-3 border-[color:var(--hair)]">
                  {confirm ? (
                    <div
                      role="alertdialog"
                      aria-label={
                        confirm === "ban"
                          ? "Confirm ban"
                          : confirm === "remove"
                            ? "Confirm removal"
                            : "Confirm dismissal"
                      }
                    >
                      <p className="text-sm">
                        {confirm === "remove"
                          ? "Remove this " +
                            sel.type +
                            " for everyone? Its thumbnail, likes and comments go with it and the report is closed."
                          : confirm === "ban"
                            ? "Ban @" +
                              sel.owner +
                              "? Their sessions end now, they cannot sign in again, and their photos stop being public."
                            : "Close " +
                              sel.id +
                              " with no action? The " +
                              sel.type +
                              " stays up and the reporters are not told."}
                      </p>
                      <div className="mt-3 flex gap-2">
                        <Button
                          onClick={() => act(confirm)}
                          disabled={busy !== ""}
                          className="focus-visible:[outline:2px_solid_var(--ring)]"
                          style={{
                            backgroundColor: brand.primaryColor,
                            color: brand.backgroundColor,
                          }}
                        >
                          {busy
                            ? confirm === "ban"
                              ? "Banning"
                              : confirm === "remove"
                                ? "Removing"
                                : "Closing"
                            : confirm === "ban"
                              ? "Yes, ban the account"
                              : confirm === "remove"
                                ? "Yes, remove it"
                                : "Yes, dismiss"}
                        </Button>
                        <Button
                          variant="secondary"
                          onClick={() => setConfirm(null)}
                          disabled={busy !== ""}
                          className="focus-visible:[outline:2px_solid_var(--ring)]"
                        >
                          Cancel
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      <Button
                        onClick={() => setConfirm("remove")}
                        className="focus-visible:[outline:2px_solid_var(--ring)]"
                        style={{
                          backgroundColor: brand.primaryColor,
                          color: brand.backgroundColor,
                        }}
                      >
                        Remove {sel.type}
                      </Button>
                      <Button
                        variant="secondary"
                        onClick={() => setConfirm("ban")}
                        className="focus-visible:[outline:2px_solid_var(--ring)]"
                      >
                        Ban @{sel.owner}
                      </Button>
                      <Button
                        variant="ghost"
                        onClick={() => setConfirm("dismiss")}
                        className="focus-visible:[outline:2px_solid_var(--ring)]"
                      >
                        Dismiss
                      </Button>
                    </div>
                  )}
                  <p className="mt-3 text-xs" style={{ color: muted }}>
                    Every decision is recorded under your name in the resolved tab.
                  </p>
                </div>
              </div>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
