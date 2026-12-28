#!/usr/bin/env node

const fs = require("fs");
const path = require("path");

const dist = path.join(__dirname, "dist");
const baseline = fs
  .readFileSync(path.join(__dirname, "url-baseline.txt"), "utf8")
  .split("\n")
  .map((line) => line.trim())
  .filter((line) => line && !line.startsWith("#"));

/**
 * The files GitHub Pages can serve for a baseline path. A bare path is served
 * from "<path>.html" when it exists ("/404"), and otherwise redirects to
 * "<path>/" and is served from "<path>/index.html" (every page, since the site
 * builds with format "directory").
 */
const servedFiles = (urlPath) => {
  if (urlPath === "/") {
    return ["index.html"];
  }

  // Static files ("/blog/feed.xml") are served exactly as they are
  if (path.posix.basename(urlPath).includes(".")) {
    return [urlPath.slice(1)];
  }

  return [`${urlPath.slice(1)}.html`, `${urlPath.slice(1)}/index.html`];
};

const missing = baseline.filter(
  (urlPath) =>
    !servedFiles(urlPath).some((file) => fs.existsSync(path.join(dist, file)))
);

if (missing.length) {
  console.error(
    [
      `${missing.length} path(s) from url-baseline.txt are missing from the built site:`,
      ...missing.map(
        (urlPath) =>
          `- ${urlPath} (expected ${servedFiles(urlPath)
            .map((file) => `dist/${file}`)
            .join(" or ")})`
      ),
    ].join("\n")
  );
  process.exit(1);
}

console.log(`All ${baseline.length} baseline paths are served`);
