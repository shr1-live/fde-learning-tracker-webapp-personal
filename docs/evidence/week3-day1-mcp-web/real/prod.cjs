const http = require("http"), fs = require("fs"), path = require("path");
const root = path.resolve("D:/Downloads/_wt/web-mcp/dist");
const v = JSON.parse(fs.readFileSync("D:/Downloads/_wt/web-mcp/vercel.json", "utf8"));
const headers = Object.fromEntries(v.headers[0].headers.map(h => [h.key, h.value]));
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".json": "application/json", ".woff2": "font/woff2" };
http.createServer((req, res) => {
  let p = path.join(root, decodeURIComponent(req.url.split("?")[0]));
  if (!p.startsWith(root) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) p = path.join(root, "index.html");
  res.writeHead(200, { ...headers, "content-type": types[path.extname(p)] || "application/octet-stream" });
  fs.createReadStream(p).pipe(res);
}).listen(4173, "127.0.0.1", () => console.log("up"));
