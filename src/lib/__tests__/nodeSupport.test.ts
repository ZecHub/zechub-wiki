import {
  NU7,
  SOON_DAYS,
  compareVersions,
  countdown,
  heightAfterDays,
  isNodeSoftware,
  knowsNu7,
  lastSupportedHeight,
  parseVersion,
} from "../nodeSupport";

// The constants as they stand in end_of_support.rs of each release tag.
const ZEBRA_7_0_0 = `
pub const ESTIMATED_RELEASE_HEIGHT: u32 = 3_526_000;
pub const EOS_PANIC_AFTER: u32 = 56;
pub const EOS_WARN_AFTER: u32 = EOS_PANIC_AFTER - 14;
`;
const ZEBRA_7_2_0 = `
/// \`EOS_PANIC_AFTER\`.
pub const ESTIMATED_RELEASE_HEIGHT: u32 = 3_629_432;
pub const EOS_PANIC_AFTER: u32 = 16;
pub const EOS_WARN_AFTER: u32 = EOS_PANIC_AFTER - 4;
`;
const ZEBRA_8_0_0 = `
pub const ESTIMATED_RELEASE_HEIGHT: u32 = 3_666_531;
pub const EOS_PANIC_AFTER: u32 = 32;
`;
const ZEBRA_8_0_1 = `
/// tip goes past it. This release halts around 12 January 2027, 19:00 UTC.
pub const EOS_HEIGHT: Height = Height(3_777_123);
pub const EOS_WARN_DAYS: u32 = 7;
`;
const ZAKURA_1_7_0 = `
pub const ESTIMATED_RELEASE_HEIGHT: u32 = 3_527_516;
pub const EOS_PANIC_AFTER: u32 = 45;
const MAINNET_EOS_HEIGHT: Height = Height(3_640_098);
`;
const ZAKURA_1_11_0 = `
/// The Mainnet halt height remains capped by [\`MAINNET_EOS_HEIGHT\`].
pub const ESTIMATED_RELEASE_HEIGHT: u32 = 3_711_755;
pub const ESTIMATED_BLOCKS_PER_DAY: u32 = 24 * 60 * 60 / POST_BLOSSOM_POW_TARGET_SPACING;
pub const EOS_PANIC_AFTER: u32 = 45;
const MAINNET_EOS_HEIGHT: Height = Height(3_752_904);
`;

describe("lastSupportedHeight", () => {
  it.each([
    // Zebra 7.2.0's source says it halts after block 3,684,728, "the height where 7.0.0 halts".
    ["Zebra 7.0.0", ZEBRA_7_0_0, 3_684_728],
    ["Zebra 7.2.0", ZEBRA_7_2_0, 3_684_728],
    ["Zebra 8.0.0", ZEBRA_8_0_0, 3_777_123],
    ["Zebra 8.0.1", ZEBRA_8_0_1, 3_777_123],
    ["Zakura 1.7.0", ZAKURA_1_7_0, 3_640_098],
    ["Zakura 1.11.0", ZAKURA_1_11_0, 3_752_904],
  ])("finds the last block of %s", (_name, source, height) => {
    expect(lastSupportedHeight(source)).toBe(height);
  });

  it("gives up on a file that says neither", () => {
    expect(lastSupportedHeight("pub const EOS_WARN_DAYS: u32 = 7;")).toBeNull();
    expect(lastSupportedHeight("/// EOS_HEIGHT: Height = Height(1)")).toBeNull();
  });
});

describe("a cap it can't read", () => {
  // Without its cap Zakura 1.11.0 would seem to run 33 days longer than it does.
  it("gives no answer instead of one that ignores the cap", () => {
    expect(lastSupportedHeight(ZAKURA_1_11_0.replace("Height(3_752_904)", "Height(CAP)"))).toBeNull();
    expect(lastSupportedHeight(ZAKURA_1_11_0.replace("const MAINNET", "static MAINNET"))).toBeNull();
    expect(lastSupportedHeight(`${ZEBRA_8_0_0}pub const EOS_HEIGHT: Height = Height(eos());`)).toBeNull();
  });

  it("still reads it with another visibility", () => {
    expect(lastSupportedHeight(ZAKURA_1_11_0.replace("const MAINNET", "pub(crate) const MAINNET"))).toBe(3_752_904);
  });
});

