// Upload control for US-006: a JPG/PNG photo with a caption (AC-019, AC-020, AC-022).
//
// Validates format and size on the client before ever calling the server, then calls
// POST /photos through the generated client, shows a processing indicator while the
// thumbnail/EXIF job runs in the background, and polls GET /photos/{id} until the
// photo is ready so the caller can add the server's own record to the grid.
import * as React from "react";

import * as UI from "@/lib/ui";
import { Icons } from "@/lib/icons";
import { api } from "@/api/client";
import type { components } from "@/api/schema";

const { Button, Textarea, Label } = UI;
const { AlertCircle, Upload } = Icons;

export type UploadedPhoto = components["schemas"]["PhotoResponse"];

const MAX_SIZE_BYTES = 5 * 1024 * 1024;
const FORMAT_SIZE_MESSAGE = "Only JPG and PNG files up to 5MB are allowed.";
const CAPTION_MAX_LENGTH = 2200;
const POLL_DELAY_MS = 500;

const mb = (bytes: number) => (bytes / 1048576).toFixed(1);

type Props = {
  onUploaded: (photo: UploadedPhoto) => void;
};

export function PhotoUpload({ onUploaded }: Props) {
  const [file, setFile] = React.useState<File | null>(null);
  const [caption, setCaption] = React.useState("");
  const [error, setError] = React.useState("");
  const [phase, setPhase] = React.useState<"idle" | "uploading" | "processing">("idle");
  const pollTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  React.useEffect(
    () => () => {
      if (pollTimer.current) clearTimeout(pollTimer.current);
    },
    [],
  );

  const pickFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files && e.target.files[0];
    if (!picked) return;
    if (picked.type !== "image/jpeg" && picked.type !== "image/png") {
      setError(FORMAT_SIZE_MESSAGE);
      e.target.value = "";
      setFile(null);
      return;
    }
    if (picked.size > MAX_SIZE_BYTES) {
      setError(FORMAT_SIZE_MESSAGE);
      e.target.value = "";
      setFile(null);
      return;
    }
    setError("");
    setFile(picked);
  };

  const pollUntilReady = React.useCallback(
    (id: string) => {
      pollTimer.current = setTimeout(async () => {
        const { data, error: err } = await api.GET("/photos/{id}", {
          params: { path: { id } },
        });
        if (err) {
          setPhase("idle");
          setError((err as { message?: string }).message ?? "The photo could not be found.");
          return;
        }
        if (data.status !== "processing") {
          setPhase("idle");
          onUploaded(data);
        } else {
          pollUntilReady(id);
        }
      }, POLL_DELAY_MS);
    },
    [onUploaded],
  );

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      // `error` already holds the specific reason when a file was picked and then
      // rejected by pickFile's own validation (wrong format/size, see FORMAT_SIZE_MESSAGE
      // above): that message must survive a submit attempt, not be replaced by this
      // generic one, which is only for a submit with no file chosen at all.
      if (!error) {
        setError("Choose a JPG or PNG to upload. Nothing is posted until you pick a file.");
      }
      // The whole attempt is rejected (there is no valid file to attach it to), so
      // nothing of it -- including a caption the person typed after picking a bad
      // file -- lingers on screen to be mistaken for a posted photo.
      setCaption("");
      return;
    }
    if (file.size > MAX_SIZE_BYTES || (file.type !== "image/jpeg" && file.type !== "image/png")) {
      setError(FORMAT_SIZE_MESSAGE);
      return;
    }
    const text = caption.trim();
    if (text.length > CAPTION_MAX_LENGTH) {
      setError(
        "Your caption is " +
          text.length +
          " characters. Trim " +
          (text.length - CAPTION_MAX_LENGTH) +
          " to fit the " +
          CAPTION_MAX_LENGTH +
          " limit.",
      );
      return;
    }
    setError("");
    setPhase("uploading");
    const { data, error: err } = await api.POST("/photos", {
      body: { file: file as unknown as string, caption: text },
      bodySerializer(body) {
        const form = new FormData();
        form.append("file", body.file as unknown as Blob);
        form.append("caption", body.caption);
        return form;
      },
    });
    if (err) {
      setPhase("idle");
      setError((err as { message?: string }).message ?? FORMAT_SIZE_MESSAGE);
      return;
    }
    setPhase("processing");
    setFile(null);
    setCaption("");
    pollUntilReady(data.id);
  };

  const busy = phase !== "idle";

  return (
    <form className="space-y-3" onSubmit={submit} noValidate>
      <div className="flex flex-col gap-1">
        <Label htmlFor="photo-file">Photo file</Label>
        <input
          id="photo-file"
          type="file"
          accept="image/jpeg,image/png"
          onChange={pickFile}
          disabled={busy}
          aria-describedby="photo-upload-help"
          className="w-full border p-2 text-[14px]"
        />
        <p id="photo-upload-help" className="text-[12px]">
          JPG or PNG, up to 5 MB.
        </p>
        {file ? (
          <p className="text-[12px] tabular-nums">
            {file.name}, {mb(file.size)} MB
          </p>
        ) : null}
      </div>
      <div className="flex flex-col gap-1">
        <Label htmlFor="photo-caption">Caption</Label>
        <Textarea
          id="photo-caption"
          rows={3}
          value={caption}
          onChange={(e) => setCaption(e.target.value)}
          disabled={busy}
        />
      </div>
      {error ? (
        <p role="alert" className="flex items-start gap-2 text-[14px]">
          <AlertCircle size={16} aria-hidden="true" />
          {error}
        </p>
      ) : null}
      {phase !== "idle" ? (
        <p role="status" className="flex items-center gap-2 text-[14px]">
          {phase === "uploading"
            ? "Uploading your photo..."
            : "Processing: stripping location data and making the thumbnail. The photo will appear once this succeeds."}
        </p>
      ) : null}
      <Button type="submit" disabled={busy} className="min-h-[44px] w-full">
        <Upload size={16} aria-hidden="true" /> {busy ? "Uploading photo" : "Share photo"}
      </Button>
    </form>
  );
}
