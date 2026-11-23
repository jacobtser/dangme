"use client";

import { useState } from "react";
import { cn } from "@/components/ui";

const SIZES = {
  xs: "h-6 w-6 text-[10px]",
  sm: "h-8 w-8 text-xs",
  md: "h-10 w-10 text-sm",
  lg: "h-14 w-14 text-lg",
  xl: "h-28 w-28 text-3xl",
};

/**
 * One avatar everywhere: the uploaded picture when there is one, otherwise a
 * stable initial tile. A broken/old upload URL also falls back to the initial
 * instead of showing a broken-image icon.
 */
export default function Avatar({
  src,
  name,
  size = "md",
  className,
  ring = false,
  alt,
}: {
  src?: string | null;
  name?: string | null;
  size?: keyof typeof SIZES;
  className?: string;
  ring?: boolean;
  alt?: string;
}) {
  const [failed, setFailed] = useState(false);
  const initial = (name || "").trim().slice(0, 1).toUpperCase() || "D";
  const showImage = Boolean(src) && !failed;

  return (
    <span
      className={cn(
        "relative inline-grid shrink-0 place-items-center overflow-hidden rounded-full bg-gradient-to-br from-clay-500 to-clay-700 font-bold uppercase text-white",
        SIZES[size],
        ring && "ring-2 ring-surface ring-offset-2 ring-offset-line",
        className,
      )}
      aria-hidden={!alt}
    >
      {showImage ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src || ""}
          alt={alt || ""}
          className="h-full w-full object-cover"
          onError={() => setFailed(true)}
        />
      ) : (
        <span aria-hidden>{initial}</span>
      )}
    </span>
  );
}
