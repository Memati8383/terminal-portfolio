/** Small pure helpers shared by the terminal UI. Kept dependency-free for unit tests. */

export const escapeHtml = (value: string): string =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");

export type ParsedCommand = {
  trimmed: string;
  command: string;
  args: string[];
  /** args joined with spaces, lowercased — the form most commands consume. */
  arg: string;
};

export const parseCommand = (raw: string): ParsedCommand => {
  const trimmed = raw.trim();
  const parts = trimmed.split(/\s+/);
  const command = (parts[0] ?? "").toLowerCase();
  const args = parts.slice(1);
  return { trimmed, command, args, arg: args.join(" ").toLowerCase() };
};

/** Reverse-chronological history filter used by Ctrl+R. */
export const filterHistory = (history: string[], query: string): string[] => {
  const needle = query.toLowerCase();
  return history.filter((entry) => entry.toLowerCase().includes(needle)).reverse();
};

const FILESYSTEM_COMMANDS = ["cat", "head", "tail", "wc"] as const;

/** Completes the filename argument of cat/head/tail/wc against available files. */
export const completeFilePath = (input: string, files: string[]): string => {
  const lower = input.toLowerCase();
  for (const cmd of FILESYSTEM_COMMANDS) {
    if (lower.startsWith(`${cmd} `)) {
      const prefix = lower.slice(cmd.length + 1);
      const match = files.find((file) => file.startsWith(prefix));
      return match ? `${cmd} ${match}` : input;
    }
  }
  return input;
};

/** Completes the directory argument of cd against known directories and projects. */
export const completeCdPath = (input: string, names: string[]): string => {
  if (!input.toLowerCase().startsWith("cd ")) return input;
  const prefix = input.toLowerCase().slice(3);
  const match = names.find((name) => name.startsWith(prefix));
  return match ? `cd ${match}` : input;
};
