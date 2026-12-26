// Loads the YouTube dashboard's video lists from public/data/youtube.
//
// Each channel has two files: <prefix>Sorted.json (most viewed first) and
// <prefix>ByDate.json (newest first). The lists are fetched once per page
// visit and shared, so leaving the YouTube tab and coming back does not
// download all ten files again. A load where any file failed is not kept,
// so the next attempt (for example the "Try again" button) fetches again.

export type YouTubeVideo = {
  title?: string;
  video_id?: string;
  views?: number;
};

export type ChannelVideos = {
  sorted: YouTubeVideo[];
  byDate: YouTubeVideo[];
};

export type YouTubeDashboardData = {
  /** Lists for every channel whose two files loaded. */
  channels: Record<string, ChannelVideos>;
  /** Channels whose files could not be fetched or read. */
  failed: string[];
};

/** Channel name, as shown in the dashboard, to its file name prefix. */
export const YOUTUBE_FILE_PREFIXES: Record<string, string> = {
  ZecHub: "ZecHub",
  "Shielded Labs": "SL",
  "Zcash Foundation": "ZF",
  "Zcash Media": "ZM",
  "Zcash Brasil": "ZB",
};

async function fetchVideos(file: string): Promise<YouTubeVideo[]> {
  const response = await fetch(`/data/youtube/${file}.json`);
  if (!response.ok) {
    throw new Error(`${file}.json returned HTTP ${response.status}`);
  }
  const data = await response.json();
  if (!Array.isArray(data?.videos)) {
    throw new Error(`${file}.json has no videos list`);
  }
  return data.videos;
}

async function fetchAllChannels(): Promise<YouTubeDashboardData> {
  const results = await Promise.all(
    Object.entries(YOUTUBE_FILE_PREFIXES).map(async ([channel, prefix]) => {
      try {
        const [sorted, byDate] = await Promise.all([
          fetchVideos(`${prefix}Sorted`),
          fetchVideos(`${prefix}ByDate`),
        ]);
        return { channel, videos: { sorted, byDate } };
      } catch (error) {
        console.error(`[youtube dashboard] could not load ${channel}:`, error);
        return { channel, videos: null };
      }
    }),
  );

  const data: YouTubeDashboardData = { channels: {}, failed: [] };
  for (const { channel, videos } of results) {
    if (videos) data.channels[channel] = videos;
    else data.failed.push(channel);
  }
  return data;
}

let cached: Promise<YouTubeDashboardData> | null = null;

/**
 * The YouTube dashboard's lists, fetched on the first call and reused after
 * that. Never rejects: a channel whose files fail is listed in `failed`.
 */
export function loadYouTubeDashboardData(): Promise<YouTubeDashboardData> {
  if (!cached) {
    const attempt = fetchAllChannels().then((data) => {
      if (data.failed.length > 0 && cached === attempt) cached = null;
      return data;
    });
    cached = attempt;
  }
  return cached;
}

/** Forget any loaded lists, so the next call fetches again. For tests. */
export function resetYouTubeDashboardData(): void {
  cached = null;
}
