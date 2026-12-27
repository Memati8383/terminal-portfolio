/**
 * Linux boot sequence overlay.
 *
 * Self-contained, dependency-free module. Customize the animation by editing
 * BOOT_LINES / Timing below — the DOM, progress bar and skip logic adapt
 * automatically to however many lines are defined.
 */

export type BootTag = "OK" | "INFO" | "WARN";

export type BootLine = {
  /** Badge type. Omit for a plain, dim kernel-style line. */
  tag?: BootTag;
  /** Message text (plain, not HTML — escaped by the renderer). */
  text: string;
  /** Pause after this line, in ms. Falls back to defaultDelay. */
  delay?: number;
};

export type BootOptions = {
  lines: BootLine[];
  /** Default pause between lines (ms). */
  defaultDelay?: number;
  /** Hold on "SYSTEM READY" before fading out (ms). */
  readyDelay?: number;
  /** Global delay multiplier (0.78 = 22% faster, 1 = as written). */
  speed?: number;
  /** Fade-out duration (ms). Keep in sync with CSS .boot-overlay transition. */
  fadeMs?: number;
  /** sessionStorage key: boot runs once per browser session when set. */
  storageKey?: string;
  /** Force the animation even if a guard says skip (testing / debugging). */
  force?: boolean;
  /** Active UI language for the overlay chrome (log lines stay English). */
  lang?: "tr" | "en";
  /** Called once when the overlay is gone and the site is revealed. */
  onDone?: () => void;
};

export const BOOT_LINES: BootLine[] = [
  // ── Kernel ───────────────────────────────────────────────
  { text: "Linux version 6.8.0-ferit (ferit@terminal) (gcc 13.2.0) #1 SMP PREEMPT_DYNAMIC", delay: 90 },
  { text: "Command line: BOOT_IMAGE=/vmlinuz-6.8.0-ferit root=/dev/nvme0n1p2 ro quiet", delay: 70 },
  { text: "BIOS-e820: [mem 0x0000000000100000-0x000000007fffffff] usable", delay: 55 },
  { text: "BIOS-e820: [mem 0x00000000e0000000-0x00000000efffffff] reserved", delay: 55 },
  { tag: "INFO", text: "ACPI: Early table parsing complete", delay: 60 },
  { tag: "OK", text: "ACPI: PCI Root Bridge [PCI0]", delay: 75 },
  { tag: "INFO", text: "CPU: Intel(R) Core(TM) i7-12700K @ 3.60GHz (12 cores, 20 threads)", delay: 70 },
  { tag: "OK", text: "Memory: 32768MB / 32768MB available", delay: 80 },

  // ── Hardware ─────────────────────────────────────────────
  { tag: "OK", text: "nvme 0000:01:00.0: NVMe 1.4 SSD 1TB (Samsung 980 PRO)", delay: 70 },
  { tag: "OK", text: "pci 0000:00:1f.3: audio controller enabled (Realtek ALC1220)", delay: 60 },
  { tag: "OK", text: "i915 0000:00:02.0: display controller initialized", delay: 70 },
  { tag: "OK", text: "usb 1-1: new high-speed USB device number 2 using xhci_hcd", delay: 60 },
  { tag: "OK", text: "input: AT Translated Set 2 keyboard as /devices/platform/i8042", delay: 60 },
  { tag: "OK", text: "ext4-fs (nvme0n1p2): mounted filesystem with ordered data mode", delay: 80 },

  // ── Network ──────────────────────────────────────────────
  { tag: "INFO", text: "systemd-networkd: configuring interface enp4s0", delay: 70 },
  { tag: "OK", text: "Network Manager: enp4s0 link up (1000 Mbps full duplex)", delay: 90 },
  { tag: "OK", text: "DHCP lease acquired: 192.168.1.42/24", delay: 70 },
  { tag: "OK", text: "DNS resolver configured: 1.1.1.1, 9.9.9.9", delay: 60 },
  { tag: "WARN", text: "telemetry-agent.service: unit not found (expected)", delay: 110 },

  // ── Services ─────────────────────────────────────────────
  { tag: "OK", text: "Started udev Kernel Device Manager", delay: 70 },
  { tag: "OK", text: "Started Journal Service", delay: 60 },
  { tag: "OK", text: "Started OpenSSH Server", delay: 70 },
  { tag: "OK", text: "Started Firewall (nftables)", delay: 60 },
  { tag: "OK", text: "Mounted /boot", delay: 55 },
  { tag: "OK", text: "Mounted /home/ferit", delay: 55 },
  { tag: "OK", text: "Started ferit-terminal-portfolio.service", delay: 80 },

  // ── System ready ─────────────────────────────────────────
  { tag: "OK", text: "Reached target Local File Systems", delay: 60 },
  { tag: "OK", text: "Reached target Network", delay: 60 },
  { tag: "OK", text: "Reached target Graphical Interface", delay: 70 },
  { tag: "INFO", text: "terminal login: ferit", delay: 80 },
  { tag: "OK", text: "SYSTEM READY", delay: 0 },
];

