import fs from "fs";
import path from "path";
import { omniflixMedia } from "@/constants/omniflixMedia";

// The posters render through next/image, which only serves same-origin files
// and upload.wikimedia.org (next.config.mjs remotePatterns). Any other host
// answers HTTP 400, so the /omniflix cards showed broken images.
describe("OmniFlix posters", () => {
  it.each(omniflixMedia.map((m) => [m.title, m.poster]))(
    "%s uses a file shipped in public/",
    (_title, poster) => {
      expect(poster).toMatch(/^\/content-images\//);
      expect(fs.existsSync(path.join(__dirname, "../../../public", poster))).toBe(true);
    },
  );
});
