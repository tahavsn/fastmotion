/**
 * Generates the skill's API reference from the TypeScript sources, so the docs an agent reads
 * always match the code. Run: pnpm gen:api
 *
 * For every export of @fastmotion/core, @fastmotion/kit and @fastmotion/fonts it writes the
 * doc comment, the signature, and, for components, each prop with its type, default and doc.
 */
import path from "node:path";
import { readFileSync, writeFileSync } from "node:fs";
import ts from "typescript";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const out = path.join(root, "packages/cli/skill/references/api.md");

const modules = [
  { name: "core", title: "Timeline, timing and audio", entry: "packages/core/src/index.ts" },
  { name: "kit", title: "Motion kit", entry: "packages/kit/src/index.ts" },
  { name: "fonts", title: "Fonts (import from \"fastmotion/fonts\")", entry: "packages/fonts/src/index.ts" },
];

const program = ts.createProgram(
  modules.map((m) => path.join(root, m.entry)),
  { jsx: ts.JsxEmit.ReactJSX, strict: true, module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler, target: ts.ScriptTarget.ES2022, skipLibCheck: true, allowImportingTsExtensions: false },
);
const checker = program.getTypeChecker();

const doc = (s: ts.Symbol) => ts.displayPartsToString(s.getDocumentationComment(checker)).trim();
const clean = (t: string) => t.replace(/import\("[^"]+"\)\./g, "").replace(/\s+/g, " ");

/** Default values from a destructured first parameter: ({ a = 1, b = "x" }) => … */
function defaultsOf(decl: ts.Declaration | undefined): Map<string, string> {
  const map = new Map<string, string>();
  const fn = decl && (ts.isFunctionDeclaration(decl) || ts.isArrowFunction(decl) || ts.isFunctionExpression(decl)) ? decl : undefined;
  const p = fn?.parameters[0];
  if (p && ts.isObjectBindingPattern(p.name)) {
    for (const el of p.name.elements) {
      const name = (el.propertyName ?? el.name).getText();
      if (el.initializer) map.set(name, el.initializer.getText().replace(/\s+/g, " "));
    }
  }
  return map;
}

function isComponent(name: string, sig: ts.Signature | undefined): boolean {
  if (!sig || !/^[A-Z]/.test(name)) return false;
  const ret = checker.typeToString(sig.getReturnType());
  return /Element|ReactNode|null/.test(ret);
}

function propsTable(sig: ts.Signature, decl: ts.Declaration | undefined): string[] {
  const param = sig.getParameters()[0];
  if (!param) return [];
  const type = checker.getTypeOfSymbolAtLocation(param, param.valueDeclaration!);
  const defaults = defaultsOf(decl);
  const rows: string[] = [];
  for (const prop of type.getProperties()) {
    const pdecl = prop.valueDeclaration ?? prop.declarations?.[0];
    const optional = (prop.flags & ts.SymbolFlags.Optional) !== 0;
    let t = clean(checker.typeToString(checker.getTypeOfSymbolAtLocation(prop, pdecl ?? param.valueDeclaration!), undefined, ts.TypeFormatFlags.NoTruncation));
    if (optional) t = t.replace(/ \| undefined$/, "");
    const d = defaults.get(prop.name);
    const desc = doc(prop).replace(/\n+/g, " ");
    rows.push(`| \`${prop.name}${optional ? "?" : ""}\` | \`${t.replace(/\|/g, "\\|")}\` | ${d ? `\`${d.replace(/\|/g, "\\|")}\`` : ""} | ${desc} |`);
  }
  return rows.length ? ["| Prop | Type | Default | Description |", "|---|---|---|---|", ...rows] : [];
}

const lines: string[] = [
  "# fastmotion API reference",
  "",
  "Generated from the source by `pnpm gen:api`. Don't edit by hand.",
  "",
  'Import everything from `"fastmotion"` (core and kit), fonts from `"fastmotion/fonts"`.',
  "",
  "`Time` is a number of frames or a string of seconds, like `\"0.4s\"`. Sizes named `size` are fractions of the format's short side (`unit`), so they look the same in 16:9 and 9:16.",
  "",
];

for (const m of modules) {
  const sf = program.getSourceFile(path.join(root, m.entry))!;
  const modSym = checker.getSymbolAtLocation(sf)!;
  lines.push(`## ${m.title}`, "");
  const exports = checker.getExportsOfModule(modSym);
  const byFile = new Map<string, ts.Symbol[]>();
  for (const e of exports) {
    const target = e.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(e) : e;
    const file = target.declarations?.[0]?.getSourceFile().fileName ?? "";
    if (!byFile.has(file)) byFile.set(file, []);
    byFile.get(file)!.push(e);
  }
  for (const [file, syms] of byFile) {
    lines.push(`### ${path.basename(file).replace(/\.tsx?$/, "")}`, "");
    for (const e of syms) {
      const s = e.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(e) : e;
      const decl = s.valueDeclaration ?? s.declarations?.[0];
      if (!decl) continue;
      const name = e.getName();
      const d = doc(s);
      if (s.flags & (ts.SymbolFlags.Interface | ts.SymbolFlags.TypeAlias) && !(s.flags & ts.SymbolFlags.Value)) {
        // Types: list interface members only for small, user-facing ones.
        if (/Props$/.test(name)) continue; // already shown as prop tables
        const t = checker.getDeclaredTypeOfSymbol(s);
        const members = t.getProperties();
        lines.push(`#### type \`${name}\``, "");
        if (d) lines.push(d, "");
        if (members.length && members.length <= 16 && s.flags & ts.SymbolFlags.Interface) {
          lines.push("```ts", `interface ${name} {`);
          for (const p of members) {
            const pd = doc(p).split("\n")[0];
            const pt = clean(checker.typeToString(checker.getTypeOfSymbolAtLocation(p, decl), undefined, ts.TypeFormatFlags.NoTruncation));
            const opt = p.flags & ts.SymbolFlags.Optional ? "?" : "";
            lines.push(`  ${p.name}${opt}: ${pt.replace(/ \| undefined$/, "")};${pd ? ` // ${pd}` : ""}`);
          }
          lines.push("}", "```", "");
        } else if (ts.isTypeAliasDeclaration(decl)) {
          lines.push("```ts", clean(decl.getText()), "```", "");
        }
        continue;
      }
      const type = checker.getTypeOfSymbolAtLocation(s, decl);
      const sig = type.getCallSignatures()[0];
      const fnDecl = ts.isVariableDeclaration(decl) ? (decl.initializer as ts.Declaration | undefined) : decl;
      if (sig && isComponent(name, sig)) {
        lines.push(`#### \`<${name}>\``, "");
        if (d) lines.push(d, "");
        lines.push(...propsTable(sig, fnDecl), "");
      } else if (sig) {
        lines.push(`#### \`${name}()\``, "");
        if (d) lines.push(d, "");
        lines.push("```ts", `${name}${clean(checker.signatureToString(sig, undefined, ts.TypeFormatFlags.NoTruncation | ts.TypeFormatFlags.WriteArrowStyleSignature))}`, "```", "");
      } else {
        lines.push(`#### \`${name}\``, "");
        if (d) lines.push(d, "");
        const t = clean(checker.typeToString(type, undefined, ts.TypeFormatFlags.NoTruncation));
        if (t.length < 400) lines.push("```ts", `${name}: ${t}`, "```", "");
      }
    }
  }
}

const text = lines.join("\n").replace(/\n{3,}/g, "\n\n");
if (process.argv.includes("--check")) {
  // CI / tests: fail when the committed reference is out of date.
  if (readFileSync(out, "utf8") !== text) {
    console.error(`${path.relative(root, out)} is out of date. Run: pnpm gen:api`);
    process.exit(1);
  }
  console.log("api.md is up to date");
} else {
  writeFileSync(out, text);
  console.log(`wrote ${path.relative(root, out)} (${lines.length} lines)`);
}
