/** @jest-environment node */
import { NextRequest } from "next/server";
import { POST } from "../route";

const REPORT = {
  "csp-report": {
    "effective-directive": "img-src",
    "blocked-uri": "https://example.com/x.png",
    "document-uri": "https://zechub.wiki/",
  },
};

describe("POST /api/csp-report", () => {
  let warn: jest.SpyInstance;

  beforeEach(() => {
    warn = jest.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("logs a normal report and answers 204", async () => {
    const res = await POST(
      new NextRequest("https://zechub.wiki/api/csp-report", {
        method: "POST",
        body: JSON.stringify(REPORT),
      }),
    );
    expect(res.status).toBe(204);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0][0])).toContain("directive=img-src");
  });

  it("stops reading an oversized chunked body instead of buffering it all", async () => {
    // No Content-Length: the old req.text() path buffered every chunk
    // before the 16KB check ran. The bounded reader must cancel early.
    const chunk = new Uint8Array(8 * 1024).fill(0x61);
    let pulls = 0;
    let cancelled = false;
    const stream = new ReadableStream<Uint8Array>({
      pull(controller) {
        pulls += 1;
        controller.enqueue(chunk);
      },
      cancel() {
        cancelled = true;
      },
    });
    const req = {
      headers: new Headers(),
      body: stream,
    } as unknown as NextRequest;

    const res = await POST(req);

    expect(res.status).toBe(204);
    expect(warn).not.toHaveBeenCalled();
    expect(cancelled).toBe(true);
    // 16KB cap / 8KB chunks: a handful of pulls, not an unbounded drain.
    expect(pulls).toBeLessThanOrEqual(4);
  });

  it("answers a silent 204 for a malformed report", async () => {
    const res = await POST(
      new NextRequest("https://zechub.wiki/api/csp-report", {
        method: "POST",
        body: "{not json",
      }),
    );
    expect(res.status).toBe(204);
    expect(warn).not.toHaveBeenCalled();
  });
});
