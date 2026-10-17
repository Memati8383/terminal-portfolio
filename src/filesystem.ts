import { PROJECTS, FS_FILES } from "./data";
import { escapeHtml } from "./core";

export type Tr = (tr: string, en: string) => string;

export const allFiles = (): Array<[string, string]> => {
  const out: Array<[string, string]> = Object.entries(FS_FILES).map(([k, v]) => [`~/${k}`, v]);
  for (const p of PROJECTS) {
    out.push([
      `~/projeler/${p.id}/README.md`,
      `${p.name} — ${p.category}\n${p.desc}\nStack: ${p.stack}\nRepo: ${p.link}`,
    ]);
  }
  return out;
};

export const grepText = (query: string, T: Tr): string => {
  if (!query) return `<span class="accent">${T("kullanım", "usage")}:</span> grep &lt;${T("metin", "text")}&gt;`;
  const q = query.toLowerCase();
  const results: string[] = [];
  for (const [path, content] of allFiles()) {
    content.split("\n").forEach((line, i) => {
      if (line.toLowerCase().includes(q)) {
        results.push(`<span class="cyan">${escapeHtml(path)}:${i + 1}</span>  ${escapeHtml(line)}`);
      }
    });
  }
  if (!results.length) {
    return `<span class="dim">${T(`"${escapeHtml(query)}" için eşleşme yok.`, `no matches for "${escapeHtml(query)}".`)}</span>`;
  }
  return `<span class="accent">${results.length} ${T("eşleşme", "matches")}</span>\n${results.join("\n")}`;
};

export const findText = (query: string, T: Tr): string => {
  const q = (query || "").toLowerCase();
  const hits = [
    ...Object.keys(FS_FILES).map((f) => `~/${f}`),
    ...PROJECTS.map((p) => `~/projeler/${p.id}/README.md`),
  ].filter((path) => path.toLowerCase().includes(q));
  return hits.length
    ? hits.map((h) => `<span class="cyan">${escapeHtml(h)}</span>`).join("\n")
    : `<span class="dim">${T("sonuç yok.", "no results.")}</span>`;
};
