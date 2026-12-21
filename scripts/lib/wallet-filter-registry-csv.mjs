import { readFileSync } from "node:fs";

export const REGISTRY_COLUMNS = ["id", "label", "aliases", "definition"];
export const REGISTRY_VERSION = 1;
export const REGISTRY_SCHEME = "Dewey-decimal wallet filter registry";

export const parseCsv = (text) => {
  const source = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;

  for (let index = 0; index < source.length; index += 1) {
    const char = source[index];

    if (quoted) {
      if (char === '"') {
        if (source[index + 1] === '"') {
          field += '"';
          index += 1;
        } else {
          quoted = false;
        }
      } else {
        field += char;
      }
      continue;
    }

    if (char === '"') {
      quoted = true;
    } else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && source[index + 1] === "\n") index += 1;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += char;
    }
  }

  if (quoted) {
    throw new Error("Unterminated quoted field in CSV");
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows;
};

export const parseRegistryCsv = (text) => {
  const rows = parseCsv(text).filter((row) =>
    row.some((cell) => cell.trim() !== ""),
  );
  const [header, ...dataRows] = rows;

  if (
    !header ||
    header.length !== REGISTRY_COLUMNS.length ||
    header.some((cell, index) => cell.trim() !== REGISTRY_COLUMNS[index])
  ) {
    throw new Error(
      `Wallet filter registry CSV header must be ${REGISTRY_COLUMNS.join(",")}`,
    );
  }

  const categories = [];
  const categoryById = new Map();

  for (const [index, row] of dataRows.entries()) {
    if (row.length !== REGISTRY_COLUMNS.length) {
      throw new Error(
        `Wallet filter registry CSV row ${index + 2} must have ${REGISTRY_COLUMNS.length} columns`,
      );
    }

    const [id, label, aliases, definition] = row;
    if (id.includes(".")) continue;

    if (categoryById.has(id)) {
      throw new Error(`Duplicate wallet filter category id ${id}`);
    }

    if (aliases.trim()) {
      throw new Error(`Wallet filter category ${id} must not have aliases`);
    }

    const category = {
      id,
      name: label,
      description: definition,
      values: [],
    };

    categories.push(category);
    categoryById.set(id, category);
  }

  for (const [index, row] of dataRows.entries()) {
    const [id, label, aliases, definition] = row;
    if (!id.includes(".")) continue;

    const categoryId = id.slice(0, id.indexOf("."));
    const category = categoryById.get(categoryId);
    if (!category) {
      throw new Error(
        `Wallet filter registry CSV row ${index + 2}: value ${id} has no category ${categoryId}`,
      );
    }

    const value = { id, label };
    if (aliases.trim()) {
      value.aliases = aliases.split("|").map((alias) => alias.trim());
    }
    value.definition = definition;
    category.values.push(value);
  }

  return {
    version: REGISTRY_VERSION,
    scheme: REGISTRY_SCHEME,
    categories,
  };
};

export const readRegistryCsv = (path) => parseRegistryCsv(readFileSync(path, "utf8"));
