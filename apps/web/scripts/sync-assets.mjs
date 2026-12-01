// Copies the browser assets of the circuit viewer (public/circuit/viewer.html), which runs in a sandboxed
// frame and so cannot use the app's bundle:
//   public/sternbild/themes/   the theme files of packages/ui
//   public/vendor/digitaljs/   DigitalJS's browser build and licences
//   public/vendor/elkjs/       the ELK layout and its worker
//   public/vendor/fonts/       Source Code Pro (latin, 400), the release ships no mono font
// Sternbild design tokens (sternbild.css) and brand fonts load from the central organization site.
// Both target folders are ignored by git.
import { cp, mkdir, readdir } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";

const web = path.resolve(import.meta.dirname, "..");
const target = path.join(web, "public/sternbild");

// The packages are resolved from this app, wherever npm placed them.
const require = createRequire(path.join(web, "package.json"));
const packageDirectory = (name) => {
  for (let directory = path.dirname(require.resolve(name)); ; directory = path.dirname(directory)) {
    if (path.basename(directory) === name.split("/").pop()) return directory;
    if (directory === path.dirname(directory)) throw new Error(`The package ${name} was not found.`);
  }
};
const vendor = path.join(web, "public/vendor");

const digitaljs = packageDirectory("digitaljs");
await mkdir(path.join(vendor, "digitaljs"), { recursive: true });
for (const name of await readdir(path.join(digitaljs, "dist")))
  if (name.endsWith(".js") || name.endsWith(".LICENSE.txt"))
    await cp(path.join(digitaljs, "dist", name), path.join(vendor, "digitaljs", name));
await cp(path.join(digitaljs, "LICENSE"), path.join(vendor, "digitaljs/LICENSE"));

const elkjs = packageDirectory("elkjs");
await mkdir(path.join(vendor, "elkjs"), { recursive: true });
for (const name of ["lib/elk.bundled.js", "lib/elk-worker.min.js", "LICENSE.md"])
  await cp(path.join(elkjs, name), path.join(vendor, "elkjs", path.basename(name)));

const mono = packageDirectory("@fontsource/source-code-pro");
await mkdir(path.join(vendor, "fonts"), { recursive: true });
await cp(
  path.join(mono, "files/source-code-pro-latin-400-normal.woff2"),
  path.join(vendor, "fonts/source-code-pro-latin-400-normal.woff2"),
);
await cp(path.join(mono, "LICENSE"), path.join(vendor, "fonts/OFL-source-code-pro.txt"));

// The themes, for the circuit viewer's sandboxed frame, which cannot use the app's bundle.
const themes = path.resolve(web, "../../packages/ui/src/themes");
await mkdir(path.join(target, "themes"), { recursive: true });
for (const name of await readdir(themes))
  if (name.endsWith(".css")) await cp(path.join(themes, name), path.join(target, "themes", name));
