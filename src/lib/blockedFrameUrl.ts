// The hosts frame-src allows in src/proxy.ts. embeddedFrames.test.tsx fails when the policy allows one that is not here.
const FRAME_HOSTS = [
  "zechub.wiki",
  "zechub-wiki-workspace.vercel.app",
  "www.youtube.com",
  "www.youtube-nocookie.com",
];

// The address of a content <iframe> on any other http(s) host. The CSP blocks
// that frame, so callers show a link instead of an empty box.
export function blockedFrameUrl(src: string): URL | null {
  try {
    const url = new URL(src, "https://zechub.wiki");
    return /^https?:$/.test(url.protocol) && !FRAME_HOSTS.includes(url.host) ? url : null;
  } catch {
    return null;
  }
}
