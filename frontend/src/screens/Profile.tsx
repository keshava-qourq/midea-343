// @ts-nocheck -- generated from the approved design under its JS runtime contract; not hand-written TypeScript.

import React from "react";
import { useSearchParams } from "react-router-dom";

import * as UI from "@/lib/ui";
import { Icons } from "@/lib/icons";
import { brand } from "@/lib/brand";
import { DataForm, DataList } from "@/blocks";
import { PhotoUpload } from "@/blocks/photo-upload";
import { api } from "@/api/client";
import { mediaUrl } from "@/lib/api";

const { Button, Label, Input, Avatar, Stat } = UI;

const { X, Trash, Edit, AlertCircle, CheckCircle } = Icons;

// Profile - midea-343. Analytics-dashboard look: hairlines, 1px corners, one accent.
const hexA = (hex, a) => {
  const n = parseInt(hex.slice(1), 16);
  return "rgba(" + ((n >> 16) & 255) + "," + ((n >> 8) & 255) + "," + (n & 255) + "," + a + ")";
};

const BIO_MAX_LENGTH = 150;
const fmt = (n) => (n ?? 0).toLocaleString("en-GB");
const mb = (b) => (b / 1048576).toFixed(1);
const CSS = `
@keyframes miPanel { from { opacity: 0; transform: translateY(-4px); } to { opacity: 1; transform: none; } }
.mi-panel { animation: miPanel 180ms cubic-bezier(0.23,1,0.32,1); }
.mi-f:focus-visible { outline: 2px solid var(--mi-accent); outline-offset: 2px; }
@media (prefers-reduced-motion: reduce) { .mi-panel { animation: none; } }
`;

