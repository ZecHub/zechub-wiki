"use client";

import { useState } from "react";

// Self-hosted YouTube channel avatars (64x64 WebP in public/youtube-channels/),
// same idea as public/video-thumbs/. The `channelIcon` URLs in
// public/data/youtube/*.json point at yt3.ggpht.com, which the CSP img-src
// (src/proxy.ts) leaves out on purpose so the dashboard makes no Google
// requests on load, so those icons could only ever render as broken images.
export const CHANNEL_AVATARS: Record<string, string> = {
  ZecHub: "/youtube-channels/zechub.webp",
  "Zcash Foundation": "/youtube-channels/zcash-foundation.webp",
  "Shielded Labs": "/youtube-channels/shielded-labs.webp",
  "Zcash Media": "/youtube-channels/zcash-media.webp",
  "Zcash Brasil": "/youtube-channels/zcash-brasil.webp",
};

interface ChannelAvatarProps {
  channel: string;
  name: string;
  className: string;
  fallbackClassName: string;
}

export default function ChannelAvatar({
  channel,
  name,
  className,
  fallbackClassName,
}: ChannelAvatarProps) {
  const src = CHANNEL_AVATARS[channel];
  // Remember which src failed so switching channels tries the new avatar.
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  if (src && failedSrc !== src) {
    return (
      <img
        src={src}
        alt={name}
        width={32}
        height={32}
        className={className}
        onError={() => setFailedSrc(src)}
      />
    );
  }

  return (
    <div className={fallbackClassName} aria-hidden="true">
      {name.charAt(0) || "Y"}
    </div>
  );
}
