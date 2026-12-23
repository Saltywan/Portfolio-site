// URL rules: extensionless, no trailing slash (alpha-docs/ARCHITECTURE.md "Hosting and URLs").

/**
 * The public path of a page. With build.format "file", Astro reports the built file's
 * path ("/timeline.html", "/index.html"); visitors and search engines see "/timeline" and "/".
 */
export function canonicalPath(pathname: string): string {
  const path = pathname
    .replace(/\.html$/, "")
    .replace(/\/index$/, "/")
    .replace(/(.)\/$/, "$1");
  return path === "" ? "/" : path;
}
