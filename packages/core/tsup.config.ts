import { defineConfig } from "tsup";
import { appendFileSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const pluginFiles = readdirSync(join(import.meta.dirname, "src/plugins"))
  .filter((f) => f.endsWith(".ts"))
  .map((f) => `src/plugins/${f}`);

// `require()` returns the default export itself, carrying `.default` and the named exports,
// so adding a named export never changes what CommonJS users get.
const cjsDefault = {
  name: "cjs-default",
  buildEnd({ writtenFiles }: { writtenFiles: { name: string }[] }) {
    for (const { name } of writtenFiles) {
      if (!/[\\/](plugins[\\/][\w-]+|tinycolor)\.cjs$/.test(name)) continue;
      const file = join(import.meta.dirname, name);
      const tail = /module\.exports\s*=/.test(readFileSync(file, "utf8"))
        ? "module.exports.default=module.exports;"
        : "module.exports=Object.defineProperties(exports.default,Object.getOwnPropertyDescriptors(exports));";
      appendFileSync(file, `\n${tail}\n`);
    }
  },
};

export default defineConfig({
  entry: ["src/index.ts", "src/fn.ts", "src/tinycolor.ts", ...pluginFiles],
  format: ["esm", "cjs"],
  target: "es2022",
  platform: "neutral",
  dts: true,
  clean: true,
  minify: true,
  treeshake: true,
  splitting: true,
  sourcemap: false,
  plugins: [cjsDefault],
  outExtension({ format }) {
    return {
      js: format === "esm" ? ".mjs" : ".cjs",
      dts: format === "esm" ? ".d.ts" : ".d.cts",
    };
  },
});
