"use client";

import { Utensils } from "lucide-react";
import Image from "next/image";
import { useState } from "react";
import { menuImageHosts } from "@/lib/menu-image-hosts";

function remoteImage(src: string) {
  try {
    const url = new URL(src);
    if (url.protocol === "http:" || url.protocol === "https:") return url;
  } catch {
    return null;
  }
  return null;
}

export function DishImage({ src, eager }: { src: string | null; eager: boolean }) {
  const [failed, setFailed] = useState(false);
  const url = src?.trim() ?? "";
  const local = /^\/(?![\\/])/.test(url) && !url.startsWith("/images/menu/");
  const remote = !local && remoteImage(url);
  const optimized = local || Boolean(remote && remote.protocol === "https:" && !remote.port && menuImageHosts.includes(remote.hostname));

  return (
    <div className="relative row-span-2 grid size-21 shrink-0 place-items-center self-center overflow-hidden rounded-surface bg-muted min-[390px]:size-24 sm:size-28">
      {url && (local || remote) && !failed ? (
        <Image src={url} alt="" fill sizes="(min-width: 640px) 112px, (min-width: 390px) 96px, 84px"
          loading={eager ? "eager" : "lazy"} unoptimized={!optimized} referrerPolicy="no-referrer"
          className="object-cover" onError={() => setFailed(true)} />
      ) : (
        <span aria-hidden="true" className="grid size-[68%] place-items-center rounded-full border-3 border-double border-primary/60 bg-warning-subtle text-primary">
          <Utensils className="size-6" strokeWidth={1.5} />
        </span>
      )}
    </div>
  );
}