export default function Screen() {
  const FG = brand.primaryColor;
  const MUT = brand.neutralColor;
  const AC = brand.accentColor;
  const line = hexA(FG, 0.12);

  const [searchParams, setSearchParams] = useSearchParams();
  const requestedUsername = searchParams.get("username");

  const [username, setUsername] = React.useState(null);
  const [profile, setProfile] = React.useState(null);
  const [profileStatus, setProfileStatus] = React.useState("loading"); // loading | ready | error
  const [profileError, setProfileError] = React.useState("");

  const [photos, setPhotos] = React.useState([]);
  const [photosStatus, setPhotosStatus] = React.useState("loading"); // loading | ready | empty | error
  const [photosError, setPhotosError] = React.useState("");

  const [lookup, setLookup] = React.useState("");

  const [editing, setEditing] = React.useState(false);
  const [bio, setBio] = React.useState("");
  const [bioError, setBioError] = React.useState("");
  const [avatarDraft, setAvatarDraft] = React.useState(null);
  const [avatarError, setAvatarError] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const [notice, setNotice] = React.useState(null);
  const [pending, setPending] = React.useState(null);
  const [deleting, setDeleting] = React.useState(false);
  const [deleteError, setDeleteError] = React.useState("");
  const cancelRef = React.useRef(null);

  const [following, setFollowing] = React.useState(false);
  const [followLoading, setFollowLoading] = React.useState(false);
  const [followError, setFollowError] = React.useState("");

  React.useEffect(() => {
    if (!pending) return;
    const h = (e) => {
      if (e.key === "Escape") setPending(null);
    };
    document.addEventListener("keydown", h);
    if (cancelRef.current) cancelRef.current.focus();
    return () => document.removeEventListener("keydown", h);
  }, [pending]);

  const loadPhotos = React.useCallback((forUsername) => {
    let cancelled = false;
    (async () => {
      setPhotosStatus("loading");
      setPhotosError("");
      const { data, error } = await api.GET("/users/{username}/photos", {
        params: { path: { username: forUsername } },
      });
      if (cancelled) return;
      if (error) {
        setPhotosStatus("error");
        setPhotosError(error.message ?? "The photo grid did not load.");
        return;
      }
      const items = data.items ?? [];
      setPhotos(items);
      setPhotosStatus(items.length ? "ready" : "empty");
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      setProfileStatus("loading");
      setProfileError("");
      let target = requestedUsername;
      if (!target) {
        const { data } = await api.GET("/auth/me");
        if (cancelled) return;
        target = data?.username ?? null;
        if (!target) {
          setProfileStatus("error");
          setProfileError("Sign in to view your profile.");
          return;
        }
      }
      if (cancelled) return;
      setUsername(target);
      const { data, error } = await api.GET("/users/{username}", {
        params: { path: { username: target } },
      });
      if (cancelled) return;
      if (error) {
        setProfileStatus("error");
        setProfileError(error.message ?? "This user does not exist.");
        return;
      }
      setProfile(data);
      setBio(data.bio ?? "");
      setFollowing(!!data.isFollowing);
      setFollowError("");
      setProfileStatus("ready");
    })();
    return () => {
      cancelled = true;
    };
  }, [requestedUsername]);

  React.useEffect(() => {
    if (!username) return undefined;
    return loadPhotos(username);
  }, [username, loadPhotos]);

  const openLookup = (e) => {
    e.preventDefault();
    const value = lookup.trim();
    if (!value) return;
    setSearchParams({ username: value });
    setLookup("");
    setEditing(false);
    setNotice(null);
  };

  const pickFile = (e) => {
    const f = e.target.files && e.target.files[0];
    if (!f) return;
    if (f.type !== "image/jpeg" && f.type !== "image/png") {
      setAvatarError("That file is " + (f.type || "an unknown type") + ". Upload a JPG or PNG.");
      e.target.value = "";
      setAvatarDraft(null);
      return;
    }
    if (f.size > 5 * 1024 * 1024) {
      setAvatarError("That file is " + mb(f.size) + " MB. The limit is 5 MB.");
      e.target.value = "";
      setAvatarDraft(null);
      return;
    }
    setAvatarError("");
    setAvatarDraft(f);
  };

  const handleUploaded = (photo) => {
    setPhotos((p) => [photo, ...p]);
    setPhotosStatus("ready");
    setNotice({
      tone: "success",
      text: "Posted to your grid. The thumbnail is rendered and location data was removed before storing.",
    });
  };

  const confirmDelete = async () => {
    const target = pending;
    setDeleting(true);
    setDeleteError("");
    const { data, error } = await api.DELETE("/photos/{id}", {
      params: { path: { id: target.id } },
    });
    setDeleting(false);
    if (error) {
      setDeleteError(error.message ?? "This photo could not be deleted.");
      return;
    }
    setPhotos((p) => {
      const next = p.filter((x) => x.id !== target.id);
      setPhotosStatus(next.length ? "ready" : "empty");
      return next;
    });
    setNotice({
      tone: "success",
      text: data?.message ?? 'Removed "' + target.title + '" from your grid.',
    });
    setPending(null);
  };

  const toggleFollow = async () => {
    setFollowError("");
    setFollowLoading(true);
    const call = following ? api.DELETE : api.POST;
    const { data, error } = await call("/users/{username}/follow", {
      params: { path: { username: profile.username } },
    });
    setFollowLoading(false);
    if (error) {
      setFollowError(error.message ?? "That could not be done.");
      return;
    }
    setFollowing(!!data.isFollowing);
    setProfile((p) => (p ? { ...p, followersCount: data.followersCount } : p));
  };

  const saveProfile = async (values) => {
    const newBio = (values.bio || "").trim();
    if (newBio.length > BIO_MAX_LENGTH) {
      setBioError(
        "Your bio is " +
          newBio.length +
          " characters. The limit is " +
          BIO_MAX_LENGTH +
          ", so remove " +
          (newBio.length - BIO_MAX_LENGTH) +
          ".",
      );
      return;
    }
    setBioError("");
    setAvatarError("");
    setSaving(true);
    const hadAvatarDraft = !!avatarDraft;

    let latestAvatarUrl = profile?.avatarUrl ?? null;
    if (avatarDraft) {
      const { data, error: avatarErr } = await api.POST("/me/avatar", {
        body: { file: avatarDraft },
        bodySerializer(body) {
          const form = new FormData();
          form.append("file", body.file);
          return form;
        },
      });
      if (avatarErr) {
        setSaving(false);
        setAvatarError(avatarErr.message ?? "That avatar could not be saved.");
        return;
      }
      latestAvatarUrl = data.avatarUrl ?? null;
      setAvatarDraft(null);
    }

    const { data, error: bioErr } = await api.PATCH("/me/profile", {
      body: { bio: newBio },
    });
    setSaving(false);
    if (bioErr) {
      setBioError(bioErr.message ?? "Your bio is too long. Shorten it and try again.");
      return;
    }
    const nextBio = data.bio ?? newBio;
    const nextAvatarUrl = data.avatarUrl !== undefined ? data.avatarUrl : latestAvatarUrl;
    setProfile((p) => (p ? { ...p, bio: nextBio, avatarUrl: nextAvatarUrl } : p));
    setBio(nextBio);
    setEditing(false);
    setNotice({
      tone: "success",
      text: hadAvatarDraft
        ? "Profile saved. Your new avatar is stored and live on your profile."
        : "Profile saved. Your bio is live on your profile.",
    });
  };

  const items = photos.map((p) => ({
    id: p.id,
    title: p.caption,
    subtitle:
      p.status === "processing"
        ? "Thumbnail still rendering"
        : fmt(p.likesCount) + " likes, " + (p.commentsCount ?? 0) + " comments",
    meta: p.createdAt,
    badge: p.status === "processing" ? "Processing" : undefined,
    image: mediaUrl(p.thumbnailUrl || p.photoUrl),
  }));

  const cardStyle = {
    backgroundColor: brand.backgroundColor,
    borderColor: line,
    borderWidth: 1,
    borderRadius: 1,
  };
  const label12 = "text-[12px]";

  const root = (children) => (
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
      {children}
    </div>
  );

  if (profileStatus === "loading") {
    return root(
      <p role="status" className="text-[14px]" style={{ color: MUT }}>
        Loading profile...
      </p>,
    );
  }

  if (profileStatus === "error") {
    return root(
      <p role="alert" className="flex items-center gap-2 text-[14px]">
        <AlertCircle size={16} aria-hidden="true" />
        {profileError}
      </p>,
    );
  }

  const isSelf = !!profile.canEditProfile;
  const canDelete = !!profile.canDeletePhotos;
  const displayLabel = isSelf ? "you" : profile.username;

  return root(
    <>
      <header
        className="flex flex-wrap items-end justify-between gap-4 border-b pb-4"
        style={{ borderColor: line }}
      >
        <div className="flex items-center gap-3">
          <span data-testid="profile-avatar">
            <Avatar
              name={profile.username}
              src={mediaUrl(profile.avatarUrl)}
              className="h-16 w-16"
            />
          </span>
          <div>
            <h1
              className="text-[20px] font-semibold leading-tight"
              style={{ fontFamily: brand.fontHeading }}
            >
              @{profile.username}
            </h1>
            <p className="text-[14px]" style={{ color: MUT }}>
              {isSelf ? "This is you" : "Public profile"}
            </p>
            {!isSelf ? (
              <div className="mt-2 flex flex-col items-start gap-1">
                <Button
                  className="mi-f min-h-[44px]"
                  variant={following ? "secondary" : "primary"}
                  onClick={toggleFollow}
                  disabled={followLoading}
                >
                  {following ? "Following" : "Follow"}
                </Button>
                {followError ? (
                  <p role="alert" className="flex items-center gap-2 text-[12px]">
                    <AlertCircle size={14} aria-hidden="true" />
                    {followError}
                  </p>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <form className="flex items-end gap-2" onSubmit={openLookup}>
            <div className="flex flex-col gap-1">
              <Label htmlFor="profile-lookup" className={label12} style={{ color: MUT }}>
                Open a profile
              </Label>
              <Input
                id="profile-lookup"
                className="mi-f w-48"
                placeholder="username"
                value={lookup}
                onChange={(e) => setLookup(e.target.value)}
              />
            </div>
            <Button type="submit" variant="secondary" className="mi-f min-h-[44px]">
              View
            </Button>
          </form>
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
          ) : null}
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
        <div className="max-w-[62ch]">
          <h2 id="about-h" className="text-[16px] font-semibold">
            About {displayLabel}
          </h2>
          <p className="mt-2 text-[14px] leading-[1.5]">{profile.bio || "No bio yet."}</p>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat
            className="tabular-nums"
            label="Photos"
            value={fmt(photos.length)}
            hint={
              photos.some((p) => p.status === "processing")
                ? "some still processing"
                : "newest first"
            }
          />
          <Stat className="tabular-nums" label="Followers" value={fmt(profile.followersCount)} />
          <Stat className="tabular-nums" label="Following" value={fmt(profile.followingCount)} />
        </div>
      </section>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <section className="border p-4 lg:col-span-2" style={cardStyle} aria-labelledby="grid-h">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="grid-h" className="text-[16px] font-semibold">
              Photo grid
            </h2>
            <p className={label12} style={{ color: MUT }}>
              Newest first.
            </p>
          </div>
          <div className="mt-3">
            {photosStatus === "error" ? (
              <div
                className="flex flex-col items-start gap-3 border p-4"
                style={{ borderColor: hexA(FG, 0.2), borderRadius: 1 }}
              >
                <p className="flex items-center gap-2 text-[14px] font-medium">
                  <AlertCircle size={16} aria-hidden="true" /> The photo grid did not load
                </p>
                <p className="text-[14px]" style={{ color: MUT }}>
                  {photosError}
                </p>
                <Button
                  className="mi-f min-h-[44px]"
                  variant="secondary"
                  onClick={() => loadPhotos(username)}
                >
                  Load the grid again
                </Button>
              </div>
            ) : (
              <DataList
                items={items}
                layout="cards"
                searchable
                state={photosStatus === "loading" ? "loading" : items.length ? "ready" : "empty"}
                emptyText={
                  isSelf
                    ? "Your grid is empty. Share a JPG or PNG to start it."
                    : "@" + profile.username + " has not posted a photo yet."
                }
                actions={canDelete ? [{ key: "delete", label: "Delete" }] : undefined}
                onAction={(key, item) => {
                  if (key === "delete") {
                    setPending(item);
                    setDeleteError("");
                  }
                }}
              />
            )}
          </div>
        </section>

        {isSelf ? (
          <div className="space-y-4">
            {editing ? (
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
                    onChange={pickFile}
                    className="mi-f mt-1 w-full border p-2 text-[14px]"
                    style={{ borderColor: line, borderRadius: 1 }}
                  />
                  {avatarDraft ? (
                    <p className="mt-1 flex items-center gap-2 text-[12px]" style={{ color: AC }}>
                      <CheckCircle size={14} aria-hidden="true" />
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
                      {
                        key: "bio",
                        label: "Bio, " + BIO_MAX_LENGTH + " characters or fewer",
                        type: "textarea",
                      },
                    ]}
                    defaultValues={{ bio }}
                    submitLabel={saving ? "Saving profile" : "Save profile"}
                    onSubmit={saveProfile}
                  />
                </div>
              </section>
            ) : null}

            <section className="border p-4" style={cardStyle} aria-labelledby="up-h">
              <h2 id="up-h" className="text-[16px] font-semibold">
                Share a photo
              </h2>
              <p className="mt-1 text-[14px]" style={{ color: MUT }}>
                JPG or PNG, up to 5 MB. Location data is stripped before the photo is stored.
              </p>
              <div className="mt-3">
                <PhotoUpload onUploaded={handleUploaded} />
              </div>
            </section>
          </div>
        ) : null}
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
              "{pending.title}" leaves your grid. This cannot be undone.
            </p>
            {deleteError ? (
              <p
                role="alert"
                className="mt-2 flex items-start gap-2 text-[12px]"
                style={{ color: FG }}
              >
                <AlertCircle size={14} aria-hidden="true" />
                {deleteError}
              </p>
            ) : null}
            <div className="mt-4 flex justify-end gap-2">
              <Button
                ref={cancelRef}
                variant="secondary"
                className="mi-f min-h-[44px]"
                disabled={deleting}
                onClick={() => {
                  setPending(null);
                  setDeleteError("");
                }}
              >
                Keep photo
              </Button>
              <Button
                className="mi-f min-h-[44px]"
                onClick={confirmDelete}
                disabled={deleting}
                style={{ backgroundColor: FG, color: "#ffffff", borderRadius: 1 }}
              >
                <Trash size={16} aria-hidden="true" /> {deleting ? "Deleting…" : "Delete photo"}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </>,
  );
}
