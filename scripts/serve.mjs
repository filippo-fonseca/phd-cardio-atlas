import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
const types = {
  html: "text/html",
  js: "text/javascript",
  css: "text/css",
  svg: "image/svg+xml",
  json: "application/json",
  txt: "text/plain",
};
const host = "127.0.0.1:8081";
createServer(async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  try {
    if (
      req.headers.host !== host ||
      (req.headers.origin && req.headers.origin !== "http://" + host)
    )
      throw Error();
    const { pathname, search } = new URL(req.url, "http://" + host);
    if (pathname === "/api/atlas" && ["POST", "GET"].includes(req.method)) {
      const chunks = [];
      for await (const part of req) chunks.push(part);
      const upstream = await fetch(
        "https://cardiomatsko-os.vercel.app/api/atlas" + search,
        {
          method: req.method,
          headers: {
            "Content-Type": "application/json",
            Authorization: req.headers.authorization || "",
          },
          body: req.method === "POST" ? Buffer.concat(chunks) : undefined,
          redirect: "error",
        },
      );
      res.writeHead(upstream.status, { "Content-Type": "application/json" });
      res.end(Buffer.from(await upstream.arrayBuffer()));
      return;
    }
    const file = pathname === "/" ? "index.html" : pathname.slice(1);
    if (!/^[\w-]+\.[a-z]+$/.test(file)) throw Error();
    const content = await readFile("public/" + file);
    res.writeHead(200, { "Content-Type": types[file.split(".").pop()] });
    res.end(content);
  } catch {
    res.writeHead(404);
    res.end();
  }
}).listen(8081, "127.0.0.1", () => console.log("Listening at http://" + host));
