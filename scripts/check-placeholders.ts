// Flags "[square bracket]" placeholder text left in built pages.
// A warning until launch; pass --strict (CI at launch) to make it fail.
import { Glob } from "bun";

const strict = process.argv.includes("--strict");
const PLACEHOLDER = /\[[A-Za-z][^\]\n]{1,60}\]/g;
const found: string[] = [];

for await (const file of new Glob("**/*.html").scan("dist")) {
  let text = "";
  const rewriter = new HTMLRewriter()
    .on("script, style", { element: (el) => void el.remove() })
    .on("*", { text: (chunk) => void (text += chunk.text) });
  await rewriter.transform(new Response(Bun.file(`dist/${file}`))).text();
  const hits = new Set(text.match(PLACEHOLDER) ?? []);
  if (hits.size) found.push(`${file}: ${[...hits].join(", ")}`);
}

if (found.length) {
  (strict ? console.error : console.warn)(found.join("\n"));
  console.log(
    `check-placeholders: ${found.length} page(s) with placeholders${strict ? "" : " (warning until launch)"}`,
  );
  if (strict) process.exit(1);
} else {
  console.log("check-placeholders: none");
}
