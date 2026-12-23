// Hosts a content page can frame under the CSP frame-src in src/proxy.ts.
const FRAME_HOSTS = ["zechub.wiki", "www.youtube.com", "www.youtube-nocookie.com"];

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
