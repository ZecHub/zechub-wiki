import {
  YOUTUBE_FILE_PREFIXES,
  loadYouTubeDashboardData,
  resetYouTubeDashboardData,
} from "@/lib/youtubeDashboardData";

const video = (id: string, views: number) => ({
  title: `Video ${id}`,
  video_id: id,
  views,
});

const ok = (body: unknown) => ({
  ok: true,
  status: 200,
  json: async () => body,
});

const notFound = () => ({
  ok: false,
  status: 404,
  json: async () => {
    throw new SyntaxError("Unexpected token '<'");
  },
});

const fileName = (input: unknown) =>
  String(input).replace("/data/youtube/", "");

describe("loadYouTubeDashboardData", () => {
  const originalFetch = global.fetch;
  const originalConsoleError = console.error;
  let fetchMock: jest.Mock;

  beforeEach(() => {
    resetYouTubeDashboardData();
    console.error = jest.fn();
    fetchMock = jest.fn(async (input: unknown) => {
      const file = fileName(input);
      return ok({
        channelIcon: "",
        videos: file.includes("ByDate")
          ? [video("new", 5), video("old", 50)]
          : [video("old", 50), video("new", 5)],
      });
    });
    global.fetch = fetchMock as unknown as typeof fetch;
  });

  afterEach(() => {
    global.fetch = originalFetch;
    console.error = originalConsoleError;
    resetYouTubeDashboardData();
  });

  it("loads both lists for every channel", async () => {
    const data = await loadYouTubeDashboardData();

    expect(data.failed).toEqual([]);
    expect(Object.keys(data.channels).sort()).toEqual(
      Object.keys(YOUTUBE_FILE_PREFIXES).sort(),
    );
    expect(data.channels.ZecHub.sorted[0].video_id).toBe("old");
    expect(data.channels.ZecHub.byDate[0].video_id).toBe("new");
    expect(fetchMock).toHaveBeenCalledTimes(10);
    expect(fetchMock).toHaveBeenCalledWith("/data/youtube/SLByDate.json");
  });

  it("reuses the first load instead of fetching the files again", async () => {
    const first = await loadYouTubeDashboardData();
    const second = await loadYouTubeDashboardData();

    expect(second).toBe(first);
    expect(fetchMock).toHaveBeenCalledTimes(10);
  });

  it("marks a channel as failed when one of its files returns an error page", async () => {
    fetchMock.mockImplementation(async (input: unknown) =>
      fileName(input) === "ZFByDate.json"
        ? notFound()
        : ok({ videos: [video("a", 1)] }),
    );

    const data = await loadYouTubeDashboardData();

    expect(data.failed).toEqual(["Zcash Foundation"]);
    expect(data.channels["Zcash Foundation"]).toBeUndefined();
    expect(data.channels.ZecHub.sorted).toHaveLength(1);
  });

  it("marks a channel as failed when a file has no videos list", async () => {
    fetchMock.mockImplementation(async (input: unknown) =>
      fileName(input) === "ZBSorted.json"
        ? ok({ error: "quota" })
        : ok({ videos: [] }),
    );

    const data = await loadYouTubeDashboardData();

    expect(data.failed).toEqual(["Zcash Brasil"]);
  });

  it("does not reject when the network fails", async () => {
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));

    const data = await loadYouTubeDashboardData();

    expect(data.channels).toEqual({});
    expect(data.failed).toHaveLength(5);
  });

  it("fetches again after a failed load, so Try again works", async () => {
    fetchMock.mockRejectedValueOnce(new TypeError("Failed to fetch"));

    const failed = await loadYouTubeDashboardData();
    expect(failed.failed).toEqual(["ZecHub"]);

    const retried = await loadYouTubeDashboardData();
    expect(retried.failed).toEqual([]);
    expect(fetchMock).toHaveBeenCalledTimes(20);
  });
});
