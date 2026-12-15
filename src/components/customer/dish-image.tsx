"use client";

import { Utensils } from "lucide-react";
import Image from "next/image";
import { useState } from "react";
import { menuImageHosts } from "@/lib/menu-image-hosts";
import { cn } from "@/lib/utils";

function remoteImage(src: string) {
  try {
    const url = new URL(src);
    if (url.protocol === "http:" || url.protocol === "https:") return url;
  } catch {
    return null;
  }
  return null;
}

export function DishImage({ src, eager = false, thumbnail = false, landscape = false }: {
  src: string | null; eager?: boolean; thumbnail?: boolean; landscape?: boolean;
}) {
  const [failedSrc, setFailedSrc] = useState<string>();
  const [loadedSrc, setLoadedSrc] = useState<string>();
  const url = src?.trim() ?? "";
  const local = /^\/(?![\\/])/.test(url) && !url.startsWith("/images/menu/");
  const remote = !local && remoteImage(url);
  const optimized = local || Boolean(remote && remote.protocol === "https:" && !remote.port && menuImageHosts.includes(remote.hostname));
  const showImage = url && (local || remote) && failedSrc !== url;
  const pendingLandscape = landscape && loadedSrc !== url;

  return (
    <div className={cn("relative grid shrink-0 place-items-center overflow-hidden bg-muted",
      landscape ? "aspect-[4/3] w-full" : thumbnail ? "size-14 rounded-control" : "row-span-2 size-21 self-center rounded-surface min-[390px]:size-24 sm:size-28")}>
      {(!showImage || pendingLandscape) && (
        <span aria-hidden="true" className={cn("grid place-items-center rounded-full border-3 border-double border-primary/60 bg-warning-subtle text-accent-text",
          landscape ? "aspect-square w-[50%]" : "size-[68%]")}>
          <Utensils className={thumbnail ? "size-4" : "size-6"} strokeWidth={1.5} />
        </span>
      )}
      {showImage && (
        <Image key={url} src={url} alt="" fill sizes={landscape
          ? "(min-width: 1920px) 240px, (min-width: 1024px) 13vw, (min-width: 640px) 30vw, calc(50vw - 1.75rem)"
          : thumbnail ? "56px" : "(min-width: 640px) 112px, (min-width: 390px) 96px, 84px"}
          loading={eager ? "eager" : "lazy"} unoptimized={!optimized} referrerPolicy="no-referrer"
          className={cn("object-cover", pendingLandscape && "opacity-0")}
          onLoad={landscape ? () => setLoadedSrc(url) : undefined}
          onError={() => setFailedSrc(url)} />
      )}
    </div>
  );
}
