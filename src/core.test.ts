import { describe, expect, it } from "vitest";
import { escapeHtml, parseCommand, filterHistory, completeFilePath, completeCdPath } from "./core";
import { PROJECTS, COMMANDS, THEMES, FS_FILES, FORTUNES, FORTUNES_EN, EMAIL } from "./data";

describe("escapeHtml", () => {
  it("escapes all HTML-significant characters", () => {
    expect(escapeHtml(`<img src=x onerror="alert('1')">&`)).toBe(
      "&lt;img src=x onerror=&quot;alert(&#039;1&#039;)&quot;&gt;&amp;"
    );
  });

  it("leaves plain text untouched", () => {
    expect(escapeHtml("merhaba dünya")).toBe("merhaba dünya");
  });
});

describe("parseCommand", () => {
  it("parses command, args and lowercased arg string", () => {
    expect(parseCommand("  PROJECT   Tengri ")).toEqual({
      trimmed: "PROJECT   Tengri",
      command: "project",
      args: ["Tengri"],
      arg: "tengri",
    });
  });

  it("handles empty input safely", () => {
    expect(parseCommand("   ")).toEqual({ trimmed: "", command: "", args: [], arg: "" });
  });
});

describe("filterHistory", () => {
  it("filters case-insensitively and returns newest first", () => {
    const history = ["help", "whoami", "projects", "whois-like"];
    expect(filterHistory(history, "WHO")).toEqual(["whois-like", "whoami"]);
  });

  it("returns all entries reversed for empty query", () => {
    expect(filterHistory(["a", "b"], "")).toEqual(["b", "a"]);
  });
});

describe("completion helpers", () => {
  it("completes file names for filesystem commands", () => {
    expect(completeFilePath("cat hak", Object.keys(FS_FILES))).toBe("cat hakkimda.txt");
    expect(completeFilePath("echo hak", Object.keys(FS_FILES))).toBe("echo hak");
  });

  it("completes cd targets", () => {
    expect(completeCdPath("cd pro", ["projeler", "tengri"])).toBe("cd projeler");
    expect(completeCdPath("cd zzz", ["projeler"])).toBe("cd zzz");
  });
});

describe("data integrity", () => {
  it("has unique project ids and valid https links", () => {
    const ids = PROJECTS.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(PROJECTS.length).toBe(9);
    for (const project of PROJECTS) {
      expect(project.link.startsWith("https://")).toBe(true);
      expect(project.name.length).toBeGreaterThan(0);
    }
  });

  it("has unique commands and includes core ones", () => {
    expect(new Set(COMMANDS).size).toBe(COMMANDS.length);
    for (const cmd of ["help", "projects", "cv", "mail", "reset"]) {
      expect(COMMANDS).toContain(cmd);
    }
  });

  it("exposes all themes including light", () => {
    expect(THEMES).toEqual(["red", "green", "amber", "cyan", "light"]);
  });

  it("ships the hidden file and matching fortune counts", () => {
    expect(FS_FILES[".gizli"]).toContain("FERIT{");
    expect(FORTUNES.length).toBe(FORTUNES_EN.length);
  });

  it("has the contact email configured", () => {
    expect(EMAIL).toBe("akdemirferit608@gmail.com");
  });
});
