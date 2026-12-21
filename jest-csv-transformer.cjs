const { readFileSync } = require("node:fs");

module.exports = {
  process(_source, filename) {
    const content = readFileSync(filename, "utf8");
    return {
      code: `module.exports = ${JSON.stringify(content)};`,
    };
  },
};
