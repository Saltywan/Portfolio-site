// Privacy guard (alpha-docs/ARCHITECTURE.md "Privacy, enforced by tools"):
// - images with EXIF, XMP, IPTC or GPS data, or PNG/WebP text and metadata chunks
// - camera-style file names (IMG_, DSC_, PXL_ ...) that leak the original photo
// - phone numbers in site text (never on the site, AGENTS.md)
// Colour profiles (ICC) are allowed. Usage: bun run scripts/check-privacy.ts [--staged]
import exifr from "exifr";
import { existsSync } from "node:fs";
import { repoFiles } from "./repo-files";

const IMAGE = /\.(jpe?g|png|webp|avif|heic|heif|tiff?|gif)$/i;
const CAMERA_NAME = /(^|\/)(IMG|DSC|DSCN|DSCF|PXL|MVIMG|VID|Screenshot|Screen Shot|WhatsApp Image)[ _-]/i;
const TEXT = /^(src|public)\/.*\.(astro|md|mdx|ya?ml|json|ts|html|txt)$/;
// Thai and international phone shapes: +66 8x xxx xxxx, 08x-xxx-xxxx, 02-xxx-xxxx.
const PHONE = /(?<![\w-])(?:\+66[\s-]?|0)(?:[689]\d|2)[\s-]?\d{3}[\s-]?\d{3,4}(?![\w-])/g;

const problems: string[] = [];

function pngChunks(bytes: Uint8Array): string[] {
  const found: string[] = [];
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let offset = 8;
  while (offset + 8 <= bytes.length) {
    const length = view.getUint32(offset);
    const type = String.fromCharCode(...bytes.subarray(offset + 4, offset + 8));
    if (["tEXt", "zTXt", "iTXt", "eXIf"].includes(type)) found.push(type);
    offset += 12 + length;
  }
  return found;
}

function webpChunks(bytes: Uint8Array): string[] {
  const found: string[] = [];
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let offset = 12;
  while (offset + 8 <= bytes.length) {
    const type = String.fromCharCode(...bytes.subarray(offset, offset + 4));
    const length = view.getUint32(offset + 4, true);
    if (type === "EXIF" || type === "XMP ") found.push(type.trim());
    offset += 8 + length + (length % 2);
  }
  return found;
}

for (const file of await repoFiles(process.argv.includes("--staged"))) {
  // assets/ and index.html are the old live site, replaced at cutover (not checked here).
  if (
    !existsSync(file) ||
    file.startsWith("agent-notes/") ||
    file.startsWith("assets/") ||
    file === "index.html"
  )
    continue;
  if (IMAGE.test(file)) {
    if (CAMERA_NAME.test(file)) problems.push(`${file}: camera-style file name; run bun run photo:prep`);
    const bytes = new Uint8Array(await Bun.file(file).arrayBuffer());
    if (/\.png$/i.test(file)) {
      const chunks = pngChunks(bytes);
      if (chunks.length) problems.push(`${file}: PNG metadata chunks ${chunks.join(", ")}`);
    }
    if (/\.webp$/i.test(file)) {
      const chunks = webpChunks(bytes);
      if (chunks.length) problems.push(`${file}: WebP metadata chunks ${chunks.join(", ")}`);
    } else {
      const meta: unknown = await exifr
        .parse(bytes, {
          tiff: true,
          exif: true,
          gps: true,
          xmp: true,
          iptc: true,
          icc: false,
          jfif: false,
          ihdr: false,
        })
        .catch(() => undefined);
      if (meta && typeof meta === "object" && Object.keys(meta).length > 0) {
        problems.push(`${file}: EXIF/XMP/IPTC/GPS metadata; run bun run photo:prep`);
      }
    }
  } else if (TEXT.test(file)) {
    const text = await Bun.file(file).text();
    for (const hit of text.matchAll(PHONE)) {
      const line = text.slice(0, hit.index).split("\n").length;
      problems.push(
        `${file}:${line}: looks like a phone number ("${hit[0]}"); phone numbers never go on the site`,
      );
    }
  }
}

if (problems.length) {
  console.error(problems.join("\n"));
  console.error(`check-privacy: ${problems.length} problem(s)`);
  process.exit(1);
}
console.log("check-privacy: clean");
