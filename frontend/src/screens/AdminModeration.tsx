// @ts-nocheck -- generated from the approved design under its JS runtime contract; not hand-written TypeScript.
import React from "react";

import * as UI from "@/lib/ui";
import { Icons } from "@/lib/icons";
import { brand } from "@/lib/brand";
import { useNavigate } from "@/lib/navigate";
import { api } from "@/api/client";

const { Button, Badge, Empty, Input, Label } = UI;

const { AlertCircle, CheckCircle, Trash, X } = Icons;

const QUEUE_FALLBACK_ERROR_MESSAGE = "The moderation queue could not be loaded.";
const REMOVE_FALLBACK_ERROR_MESSAGE = "This report could not be removed.";
const BAN_FALLBACK_ERROR_MESSAGE = "This user could not be banned.";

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
  const card = { border: "1px solid " + line, borderRadius: 1, backgroundColor: bg };

  // loading | denied | error | ready
  const [state, setState] = React.useState("loading");
  const [items, setItems] = React.useState([]);
  const [loadError, setLoadError] = React.useState("");
  const [confirmId, setConfirmId] = React.useState(null);
  const [busyId, setBusyId] = React.useState(null);
  const [removeError, setRemoveError] = React.useState({ id: null, message: "" });
  const [notice, setNotice] = React.useState("");
  const [banUserId, setBanUserId] = React.useState("");
  const [banBusy, setBanBusy] = React.useState(false);
  const [banError, setBanError] = React.useState("");
  const [banNotice, setBanNotice] = React.useState("");

  const load = React.useCallback(async () => {
    setState("loading");
    setLoadError("");
    const { data, error, response } = await api.GET("/admin/moderation/queue");
    if (error) {
      if (response && response.status === 403) {
        setState("denied");
        return;
      }
      setState("error");
      setLoadError(error.message ?? QUEUE_FALLBACK_ERROR_MESSAGE);
      return;
    }
    setItems(data.items ?? []);
    setState("ready");
  }, []);

  React.useEffect(() => {
    load();
  }, [load]);

  const remove = async (reportId) => {
    setBusyId(reportId);
    setRemoveError({ id: null, message: "" });
    const { data, error } = await api.POST("/admin/moderation/{report_id}/remove", {
      params: { path: { report_id: reportId } },
    });
    setBusyId(null);
    if (error) {
      setRemoveError({ id: reportId, message: error.message ?? REMOVE_FALLBACK_ERROR_MESSAGE });
      return;
    }
    setConfirmId(null);
    setItems((prev) => prev.filter((it) => it.reportId !== reportId));
    setNotice(data.message ?? "Content removed and report resolved.");
  };

  const banUser = async (event) => {
    event.preventDefault();
    if (!banUserId.trim()) return;
    setBanBusy(true);
    setBanError("");
    setBanNotice("");
    const { data, error } = await api.POST("/admin/users/{id}/ban", {
      params: { path: { id: banUserId.trim() } },
    });
    setBanBusy(false);
    if (error) {
      setBanError(error.message ?? BAN_FALLBACK_ERROR_MESSAGE);
      return;
    }
    setBanNotice(data.message ?? "User banned.");
    setBanUserId("");
  };

  if (state === "denied") {
    return (
      <div
        className="mx-auto max-w-[720px] p-6"
        style={{ fontFamily: brand.fontBody, color: fg, backgroundColor: bg }}
      >
        <h1 className="text-xl font-semibold" style={{ fontFamily: brand.fontHeading }}>
          Moderation queue
        </h1>
        <div className="mt-4 p-4" style={card} role="alert">
          <h2 className="flex items-center gap-2 text-base font-semibold">
            <AlertCircle size={16} aria-hidden="true" style={{ color: accent }} />
            Admins only
          </h2>
          <p className="mt-2 max-w-xl text-sm" style={{ color: muted }}>
            Moderation is limited to admins. Admin rights are granted by hand, so nobody can add
            themselves: ask an admin to add you, then open this page again.
          </p>
          <Button className="mt-4" onClick={() => navigate("explore")}>
            Back to explore
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div
      className="mx-auto max-w-[960px] p-6"
      style={{ fontFamily: brand.fontBody, color: fg, backgroundColor: bg }}
    >
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold" style={{ fontFamily: brand.fontHeading }}>
            Moderation queue
          </h1>
          <p className="mt-1 text-sm" style={{ color: muted }}>
            Reported photos and comments waiting for an admin to review.
          </p>
        </div>
      </header>

      <form onSubmit={banUser} className="mt-4 flex flex-wrap items-end gap-2 p-4" style={card}>
        <div className="flex flex-col gap-1">
          <Label htmlFor="ban-user-id">Ban a user</Label>
          <Input
            id="ban-user-id"
            value={banUserId}
            onChange={(e) => setBanUserId(e.target.value)}
            placeholder="User ID"
            disabled={banBusy}
          />
        </div>
        <Button type="submit" variant="danger" disabled={banBusy || !banUserId.trim()}>
          <X size={14} aria-hidden="true" />
          {banBusy ? "Banning" : "Ban user"}
        </Button>
      </form>

      <div aria-live="polite" className="mt-3">
        {banNotice ? (
          <div
            className="flex items-start gap-2 p-3 text-sm"
            style={{ ...card, backgroundColor: rgba(accent, 0.07) }}
          >
            <CheckCircle size={16} aria-hidden="true" style={{ color: accent, marginTop: 2 }} />
            <p className="flex-1">{banNotice}</p>
          </div>
        ) : null}
        {banError ? (
          <p role="alert" className="mt-2 p-3 text-sm" style={{ ...card, color: accent }}>
            {banError}
          </p>
        ) : null}
      </div>

      <div aria-live="polite" className="mt-3">
        {notice ? (
          <div
            className="flex items-start gap-2 p-3 text-sm"
            style={{ ...card, backgroundColor: rgba(accent, 0.07) }}
          >
            <CheckCircle size={16} aria-hidden="true" style={{ color: accent, marginTop: 2 }} />
            <p className="flex-1">{notice}</p>
          </div>
        ) : null}
      </div>

      <div className="mt-4">
        {state === "loading" ? (
          <ul aria-live="polite">
            <li className="sr-only">Loading the moderation queue</li>
            {[0, 1, 2].map((i) => (
              <li key={i} className="p-4" style={{ ...card, marginTop: i > 0 ? 8 : 0 }}>
                <div style={{ height: 10, width: "40%", backgroundColor: rgba(muted, 0.2) }} />
                <div
                  className="mt-2"
                  style={{ height: 10, width: "70%", backgroundColor: rgba(muted, 0.14) }}
                />
              </li>
            ))}
          </ul>
        ) : state === "error" ? (
          <div className="p-4" style={{ ...card, borderColor: rgba(accent, 0.45) }} role="alert">
            <h2 className="flex items-center gap-2 text-base font-semibold">
              <AlertCircle size={16} aria-hidden="true" style={{ color: accent }} />
              The moderation queue stopped loading
            </h2>
            <p className="mt-2 text-sm" style={{ color: muted }}>
              {loadError}
            </p>
            <Button className="mt-3" onClick={load}>
              Try again
            </Button>
          </div>
        ) : items.length === 0 ? (
          <Empty
            title="Queue clear"
            description="There are no reported photos or comments waiting for review. New reports will appear here."
          />
        ) : (
          <ul className="flex flex-col gap-2">
            {items.map((item) => (
              <li key={item.reportId} className="p-4" style={card}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <Badge>{item.targetType === "photo" ? "Photo" : "Comment"}</Badge>
                      <span className="text-sm font-medium">
                        {item.reason ?? "No reason given"}
                      </span>
                    </div>
                    <p className="mt-1 text-xs" style={{ color: muted }}>
                      {item.reporterCount} {item.reporterCount === 1 ? "report" : "reports"}
                      {" · "}
                      {item.createdAt}
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    {confirmId === item.reportId ? (
                      <div className="flex items-center gap-2">
                        <span className="text-xs" style={{ color: muted }}>
                          Remove this {item.targetType} for everyone?
                        </span>
                        <Button
                          onClick={() => remove(item.reportId)}
                          disabled={busyId === item.reportId}
                        >
                          {busyId === item.reportId ? "Removing" : "Yes, remove it"}
                        </Button>
                        <Button
                          variant="secondary"
                          onClick={() => setConfirmId(null)}
                          disabled={busyId === item.reportId}
                        >
                          Cancel
                        </Button>
                      </div>
                    ) : (
                      <Button variant="secondary" onClick={() => setConfirmId(item.reportId)}>
                        <Trash size={14} aria-hidden="true" />
                        Remove {item.targetType}
                      </Button>
                    )}
                  </div>
                </div>
                {removeError.id === item.reportId ? (
                  <p role="alert" className="mt-2 text-xs" style={{ color: accent }}>
                    {removeError.message}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
