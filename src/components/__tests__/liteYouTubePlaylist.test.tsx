import { fireEvent, render } from "@testing-library/react";
import LiteYouTube from "../LiteYouTube";
import { youTubeId, youTubePlaylistId } from "@/lib/youtube";

const PLAYLIST_SRC = "https://www.youtube.com/embed/videoseries?list=PL40dyJ0UYTLJqD_3PE9qiJTxse-iHnn1G";

describe("youTubePlaylistId", () => {
  it("reads the list of a playlist player", () => {
    expect(youTubeId(PLAYLIST_SRC)).toBe("videoseries");
    expect(youTubePlaylistId(PLAYLIST_SRC)).toBe("PL40dyJ0UYTLJqD_3PE9qiJTxse-iHnn1G");
    expect(youTubePlaylistId("https://www.youtube-nocookie.com/embed/videoseries?si=x&list=PLabc_-123")).toBe("PLabc_-123");
  });

  it("is null for single videos, even with a list param", () => {
    expect(youTubePlaylistId("https://www.youtube.com/embed/dQw4w9WgXcQ")).toBeNull();
    expect(youTubePlaylistId("https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=PLabc")).toBeNull();
    expect(youTubePlaylistId("https://example.com/embed/videoseries?list=PLabc")).toBeNull();
  });
});

describe("LiteYouTube playlists", () => {
  it("plays the playlist on click and requests no cover image", () => {
    const { container, getByRole } = render(
      <LiteYouTube videoId="videoseries" playlistId="PL40dyJ0UYTLJqD_3PE9qiJTxse-iHnn1G" title="Arborist Call playlist" />,
    );
    expect(container.querySelector("img")).toBeNull();
    fireEvent.click(getByRole("button"));
    expect(container.querySelector("iframe")?.getAttribute("src")).toBe(
      "https://www.youtube-nocookie.com/embed/videoseries?list=PL40dyJ0UYTLJqD_3PE9qiJTxse-iHnn1G&autoplay=1",
    );
  });

  it("keeps single videos as before", () => {
    const { container, getByRole } = render(<LiteYouTube videoId="dQw4w9WgXcQ" />);
    expect(container.querySelector("img")?.getAttribute("src")).toBe("/video-thumbs/dQw4w9WgXcQ.webp");
    fireEvent.click(getByRole("button"));
    expect(container.querySelector("iframe")?.getAttribute("src")).toBe(
      "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?autoplay=1",
    );
  });
});
