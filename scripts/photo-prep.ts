// Prepares a photo for the site: applies the camera rotation, strips all metadata
// (EXIF, GPS, XMP), resizes, and saves it under a neutral name in src/assets/photos/.
// The original file and its name never enter the repo.
// Usage: bun run photo:prep <file> <name>     e.g. bun run photo:prep ~/Desktop/IMG_1234.HEIC comp-ai-benchmark-2026
import sharp from "sharp";
import { mkdirSync } from "node:fs";

const [input, name] = process.argv.slice(2);
if (!input || !name || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(name)) {
  console.error("Usage: bun run photo:prep <file> <name>   (name: lowercase words joined by hyphens)");
  process.exit(1);
}

const LONG_EDGE = 2400;
mkdirSync("src/assets/photos", { recursive: true });
const output = `src/assets/photos/${name}.jpg`;

// sharp drops all metadata unless asked to keep it; keepIccProfile keeps colours right.
const info = await sharp(input)
  .rotate()
  .resize({ width: LONG_EDGE, height: LONG_EDGE, fit: "inside", withoutEnlargement: true })
  .keepIccProfile()
  .jpeg({ quality: 86, mozjpeg: true })
  .toFile(output);

console.log(
  `photo-prep: ${output} (${info.width}x${info.height}, ${Math.round(info.size / 1024)} KB, metadata stripped)`,
);
console.log(
  "Look at the photo before committing: tools can't see screens, documents, badges or other people in it.",
);
