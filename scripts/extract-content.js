// One-off extraction helper: pulls a `const NAME = <literal>;` block out of
// a page's .tsx source and evaluates it to real JSON, so hardcoded content
// (FAQs, team members, blog posts, etc.) can be seeded into the database
// verbatim instead of retyped by hand. Any identifier referenced inside the
// literal that isn't a plain JS value (icon components, imported images) is
// stubbed to its own name as a string via a Proxy, so e.g. `icon: Search`
// becomes `"icon": "Search"` and `photo: Oworu` becomes `"photo": "Oworu"`.
const fs = require("fs");

const [, , filePath, varName] = process.argv;
const src = fs.readFileSync(filePath, "utf8");

const re = new RegExp(`const\\s+${varName}\\s*=\\s*`, "g");
const match = re.exec(src);
if (!match) {
  console.error(`const ${varName} not found in ${filePath}`);
  process.exit(1);
}

const start = match.index + match[0].length;

// Walk forward from `start` balancing brackets/braces/parens and skipping
// string/template literals, to find the end of the literal (the `;` right
// after it closes).
let i = start;
let depth = 0;
let started = false;
let inString = null;

for (; i < src.length; i++) {
  const c = src[i];
  const prev = src[i - 1];

  if (inString) {
    if (c === inString && prev !== "\\") inString = null;
    continue;
  }
  if (c === '"' || c === "'" || c === "`") {
    inString = c;
    continue;
  }
  if (c === "[" || c === "{" || c === "(") {
    depth++;
    started = true;
  }
  if (c === "]" || c === "}" || c === ")") {
    depth--;
  }
  if (started && depth === 0) {
    i++;
    break;
  }
}

const literalSrc = src.slice(start, i);

// Stub any bare identifier (Capitalized component refs, or known JSX
// icon-like names) that would otherwise throw a ReferenceError when eval'd
// as a plain value — turn `icon: Search` into `icon: "Search"` and
// `photo: SomeImport` into `photo: "SomeImport"`. Applied only to the
// code-level parts of the source (outside string/template literals) —
// otherwise plain text that happens to contain "word: Capitalized" (e.g.
// "the structure: Home, About, ...") gets corrupted too.
function stubOutsideStrings(text) {
  let out = "";
  let buf = "";
  let quote = null;

  function flushBuf() {
    out += buf.replace(/:\s*([A-Z][A-Za-z0-9_]*)(\s*[,\n}])/g, ': "$1"$2');
    buf = "";
  }

  for (let j = 0; j < text.length; j++) {
    const c = text[j];
    const prev = text[j - 1];

    if (quote) {
      out += c;
      if (c === quote && prev !== "\\") quote = null;
      continue;
    }
    if (c === '"' || c === "'" || c === "`") {
      flushBuf();
      quote = c;
      out += c;
      continue;
    }
    buf += c;
  }
  flushBuf();
  return out;
}

const stubbed = stubOutsideStrings(literalSrc);

let value;
try {
  // eslint-disable-next-line no-eval
  value = eval("(" + stubbed + ")");
} catch (e) {
  console.error("Eval failed:", e.message);
  console.error(stubbed.slice(0, 500));
  process.exit(1);
}

process.stdout.write(JSON.stringify(value, null, 2));