describe("heightAfterDays", () => {
  it("follows the block spacing across NU7 the way the nodes do", () => {
    // Zakura 1.7.0 tests its own count: 42 days after 3,527,516 is block 3,640,892.
    expect(heightAfterDays(3_527_516, 42)).toBe(3_640_892);
    expect(heightAfterDays(3_600_000, 1)).toBe(3_603_456);
    expect(heightAfterDays(3_400_000, 1)).toBe(3_401_152);
  });
});

describe("parseVersion", () => {
  it.each(["8.0.1", "v8.0.1", " zebrad 8.0.1 ", "zebrad v8.0.1", "8.0.1+3.g1a2b3c4"])("reads %p", (text) => {
    expect(parseVersion(text)?.version).toBe("8.0.1");
  });

  it.each(["", "8", "8.0", "latest", "8.0.0-rc.1", "8.0.0rc1", "8.0.10-rc.1", "1.2.3.4", "../8.0.1", "8.0.1234"])("refuses %p", (text) => {
    expect(parseVersion(text)).toBeNull();
  });
});

describe("knowsNu7", () => {
  it("starts at Zebra 7.0.0 and Zakura 1.7.0", () => {
    expect(knowsNu7("zebra", parseVersion("6.4.2")!)).toBe(false);
    expect(knowsNu7("zebra", parseVersion("7.0.0")!)).toBe(true);
    expect(knowsNu7("zakura", parseVersion("1.6.9")!)).toBe(false);
    expect(knowsNu7("zakura", parseVersion("1.7.0")!)).toBe(true);
    expect(knowsNu7("zakura", parseVersion("1.11.0")!)).toBe(true);
  });
});

describe("compareVersions", () => {
  it("compares the numbers, not the text", () => {
    expect(compareVersions([1, 10, 2], [1, 9, 3])).toBeGreaterThan(0);
    expect(compareVersions([1, 10, 2], [1, 11, 0])).toBeLessThan(0);
    expect(compareVersions([8, 0, 1], [8, 0, 1])).toBe(0);
  });
});

describe("NU7", () => {
  it("is the block and the day in ZIP 259", () => {
    expect(NU7.height).toBe(3_543_405);
    expect(new Date(NU7.time * 1000).toISOString().slice(0, 10)).toBe("2026-11-06");
  });
});

describe("countdown", () => {
  // Zakura 1.11.0's source projects its halt from this block to 5 January 2027, 19:00:20 UTC.
  const tip = { height: 3_701_387, time: Date.UTC(2026, 11, 21, 21, 14, 30) / 1000 };

  it("lands on the date the release itself gives", () => {
    const result = countdown(3_752_904, tip);

    expect(new Date(result.stopsAt * 1000).toISOString()).toBe("2027-01-05T19:00:20.000Z");
    expect(result.blocksLeft).toBe(51_517);
    expect(result.state).toBe("running");
  });

  it("says so in the last days, and once the chain has passed the last block", () => {
    expect(countdown(tip.height + SOON_DAYS * 3456 - 2, tip).state).toBe("soon");
    expect(countdown(tip.height, tip).state).toBe("soon");
    expect(countdown(tip.height - 1, tip).state).toBe("stopped");
  });
});

describe("isNodeSoftware", () => {
  it("accepts the two nodes only", () => {
    expect(isNodeSoftware("zebra")).toBe(true);
    expect(isNodeSoftware("zcashd")).toBe(false);
    expect(isNodeSoftware("toString")).toBe(false);
    expect(isNodeSoftware(null)).toBe(false);
  });
});
