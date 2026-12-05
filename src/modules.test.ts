import { describe, expect, it } from "vitest";
import { manText, MAN, MAN_EN } from "./manual";
import { allFiles, grepText, findText } from "./filesystem";
import { COMMANDS } from "./data";

const T = (_tr: string, en: string): string => en;

describe("manual", () => {
  it("has a manual entry for every command and aliases", () => {
    for (const cmd of COMMANDS) {
      if (["about", "me", "cls", "temizle", "sifirla", "sıfırla", "quit", "gecmis", "geçmiş", "?", "nmap", "dil"].includes(cmd)) continue;
      expect(MAN[cmd], `TR man missing: ${cmd}`).toBeTruthy();
      expect(MAN_EN[cmd], `EN man missing: ${cmd}`).toBeTruthy();
    }
  });

  it("returns a usage line for empty input", () => {
    expect(manText("", "en", T)).toContain("usage:");
  });

  it("returns an error for unknown commands without raw HTML", () => {
    const out = manText("<script>x</script>", "en", T);
    expect(out).toContain("no entry");
    expect(out).not.toContain("<script>");
  });

  it("renders known manual entries in both languages", () => {
    expect(manText("theme", "tr", T)).toContain("theme");
    expect(manText("theme", "en", T)).toContain("theme");
  });
});

describe("filesystem helpers", () => {
  it("lists base files and project readmes", () => {
    const files = allFiles();
    expect(files.some(([path]) => path === "~/hakkimda.txt")).toBe(true);
    expect(files.some(([path]) => path === "~/projeler/tengri/README.md")).toBe(true);
  });

  it("grep finds matches and escapes query", () => {
    const hit = grepText("tengri", T);
    expect(hit).toContain("README.md");
    const miss = grepText("<x>", T);
    expect(miss).toContain("no matches");
    expect(miss).not.toContain("<x>");
  });

  it("find matches paths case-insensitively", () => {
    expect(findText("TENGRI", T)).toContain("~/projeler/tengri/README.md");
    expect(findText("zzz-nope", T)).toContain("no results");
  });
});
