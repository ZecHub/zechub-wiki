/**
 * @jest-environment node
 */
import { GET } from "../route";

const fetchMock = jest.fn();
beforeEach(() => {
  fetchMock.mockReset();
  global.fetch = fetchMock as unknown as typeof fetch;
});

const req = (list: string) =>
  ({ nextUrl: new URL(`https://zechub.wiki/api/youtube-playlist?list=${list}`) }) as never;

describe("GET /api/youtube-playlist", () => {
  it("caps the playlist at 100 videos and drops malformed video ids", async () => {
    const entries = [
      { playlistVideoRenderer: { videoId: "not-a-real-id!", title: { simpleText: "Bad" } } },
      ...Array.from({ length: 150 }, (_, i) => ({
        playlistVideoRenderer: {
          videoId: `v${String(i).padStart(10, "0")}`,
          title: { simpleText: `Video ${i}` },
        },
      })),
    ];
    const html = `<script>var ytInitialData = ${JSON.stringify({ entries })};</script>`;
    fetchMock.mockResolvedValue(new Response(html, { status: 200 }));
    const res = await GET(req("PL1234567890abcd"));
    const body = await res.json();
    expect(body.videos).toHaveLength(100);
    expect(body.videos[0].id).toBe("v0000000000");
    expect(body.videos.some((v: { title: string }) => v.title === "Bad")).toBe(false);
  });

  it("rejects a malformed list id without calling upstream", async () => {
    const res = await GET(req("../../etc"));
    expect(res.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
