import { readFileSync } from "node:fs";
import { join } from "node:path";
import { runInNewContext } from "node:vm";
import ts from "typescript";
import ru from "../../../dictionaries/ru.json";

// Exercise the actual rehype transform without loading Next's server-only page
// runtime. Extracting its declaration keeps these tests tied to production code.
const path = join(process.cwd(), "src/app/[locale]/[...slug]/page.tsx");
const source = ts.createSourceFile(path, readFileSync(path, "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
const declaration = source.statements.find((node): node is ts.FunctionDeclaration =>
  ts.isFunctionDeclaration(node) && node.name?.text === "rehypeWikiPatterns",
)!;
const javascript = ts.transpile(declaration.getText(source), { target: ts.ScriptTarget.ES2022 });
const transform = runInNewContext(`${javascript}; rehypeWikiPatterns`) as (options: Record<string, unknown>) => (tree: any) => void;
const text = (value: string) => ({ type: "text", value });
const el = (tagName: string, value: string) => ({ type: "element", tagName, properties: {}, children: [text(value)] });
const article = () => ({ type: "root", children: [el("h1", "Русский заголовок"), el("p", "Проверенный русский текст с NU7 и прошивкой 3.2.2."), el("h2", "Первый раздел"), el("p", "Описание раздела.")] });
const serialized = (tree: unknown) => JSON.stringify(tree);

it.each(["keystone", "nymvpn", "z3zaino", "defi", "zgo"])("keeps authoritative Russian prose for %s", (flag) => {
  const tree = article();
  transform({ locale: "ru", [flag]: true })(tree);
  expect(serialized(tree)).toContain("Проверенный русский текст с NU7 и прошивкой 3.2.2.");
  expect(serialized(tree)).not.toContain("Keystone Zodl (Zashi) User Guide");
  expect(serialized(tree)).not.toContain("Nym is a decentralized mixnet");
});

it.each(["keystone", "nymvpn", "nrpc", "vaddr", "zkdecoy"])("preserves the existing transform for English and other locales: %s", (flag) => {
  const baseline = article();
  transform({ [flag]: true })(baseline);
  for (const locale of ["en", "it"]) {
    const tree = article();
    transform({ locale, [flag]: true })(tree);
    expect(tree).toEqual(baseline);
  }
});

it("retains the translated comparison table and its stable anchor", () => {
  const tree = article();
  transform({ locale: "ru", zkdecoy: true, zkDecoyUi: ru.articleUi.zkDecoy })(tree);
  const heading = tree.children.find((node: any) => node.properties.id === "at-a-glance");
  expect(heading?.children[0].value).toBe("Краткое сравнение");
  const table = tree.children.find((node: any) => node.tagName === "table");
  expect(serialized(table)).toContain(ru.articleUi.zkDecoy.zcashCoreIdea);
  expect(serialized(table)).not.toContain("What stays visible");
});

it.each(Object.entries(ru.articleUi.notices))("keeps Russian operational warnings for %s independently of editorial rewrites", (_route, notices) => {
  const tree = article();
  transform({ locale: "ru", notices })(tree);
  expect(serialized(tree)).toContain(notices[0].title);
  notices[0].paragraphs.forEach((paragraph) => expect(serialized(tree)).toContain(paragraph));
  expect(serialized(tree)).toContain("Проверенный русский текст");
  const english = article();
  transform({ locale: "en", notices })(english);
  expect(serialized(english)).not.toContain(notices[0].title);
});

it("retains localized NRPC corrective material, exact RPC identifiers and source URLs", () => {
  const tree = article();
  transform({ locale: "ru", nrpc: true, ironwoodUi: ru.articleUi.ironwood })(tree);
  const output = serialized(tree);
  expect(output).toContain("Ironwood (NU6.3) для операторов узлов");
  expect(output).toContain("170160");
  expect(output).toContain('"id":"ironwood-nu63-for-node-operators"');
  expect(output).toContain('"value":"getdeprecationinfo"');
  expect(output).toContain('"value":"MAX_MONEY"');
  expect(output).toContain("https://zips.z.cash/zip-0258");
  expect(output).not.toContain("RPC and Indexer Compatibility After NU6.3");
});

it("retains localized address and migration corrections without replacing Russian content", () => {
  const tree = article();
  transform({ locale: "ru", vaddr: true, ironwoodUi: ru.articleUi.ironwood })(tree);
  const output = serialized(tree);
  expect(output).toContain("Миграция зависит от вашего кошелька.");
  expect(output).toContain("Статус: ограничен");
  expect(output).toContain('"id":"ironwood-and-zcash-addresses"');
  expect(output).toContain("Ограничения проверки");
  expect(output).toContain("Проверенный русский текст");
  expect(output).not.toContain("Why was Ironwood introduced?");
});


it("uses next-intl-compatible dictionary keys for all article messages", () => {
  const check = (value: unknown) => {
    if (!value || typeof value !== "object") return;
    for (const [key, nested] of Object.entries(value)) {
      expect(key).not.toContain(".");
      check(nested);
    }
  };
  check(ru.articleUi);
});
