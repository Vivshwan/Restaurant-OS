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

export function DishImage({ src, eager = false, thumbnail = false }: { src: string | null; eager?: boolean; thumbnail?: boolean }) {
  const [failedSrc, setFailedSrc] = useState<string>();
  const url = src?.trim() ?? "";
  const local = /^\/(?![\\/])/.test(url) && !url.startsWith("/images/menu/");
  const remote = !local && remoteImage(url);
  const optimized = local || Boolean(remote && remote.protocol === "https:" && !remote.port && menuImageHosts.includes(remote.hostname));

  return (
    <div className={cn("relative grid shrink-0 place-items-center overflow-hidden bg-muted",
      thumbnail ? "size-14 rounded-control" : "row-span-2 size-21 self-center rounded-surface min-[390px]:size-24 sm:size-28")}>
      {url && (local || remote) && failedSrc !== url ? (
        <Image key={url} src={url} alt="" fill sizes={thumbnail ? "56px" : "(min-width: 640px) 112px, (min-width: 390px) 96px, 84px"}
          loading={eager ? "eager" : "lazy"} unoptimized={!optimized} referrerPolicy="no-referrer"
          className="object-cover" onError={() => setFailedSrc(url)} />
      ) : (
        <span aria-hidden="true" className="grid size-[68%] place-items-center rounded-full border-3 border-double border-primary/60 bg-warning-subtle text-primary">
          <Utensils className={thumbnail ? "size-4" : "size-6"} strokeWidth={1.5} />
        </span>
      )}
    </div>
  );
}
