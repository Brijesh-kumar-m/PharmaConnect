"use client";

import { useState } from "react";

// Decode locally, preserve orientation, and strip file metadata before the public snapshot.
async function prepare(file: File, logo: boolean): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const photo = new Image();
    photo.src = url;
    await photo.decode();
    const { naturalWidth: w, naturalHeight: h } = photo;
    if (!w || !h || w * h > 64000000) throw Error();
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    if (!context) throw Error();
    const max = Math.max(w, h);
    for (const side of [960, 720, 540, 400, 300, 220, 160]) {
      const scale = Math.min(1, side / max);
      canvas.width = Math.max(1, Math.round(w * scale));
      canvas.height = Math.max(1, Math.round(h * scale));
      const png = logo && file.type === "image/png";
      if (!png) {
        context.fillStyle = "#fff";
        context.fillRect(0, 0, canvas.width, canvas.height);
      }
      context.drawImage(photo, 0, 0, canvas.width, canvas.height);
      const result = canvas.toDataURL(png ? "image/png" : "image/jpeg", 0.86);
      if (
        result.startsWith("data:image/") &&
        result.split(",")[1].length <= 160000
      )
        return result;
    }
    throw Error();
  } finally {
    URL.revokeObjectURL(url);
  }
}
export function ProfilePicture({
  logo = false,
  hi,
  disabled,
  change,
  processing,
}: {
  logo?: boolean;
  hi: boolean;
  disabled: boolean;
  change: (value: string) => void;
  processing: (pending: boolean) => void;
}) {
  const [pending, wait] = useState(false);
  const [error, fail] = useState("");
  const t = (en: string, h: string) => (hi ? h : en);
  return (
    <div className="pc-picture">
      <label className="field">
        <span>
          {logo
            ? t("Store logo", "स्टोर का लोगो")
            : t("Pharmacist photo", "फार्मासिस्ट की फ़ोटो")}
        </span>
        <input
          type="file"
          accept="image/jpeg,image/png"
          disabled={disabled || pending}
          onChange={async (e) => {
            const file = e.currentTarget.files?.[0];
            if (!file) return;
            e.currentTarget.value = "";
            fail("");
            if (
              !["image/jpeg", "image/png"].includes(file.type) ||
              file.size > 10000000
            ) {
              fail(
                t(
                  "Choose a JPEG or PNG up to 10 MB.",
                  "10 MB तक का JPEG या PNG चुनें।",
                ),
              );
              return;
            }
            wait(true);
            processing(true);
            try {
              change(await prepare(file, logo));
            } catch {
              fail(
                t(
                  "Unable to read this image. Try another JPEG or PNG.",
                  "यह फ़ोटो नहीं खुली। दूसरी JPEG या PNG चुनें।",
                ),
              );
            } finally {
              wait(false);
              processing(false);
            }
          }}
        />
      </label>
      <small aria-live="polite">
        {pending
          ? t("Preparing image…", "फ़ोटो तैयार हो रही है…")
          : t(
              "JPEG or PNG up to 10 MB. Resized on this device. Save changes to keep it.",
              "10 MB तक का JPEG या PNG। फ़ोटो इसी डिवाइस पर छोटी होगी। बदलाव सेव करें।",
            )}
      </small>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
    </div>
  );
}