const TAGS: Record<BootTag, { label: string; cls: string }> = {
  OK: { label: "[  OK  ]", cls: "boot-tag-ok" },
  INFO: { label: "[ INFO ]", cls: "boot-tag-info" },
  WARN: { label: "[ WARN ]", cls: "boot-tag-warn" },
};

const escapeHtml = (value: string): string =>
  value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const reducedMotion = () =>
  typeof window.matchMedia === "function" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Conditions under which the boot animation is skipped:
 *  - the user prefers reduced motion,
 *  - `?noboot` is in the URL,
 *  - the animation already ran this browser session.
 */
const shouldRun = (opts: BootOptions): boolean => {
  if (opts.force) return true;
  if (reducedMotion()) return false;
  if (new URLSearchParams(window.location.search).has("noboot")) return false;
  if (opts.storageKey) {
    try {
      if (window.sessionStorage.getItem(opts.storageKey)) return false;
    } catch {
      /* storage blocked: just run it */
    }
  }
  return true;
};

export const runBoot = (opts: BootOptions): void => {
  const {
    lines,
    defaultDelay = 70,
    readyDelay = 600,
    fadeMs = 500,
    speed = 0.78,
    storageKey = "ferit-booted",
    lang = "tr",
  } = opts;
  const L = (tr: string, en: string) => (lang === "tr" ? tr : en);

  const body = document.body;

  if (!shouldRun(opts)) {
    body.classList.remove("pre-boot");
    body.classList.add("site-in");
    opts.onDone?.();
    return;
  }

  body.classList.add("pre-boot");

  const overlay = document.createElement("div");
  overlay.className = "boot-overlay";
  overlay.setAttribute("role", "log");
  overlay.setAttribute("aria-label", L("Sistem açılış günlüğü", "System boot log"));
  overlay.innerHTML = `
    <div class="boot-head">
      <span><span class="accent">TerminalOS</span> 2.0 · GNU/Linux 6.8.0-ferit x86_64</span>
      <span class="boot-head-right">tty1 · 80x25<span class="boot-cursor boot-cursor-right" aria-hidden="true"></span></span>
    </div>
    <div class="boot-main">
      <div class="boot-log" id="boot-log"></div>
      <aside class="boot-side">
        <pre class="boot-brand">╔════════════════════════╗
║  T E R M I N A L  O S  ║
╚════════════════════════╝</pre>
        <div class="boot-spec-row"><span>${L("KULLANICI", "USER")}</span><b>ferit</b></div>
        <div class="boot-spec-row"><span>${L("ÇEKİRDEK", "KERNEL")}</span><b>6.8.0-ferit</b></div>
        <div class="boot-spec-row"><span>${L("MİMARİ", "ARCH")}</span><b>x86_64</b></div>
        <div class="boot-spec-row"><span>${L("TELEMETRİ", "TELEMETRY")}</span><b class="green">0</b></div>
        <div class="boot-spec-row"><span>${L("MOD", "MODE")}</span><b>${L("yerel · açık kaynak", "local · open source")}</b></div>
        <div class="boot-stamp">FERIT // ${L("TERMINAL PORTFOLYO", "TERMINAL PORTFOLIO")}</div>
      </aside>
    </div>
    <div class="boot-foot">
      <div class="boot-bar-row">
        <div class="boot-bar" id="boot-bar" role="progressbar" aria-label="${L("Açılış ilerlemesi", "Boot progress")}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><div class="boot-bar-fill" id="boot-bar-fill"></div></div>
        <span class="boot-pct" id="boot-pct">0%</span>
      </div>
      <div class="boot-bar-meta">
        <span id="boot-stage">initializing kernel...</span>
        <span class="boot-demo">${L("demo boot · gerçek sistem taraması değil", "demo boot · not a real system scan")}</span>
        <span class="boot-skip">${L("atlamak için bir tuşa bas veya tıkla", "press any key or click to skip")}</span>
      </div>
    </div>
  `;
  document.body.appendChild(overlay);

  const log = overlay.querySelector<HTMLDivElement>("#boot-log")!;
  const fill = overlay.querySelector<HTMLDivElement>("#boot-bar-fill")!;
  const bar = overlay.querySelector<HTMLDivElement>("#boot-bar")!;
  const pctEl = overlay.querySelector<HTMLSpanElement>("#boot-pct")!;
  const stageEl = overlay.querySelector<HTMLSpanElement>("#boot-stage")!;

  // Cursor that trails the latest log line (blinks while work is in progress).
  const cursorLine = document.createElement("div");
  cursorLine.className = "boot-line boot-cursor-line";
  cursorLine.innerHTML = `<span class="boot-cursor" aria-hidden="true"></span>`;

  let done = false;
  let skipped = false;

  const setProgress = (ratio: number) => {
    const pct = Math.max(0, Math.min(100, Math.round(ratio * 100)));
    fill.style.width = `${pct}%`;
    pctEl.textContent = `${pct}%`;
    bar.setAttribute("aria-valuenow", String(pct));
  };

  const pushLine = (line: BootLine) => {
    const row = document.createElement("div");
    row.className = "boot-line";
    if (line.tag) {
      const meta = TAGS[line.tag];
      row.innerHTML = `<span class="boot-tag ${meta.cls}">${meta.label}</span> <span class="boot-msg">${escapeHtml(line.text)}</span>`;
    } else {
      row.innerHTML = `<span class="boot-msg-dim">${escapeHtml(line.text)}</span>`;
    }
    log.appendChild(row);
    log.appendChild(cursorLine);
    log.scrollTop = log.scrollHeight;
  };

  const revealSite = () => {
    overlay.classList.add("boot-out");
    window.setTimeout(() => {
      overlay.remove();
      body.classList.remove("pre-boot");
      body.classList.add("site-in");
      opts.onDone?.();
    }, fadeMs);
  };

  const finish = async (natural: boolean) => {
    if (done) return;
    done = true;
    window.removeEventListener("keydown", skipHandler);
    overlay.removeEventListener("pointerdown", skipHandler);

    if (storageKey) {
      try {
        window.sessionStorage.setItem(storageKey, "1");
      } catch {
        /* ignore */
      }
    }

    setProgress(1);
    stageEl.textContent = natural ? "system ready" : "boot skipped";
    if (natural) await sleep(readyDelay);
    revealSite();
  };

  const skipHandler = () => {
    if (done) return;
    skipped = true;
    void finish(false);
  };

  window.addEventListener("keydown", skipHandler);
  overlay.addEventListener("pointerdown", skipHandler);

  const play = async () => {
    const total = lines.length;
    for (let i = 0; i < total; i++) {
      if (done || skipped) return;
      const line = lines[i];
      pushLine(line);
      // Progress tracks how many lines have been emitted.
      setProgress((i + 1) / total);
      if (line.tag === "OK") stageEl.textContent = line.text.toLowerCase();
      else if (line.tag === "INFO") stageEl.textContent = line.text.toLowerCase();
      else if (line.tag === "WARN") stageEl.textContent = line.text.toLowerCase();
      await sleep((line.delay ?? defaultDelay) * speed);
    }
    if (!done && !skipped) await finish(true);
  };

  void play();
};
