import { parseCsv } from "../csv";

describe("parseCsv", () => {
  it("parses quoted commas, escaped quotes, and embedded newlines", () => {
    expect(
      parseCsv(
        'id,label,definition\r\n1,"A, B","He said ""hi""\r\nnext"\r\n',
      ),
    ).toEqual([
      ["id", "label", "definition"],
      ["1", "A, B", 'He said "hi"\r\nnext'],
    ]);
  });

  it("strips a UTF-8 BOM", () => {
    expect(parseCsv("\uFEFFid,label\n1,Mobile\n")).toEqual([
      ["id", "label"],
      ["1", "Mobile"],
    ]);
  });

  it("rejects an unterminated quoted field", () => {
    expect(() => parseCsv('id,label\n1,"Mobile\n')).toThrow(
      "Unterminated quoted field",
    );
  });
});
