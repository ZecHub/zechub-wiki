import { searchWiki, tokenizeQuery } from "@/lib/wikiSearch";
import type { Searcher } from "@/types";

describe("searchWiki", () => {
  it("prefers complete multiword matches over stronger partial matches", () => {
    const items: Searcher[] = [
      {
        name: "Privacy",
        desc: "Overview of private tools.",
        url: "/privacy",
      },
      {
        name: "Mobile guide",
        desc: "Privacy features for mobile users.",
        url: "/guides/mobile-privacy",
      },
    ];

    expect(searchWiki(items, "privacy mobile")).toEqual([items[1]]);
  });

  it("keeps useful partial matches when no page covers the whole query", () => {
    const items: Searcher[] = [
      {
        name: "FROST signing",
        desc: "Threshold signing overview.",
        url: "/zcash-tech/frost",
      },
      {
        name: "Multisig wallets",
        desc: "Wallet security options.",
        url: "/wallets/multisig",
      },
    ];

    expect(searchWiki(items, "frost multisig")).toEqual(items);
  });

  it("keeps typo tolerance when every query term can still be matched", () => {
    const items: Searcher[] = [
      {
        name: "Ironwood Network Upgrade",
        desc: "Zcash network upgrade information.",
        url: "/zcash-tech/ironwood",
      },
      {
        name: "Ironwood",
        desc: "Network information.",
        url: "/zcash-tech/ironwood-overview",
      },
    ];

    expect(searchWiki(items, "ironwod upgrade")).toEqual([items[0]]);
  });

  it("recognizes a complete query across a title, path, and alias", () => {
    const items: Searcher[] = [
      {
        name: "Payment guide",
        desc: "How to receive funds.",
        url: "/using-zcash/mobile-top-up",
        aliases: ["payment request"],
      },
      {
        name: "Mobile wallet",
        desc: "Wallet information.",
        url: "/wallets/mobile",
      },
    ];

    expect(searchWiki(items, "mobile payment request")).toEqual([items[0]]);
  });

  it("does not match a much shorter word embedded in the query", () => {
    const items: Searcher[] = [
      {
        name: "Sovright",
        desc: "Project information.",
        url: "/zcash-organizations/sovright",
      },
      {
        name: "Right settings",
        desc: "An unrelated page.",
        url: "/guides/right-settings",
      },
    ];

    expect(searchWiki(items, "sovright")).toEqual([items[0]]);
  });

  it("goes by what a question is about, not by its other words", () => {
    const items: Searcher[] = [
      {
        name: "What is the Orchard pool?",
        desc: "How it works, and when it was opened.",
        url: "/zcash-tech/orchard",
      },
      {
        name: "Monetary Policy",
        desc: "Supply and halving.",
        url: "/start-here/monetary-policy",
      },
    ];

    expect(searchWiki(items, "When is the next halving?")).toEqual([items[1]]);
    expect(searchWiki(items, "what is the orchard pool")[0]).toBe(items[0]);
  });

  it("still finds a title made of nothing but such words", () => {
    const items: Searcher[] = [
      { name: "Wallets", desc: "Every wallet for Zcash.", url: "/wallets" },
      { name: "What is Zcash?", desc: "The basics.", url: "/what-is-zcash" },
    ];

    expect(searchWiki(items, "what is zcash")[0]).toBe(items[1]);
    expect(tokenizeQuery("What's Zcash?")).toEqual(["what", "s", "zcash"]);
    expect(tokenizeQuery("Who's sending ZEC to my wallet?")).toEqual(["sending", "wallet"]);
  });
});
