import { render } from "@testing-library/react";
import { HighlightMatch } from "@/components/SearchBar/HighlightMatch";

const marks = (text: string, query: string) => {
  const { container } = render(<HighlightMatch text={text} query={query} />);
  expect(container.textContent).toBe(text);
  return [...container.querySelectorAll("mark")].map((el) => el.textContent);
};

describe("HighlightMatch", () => {
  it.each([
    ["Der Schlüssel bleibt geheim.", "schlussel", ["Schlüssel"]],
    ["Der Schlüssel bleibt geheim.", "SCHLÜSSEL", ["Schlüssel"]],
    ["Der Schlu\u0308ssel bleibt.", "schlussel", ["Schlu\u0308ssel"]],
    ["Bir İşlem gönder", "islem", ["İşlem"]],
    ["अपना वॉलेट चुनें", "वॉलेट", ["वॉलेट"]],
    ["Который кошелёк", "который", ["Который"]],
    ["钱包指南", "钱包", ["钱包"]],
  ])("marks the original spelling in %s for %s", (text, query, expected) => {
    expect(marks(text, query)).toEqual(expected);
  });

  it("takes a whole letter when a typed word stops before its vowel sign", () => {
    expect(marks("वॉलेट", "वॉल")).toEqual(["वॉले"]);
  });

  it("marks every query word and keeps the text between them", () => {
    expect(marks("Shielded ZEC and shielded pools", "zec shielded")).toEqual([
      "Shielded",
      "ZEC",
      "shielded",
    ]);
  });

  it("marks nothing for an empty or punctuation-only query", () => {
    expect(marks("C++ (v2)", "")).toEqual([]);
    expect(marks("C++ (v2)", "++ (")).toEqual([]);
  });
});
