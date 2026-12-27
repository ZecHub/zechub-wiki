import fs from "fs";
import path from "path";
import { fireEvent, render } from "@testing-library/react";
import ChannelAvatar, { CHANNEL_AVATARS } from "../Charts/ChannelAvatar";

const ROOT = path.resolve(__dirname, "../../..");
const CHANNELS = [
  "ZecHub",
  "Zcash Foundation",
  "Shielded Labs",
  "Zcash Media",
  "Zcash Brasil",
];

const renderAvatar = (channel: string, name = channel) =>
  render(
    <ChannelAvatar
      channel={channel}
      name={name}
      className="avatar"
      fallbackClassName="fallback"
    />,
  );

describe("ChannelAvatar", () => {
  it("has a self-hosted avatar for every dashboard channel", () => {
    for (const channel of CHANNELS) {
      const src = CHANNEL_AVATARS[channel];
      expect(src).toMatch(/^\/youtube-channels\/[a-z-]+\.webp$/);
      expect(fs.existsSync(path.join(ROOT, "public", src))).toBe(true);
    }
  });

  it("renders the same-origin avatar, never a YouTube CDN URL", () => {
    // The channelIcon URLs in public/data/youtube/*.json are on yt3.ggpht.com,
    // which the CSP img-src blocks, so they used to show as broken images.
    const csp = fs.readFileSync(path.join(ROOT, "src/proxy.ts"), "utf8");
    expect(csp).not.toContain("ggpht.com");

    for (const channel of CHANNELS) {
      const { container, unmount } = renderAvatar(channel);
      const img = container.querySelector("img");
      expect(img?.getAttribute("src")).toBe(CHANNEL_AVATARS[channel]);
      expect(img?.getAttribute("alt")).toBe(channel);
      unmount();
    }
  });

  it("falls back to the channel initial when the image fails", () => {
    const { container } = renderAvatar("Zcash Brasil");
    fireEvent.error(container.querySelector("img")!);
    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector(".fallback")?.textContent).toBe("Z");
  });

  it("tries the new channel's avatar after a failed one", () => {
    const { container, rerender } = renderAvatar("ZecHub");
    fireEvent.error(container.querySelector("img")!);
    expect(container.querySelector("img")).toBeNull();

    rerender(
      <ChannelAvatar
        channel="Shielded Labs"
        name="Shielded Labs"
        className="avatar"
        fallbackClassName="fallback"
      />,
    );
    expect(container.querySelector("img")?.getAttribute("src")).toBe(
      CHANNEL_AVATARS["Shielded Labs"],
    );
  });

  it("uses the initial for a channel without an avatar", () => {
    const { container } = renderAvatar("Unknown", "Other");
    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector(".fallback")?.textContent).toBe("O");
  });
});
