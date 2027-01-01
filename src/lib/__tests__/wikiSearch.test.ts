import { searchWiki } from "@/lib/wikiSearch";
import type { Searcher } from "@/types";

describe("searchWiki", () => {
  it.each([
    ["钱包", "Zcash 轻钱包节点"],
    ["取引", "カストディアル取引所"],
    ["指南", "Zcash 新手指南"],
    ["ツー", "開発ツール"],
  ])("finds %s inside an unsegmented title", (query, name) => {
    const page: Searcher = { name, desc: "", url: "/guide" };

    expect(searchWiki([page], query)).toEqual([page]);
  });

  it("still ignores short Latin and single-character infixes", () => {
    const page: Searcher = { name: "Credit 轻钱包节点", desc: "", url: "/guide" };

    expect(searchWiki([page], "it")).toEqual([]);
    expect(searchWiki([page], "钱")).toEqual([]);
  });

  it("keeps the full match for a mixed-language query", () => {
    const pages: Searcher[] = [
      { name: "Zcash", desc: "", url: "/start" },
      { name: "Zcash 轻钱包节点", desc: "", url: "/lightwallet" },
    ];

    expect(searchWiki(pages, "Zcash 钱包")).toEqual([pages[1]]);
  });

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
});
