import { mkdir, copyFile, readFile, writeFile, rm } from "node:fs/promises";
import { build } from "esbuild";
import { existsSync } from "node:fs";
if (existsSync(".env.local")) process.loadEnvFile(".env.local");
if (!process.env.FIREBASE_WEB_KEY) throw Error("Set FIREBASE_WEB_KEY");
await rm("public", { recursive: true, force: true });
await mkdir("public");
for (const f of [
  "index.html",
  "style.css",
  "app.js",
  "mark.svg",
  "icons.js",
  "home.js",
  "us-atlas-LICENSE.txt",
])
  await copyFile("dist/" + f, "public/" + f);
const { states } = JSON.parse(await readFile("dist/geo.json", "utf8"));
await writeFile("public/states.json", JSON.stringify(states));
await build({
  entryPoints: ["web/client.ts"],
  outfile: "public/client.js",
  bundle: true,
  minify: true,
  define: { FIREBASE_WEB_KEY: JSON.stringify(process.env.FIREBASE_WEB_KEY) },
});
