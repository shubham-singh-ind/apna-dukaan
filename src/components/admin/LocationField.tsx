"use client";

import { useEffect, useRef, useState } from "react";
import { cx, hint, input, label } from "./ui";
import { CheckIcon, ExternalLinkIcon } from "./icons";
import { formatLatLng, isShortMapLink, parseLocationInput, type LatLng } from "@/lib/geo-link";

type Status = { kind: "idle" } | { kind: "ok"; fromLink: boolean } | { kind: "resolving" } | { kind: "error"; message: string };

/**
 * One box for the shop's map position. Accepts "28.6139, 77.2090" or any Google Maps link: links with
 * coordinates are read here; short share links (maps.app.goo.gl) are resolved by the server.
 * Submits as hidden `lat` / `lng` inputs (empty = no location).
 */
export default function LocationField({ initial, serverError }: { initial: LatLng | null; serverError?: string }) {
  const [text, setText] = useState(initial ? formatLatLng(initial) : "");
  const [point, setPoint] = useState<LatLng | null>(initial);
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const inputRef = useRef<HTMLInputElement>(null);
  const request = useRef(0);

  // Block saving while a link is being read or the text can't be understood.
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    if (status.kind === "resolving") el.setCustomValidity("Wait a moment: reading the map link…");
    else if (status.kind === "error") el.setCustomValidity(status.message);
    else el.setCustomValidity("");
  }, [status]);

  async function resolve(link: string, id: number) {
    setStatus({ kind: "resolving" });
    const res = await fetch("/api/v1/admin/map-link", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: link }),
    }).catch(() => null);
    if (id !== request.current) return; // the text changed meanwhile
    const body = await res?.json().catch(() => null);
    if (!res?.ok || !body?.data) {
      setPoint(null);
      setStatus({ kind: "error", message: body?.error?.message ?? "Couldn't read this link. Paste the coordinates instead." });
      return;
    }
    setPoint(body.data);
    setText(formatLatLng(body.data));
    setStatus({ kind: "ok", fromLink: true });
  }

  function onChange(value: string) {
    const id = ++request.current;
    setText(value);
    const v = value.trim();
    if (!v) {
      setPoint(null);
      setStatus({ kind: "idle" });
      return;
    }
    const parsed = parseLocationInput(v);
    if (parsed) {
      setPoint(parsed);
      const fromLink = /^(https?:\/\/|www\.|maps\.)/i.test(v);
      if (fromLink) setText(formatLatLng(parsed));
      setStatus({ kind: "ok", fromLink });
      return;
    }
    setPoint(null);
    if (isShortMapLink(v) || /^https?:\/\/\S*(google\.|goo\.gl)/i.test(v)) {
      resolve(v, id);
      return;
    }
    setStatus({ kind: "error", message: "Paste a Google Maps link, or latitude and longitude like 28.6139, 77.2090." });
  }

  const bad = status.kind === "error" || Boolean(serverError);
  return (
    <div>
      <label className={label} htmlFor="location">Map location</label>
      <input
        ref={inputRef}
        id="location"
        value={text}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Paste a Google Maps link, or 28.6139, 77.2090"
        autoComplete="off"
        inputMode="url"
        className={cx(input, bad && "border-red-400 focus:border-red-500 focus:ring-red-500/20")}
      />
      <input type="hidden" name="lat" value={point?.lat ?? ""} />
      <input type="hidden" name="lng" value={point?.lng ?? ""} />

      {status.kind === "resolving" && <p className="mt-1 text-xs text-slate-500">Reading the map link…</p>}
      {status.kind === "error" && <p className="mt-1 text-xs text-red-600">{status.message}</p>}
      {serverError && status.kind !== "error" && <p className="mt-1 text-xs text-red-600">{serverError}</p>}
      {point && status.kind !== "resolving" && (
        <p className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-emerald-700">
          <span className="inline-flex items-center gap-1">
            <CheckIcon className="h-3.5 w-3.5" />
            Latitude {point.lat}, longitude {point.lng}
            {status.kind === "ok" && status.fromLink && " (read from the link)"}
          </span>
          <a
            href={`https://www.google.com/maps?q=${point.lat},${point.lng}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 font-medium text-indigo-600 hover:underline"
          >
            Check on map <ExternalLinkIcon className="h-3 w-3" />
          </a>
        </p>
      )}
      <p className={hint}>
        Share link (maps.app.goo.gl/…), browser address bar link, or coordinates. In Google Maps you can right-click the
        shop and click the numbers to copy them.
      </p>
    </div>
  );
}
