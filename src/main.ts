/**
 * Terminal runtime: state, transcript rendering, command dispatch and input.
 * Pure helpers live in core.ts, static content in data.ts, boot in boot.ts.
 */
import "./style.css";
import { runBoot, BOOT_LINES } from "./boot";
import { accessibleDocument } from "./accessible";
import { manText } from "./manual";
import { grepText, findText } from "./filesystem";
import { runSnake, isSnakeRunning } from "./snake";
import { escapeHtml, parseCommand, filterHistory, completeFilePath, completeCdPath } from "./core";
import {
  PROJECTS,
  EMAIL,
  COMMANDS,
  THEMES,
  FS_FILES,
  FORTUNES,
  FORTUNES_EN,
  type Theme,
} from "./data";

const app = document.querySelector<HTMLDivElement>("#app")!;
const matrixCanvas = document.querySelector<HTMLCanvasElement>("#matrix")!;

app.innerHTML = `
  <main class="terminal" role="main" aria-label="Ferit terminal portfolyosu">
    <h1 class="sr-only">Ferit — Güvenlik Mimarı &amp; Sistem Geliştirici portfolyosu</h1>
    <header class="titlebar">
      <div class="dots">
        <span class="dot red"></span>
        <span class="dot amber"></span>
        <span class="dot green"></span>
      </div>
      <div class="titlebar-title">ferit@terminal: ~/portfolio — zsh</div>
      <div class="titlebar-spacer"></div>
      <span class="titlebar-tag">v3.0</span>
      <button class="tb-btn" data-toggle="lang" id="lang-btn">EN</button>
      <button class="tb-btn" data-toggle="matrix">MATRIX</button>
      <button class="tb-btn" data-toggle="crt">CRT</button>
      <button class="tb-btn" data-toggle="theme" id="theme-btn">TEMA</button>
    </header>
    <div class="term-body" id="term-body" role="region" aria-label="Terminal çıktısı"></div>
    <div id="sr-status" class="sr-only" aria-live="polite"></div>
    <div id="sr-doc" class="sr-only"></div>
    <div class="search-preview" id="search-preview" hidden></div>
    <div class="input-line">
      <span class="prompt">ferit@terminal<span class="caret">:</span><span class="path" id="prompt-path">~</span>$</span>
      <input id="cmd-input" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Komut satırı" placeholder="komut yaz... (help)" />
    </div>
    <nav class="quickbar" aria-label="Hızlı komutlar">
      <button class="chip" data-cmd="help">help</button>
      <button class="chip" data-cmd="whoami">whoami</button>
      <button class="chip" data-cmd="projects">projects</button>
      <button class="chip" data-cmd="skills">skills</button>
      <button class="chip" data-cmd="career">career</button>
      <button class="chip" data-cmd="contact">contact</button>
      <button class="chip" data-cmd="scan">scan</button>
      <button class="chip" data-cmd="snake">snake</button>
      <button class="chip" data-cmd="matrix">matrix</button>
    </nav>
    <div class="hintbar" id="hintbar"><span><b>Tab</b> tamamla</span><span><b>↑↓</b> geçmiş</span><span><b>Ctrl+R</b> ara</span><span><b>Ctrl+L</b> temizle</span><span><b>Ctrl+C</b> iptal</span></div>
    <footer class="statusbar">
      <div class="left">
        <span id="status-online"><span class="blink-dot">●</span> ÇEVRİMİÇİ</span>
        <span id="status-mode">TEMA: RED</span>
        <span id="status-sound">SES: KAPALI</span>
        <span id="status-update">SÜRÜM: v3.0</span>
      </div>
      <div id="clock">--:--:--</div>
    </footer>
  </main>
`;

const body = document.getElementById("term-body") as HTMLDivElement;
const srStatusEl = document.getElementById("sr-status") as HTMLDivElement;
const srDocEl = document.getElementById("sr-doc") as HTMLDivElement;
const input = document.getElementById("cmd-input") as HTMLInputElement;
const announce = (text: string) => {
  srStatusEl.textContent = text;
};
const clockEl = document.getElementById("clock") as HTMLDivElement;
const modeEl = document.getElementById("status-mode") as HTMLDivElement;
const soundEl = document.getElementById("status-sound") as HTMLDivElement;

const commandHistory: string[] = [];
let historyIndex = 0;
let booting = true;
let busy = false;
let soundOn = false;
let audioCtx: AudioContext | null = null;
let currentTheme: Theme = "red";
type Lang = "tr" | "en";
let lang: Lang = "tr";
let cwd = "~";
let searchMode = false;
let searchIndex = 0;
let searchResults: string[] = [];

const safeGet = (key: string): string | null => {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
};

const safeSet = (key: string, value: string): void => {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    /* storage blocked (sandbox / private mode): continue without saving */
  }
};

const savedLang = safeGet("ferit-lang");
if (savedLang === "en" || savedLang === "tr") {
  lang = savedLang;
} else if (typeof navigator !== "undefined") {
  // First visit: Turkish browsers get TR, everyone else gets EN.
  lang = navigator.language.toLowerCase().startsWith("tr") ? "tr" : "en";
}

const T = (tr: string, en: string) => (lang === "tr" ? tr : en);

const statusOnlineEl = document.getElementById("status-online") as HTMLSpanElement;
const statusUpdateEl = document.getElementById("status-update") as HTMLSpanElement;
const hintbarEl = document.getElementById("hintbar") as HTMLDivElement;
const langBtn = document.getElementById("lang-btn") as HTMLButtonElement;
const themeBtn = document.getElementById("theme-btn") as HTMLButtonElement;

const refreshChrome = () => {
  document.documentElement.lang = lang;
  langBtn.textContent = lang === "tr" ? "EN" : "TR";
  statusOnlineEl.innerHTML = `<span class="blink-dot">●</span> ${T("ÇEVRİMİÇİ", "ONLINE")}`;
  modeEl.textContent = T("TEMA", "THEME") + `: ${currentTheme.toUpperCase()}`;
  soundEl.textContent = T("SES", "SOUND") + `: ${T(soundOn ? "AÇIK" : "KAPALI", soundOn ? "ON" : "OFF")}`;
  statusUpdateEl.textContent = T("SÜRÜM: v3.0", "VERSION: v3.0");
  themeBtn.textContent = T("TEMA", "THEME");
  hintbarEl.innerHTML = T(
    `<span><b>Tab</b> tamamla</span><span><b>↑↓</b> geçmiş</span><span><b>Ctrl+R</b> ara</span><span><b>Ctrl+L</b> temizle</span><span><b>Ctrl+C</b> iptal</span>`,
    `<span><b>Tab</b> complete</span><span><b>↑↓</b> history</span><span><b>Ctrl+R</b> search</span><span><b>Ctrl+L</b> clear</span><span><b>Ctrl+C</b> cancel</span>`
  );
  input.placeholder = searchMode
    ? T("geçmişte ara...", "search history...")
    : T("komut yaz... (help)", "type a command... (help)");
  if (searchMode) renderSearchPreview();
  input.setAttribute("aria-label", T("Komut satırı", "Command line"));
  document.querySelector(".terminal")?.setAttribute("aria-label", T("Ferit terminal portfolyosu", "Ferit terminal portfolio"));
  document.querySelector("#term-body")?.setAttribute("aria-label", T("Terminal çıktısı", "Terminal output"));
  document.querySelector(".quickbar")?.setAttribute("aria-label", T("Hızlı komutlar", "Quick commands"));
  langBtn.setAttribute("aria-label", T("Dili İngilizceye çevir", "Switch language to Turkish"));
  themeBtn.setAttribute("aria-label", T("Temayı değiştir", "Change theme"));
  srDocEl.innerHTML = accessibleDocument(lang);

  // Keep page metadata in sync with the active language.
  document.title = T("ferit@terminal:~$ portfolio", "ferit@terminal:~$ portfolio");
  const setMeta = (selector: string, attr: string, value: string) => {
    document.querySelector(selector)?.setAttribute(attr, value);
  };
  setMeta(
    'meta[name="description"]',
    "content",
    T(
      "Ferit — güvenlik mimarı ve sistem geliştirici. Terminal portfolyosu: projeler, yetenekler, deneyim ve iletişim.",
      "Ferit — security architect and systems developer. Terminal portfolio: projects, skills, experience and contact."
    )
  );
  setMeta('meta[property="og:title"]', "content", T("Ferit — Terminal Portfolyo", "Ferit — Terminal Portfolio"));
  setMeta(
    'meta[property="og:description"]',
    "content",
    T(
      "Güvenlik mimarı & sistem geliştirici. Terminalden projeleri keşfet.",
      "Security architect & systems developer. Explore projects from the terminal."
    )
  );
  setMeta('meta[name="twitter:title"]', "content", T("Ferit — Terminal Portfolyo", "Ferit — Terminal Portfolio"));
};

const savedHistory = safeGet("ferit-history");
if (savedHistory) {
  try {
    const parsed = JSON.parse(savedHistory);
    if (Array.isArray(parsed)) commandHistory.push(...parsed.filter((x) => typeof x === "string").slice(-100));
  } catch {
    /* corrupted history JSON: start with an empty history */
  }
}
historyIndex = commandHistory.length;

const searchPreviewEl = document.getElementById("search-preview") as HTMLDivElement;

const setSearchMode = (on: boolean) => {
  searchMode = on;
  searchPreviewEl.hidden = !on;
  input.placeholder = on ? T("geçmişte ara...", "search history...") : T("komut yaz... (help)", "type a command... (help)");
  if (!on) {
    searchPreviewEl.textContent = "";
  }
};

// Single source for the Ctrl+R preview line so wording stays in one place across query, arrows and language switches.
const renderSearchPreview = () => {
  if (!searchMode) return;
  const label = T("ara", "search");
  searchPreviewEl.textContent = searchResults.length
    ? `${label}: ${searchResults[searchIndex] ?? searchResults[0]}`
    : T("geçmişte eşleşme yok", "no match in history");
};

const scrollToBottom = () => {
  body.scrollTop = body.scrollHeight;
};

// Transcript of everything on screen so a language switch can repaint live text.
type Block = { el: HTMLDivElement; render?: () => string };
const transcript: Block[] = [];

// Long blocks (help, projects) must start at their top; short ones pin to the bottom.
const revealBlock = (div: HTMLDivElement) => {
  if (div.offsetHeight > body.clientHeight * 0.85) {
    const top = div.getBoundingClientRect().top - body.getBoundingClientRect().top + body.scrollTop;
    body.scrollTop = Math.max(0, top - 6);
  } else {
    body.scrollTop = body.scrollHeight;
  }
};

const addOutput = (html: string, className = "output-block") => {
  const div = document.createElement("div");
  div.className = className;
  div.innerHTML = html;
  body.appendChild(div);
  transcript.push({ el: div });
  revealBlock(div);
  return div;
};

// Same as addOutput, but the block repaints itself when the language changes.
const addLive = (render: () => string, className = "output-block") => {
  const div = document.createElement("div");
  div.className = className;
  div.innerHTML = render();
  body.appendChild(div);
  transcript.push({ el: div, render });
  revealBlock(div);
  return div;
};

const addLine = (html: string, className = "cmd-line") => {
  const div = document.createElement("div");
  div.className = className;
  div.innerHTML = html;
  body.appendChild(div);
  transcript.push({ el: div });
  scrollToBottom();
  return div;
};

const repaintLive = () => {
  if (busy || isSnakeRunning()) return;
  for (const block of transcript) {
    if (block.render) block.el.innerHTML = block.render();
  }
  scrollToBottom();
};

const clearScreen = () => {
  body.innerHTML = "";
  transcript.length = 0;
};

const promptHtml = (cmd: string) =>
  `<span class="prompt">ferit@terminal<span class="caret">:</span><span class="path">${escapeHtml(cwd)}</span>$</span> ${escapeHtml(cmd)}`;

const cmdButton = (cmd: string, label?: string) =>
  `<button class="cmd-link" data-run="${escapeHtml(cmd)}">${escapeHtml(label ?? cmd)}</button>`;

const setCwd = (next: string) => {
  cwd = next;
  const el = document.getElementById("prompt-path");
  if (el) el.textContent = cwd;
};

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const banner = () => `
<div class="banner">
 ███████╗███████╗██████╗ ██╗████████╗<br>
 ██╔════╝██╔════╝██╔══██╗██║╚══██╔══╝<br>
 █████╗  █████╗  ██████╔╝██║   ██║<br>
 ██╔══╝  ██╔══╝  ██╔══██╗██║   ██║<br>
 ██║     ███████╗██║  ██║██║   ██║<br>
 ╚═╝     ╚══════╝╚═╝  ╚═╝╚═╝   ╚═╝
</div>
<div class="dim">${T("sistem geliştirici · güvenlik mimarı · açık kaynak", "systems developer · security architect · open source")}</div>
`;

const helpText = () => T(
`<span class="accent">KOMUTLAR</span> <span class="dim">— tıklanabilir; man &lt;komut&gt; ile detay</span>

<span class="dim">── keşif ──────────────────────────────────</span>
  ${cmdButton("help")}            Bu menü
  ${cmdButton("whoami")}          Kısa kimlik kartı
  ${cmdButton("about")}           Detaylı biyografi
  ${cmdButton("neofetch")}        Sistem / kişi özeti
  ${cmdButton("stats")}           Sayısal profil
  ${cmdButton("skills")}          Teknoloji yığını
  ${cmdButton("career")}          Kariyer çizgisi
  ${cmdButton("contact")}         İletişim
  ${cmdButton("mail")}            E-posta adresi
  ${cmdButton("cv")}              Özgeçmiş özeti
  ${cmdButton("social")}          Sosyal bağlantılar
  ${cmdButton("github")}          GitHub profili

<span class="dim">── projeler ───────────────────────────────</span>
  ${cmdButton("projects")}        Tüm projeler
  ${cmdButton("project tengri")}    Proje detayı (ör. project tengri)
  ${cmdButton("open tengri")}       Projeyi tarayıcıda aç

<span class="dim">── dosya sistemi ──────────────────────────</span>
  ${cmdButton("tree")}            Dosya ağacı
  ${cmdButton("ls")}              Bulunduğun dizini listele
  ${cmdButton("cd projeler")}       Dizine gir (cd .. ile çık)
  ${cmdButton("cat .gizli")}     Dosya oku (ör. cat .gizli)
  ${cmdButton("grep güvenlik")}    Dosyalarda metin ara
  ${cmdButton("find tengri")}       Dosya / proje bul

<span class="dim">── araçlar &amp; efektler ─────────────────────</span>
  ${cmdButton("theme red")}   red | green | amber | cyan
  ${cmdButton("matrix")}          Matrix yağmuru
  ${cmdButton("crt")}             CRT tarama efekti
  ${cmdButton("sound")}           Tuş sesi aç / kapat
  ${cmdButton("scan")}            Demo port taraması
  ${cmdButton("hack")}            Sinematik hacker modu
  ${cmdButton("snake")}           Terminalde yılan oyunu

<span class="dim">── diğer ───────────────────────────────────</span>
  ${cmdButton("lang en")}         Switch language (TR / EN)
  ${cmdButton("man theme")}          Komut kılavuzu
  ${cmdButton("banner")}          ASCII logo
  ${cmdButton("fortune")}         Rastgele söz
  ${cmdButton("date")}            Tarih / saat
  ${cmdButton("history")}         Komut geçmişi
  ${cmdButton("clear")}           Ekranı temizle
  ${cmdButton("reset")}           Ayarları sıfırla (tema, dil, geçmiş)
  ${cmdButton("sudo")}            Dene bakalım
  ${cmdButton("exit")}            Çıkış (şaka)

<span class="dim">Tab: tamamla · ↑↓: geçmiş · Ctrl+R: ters arama · Ctrl+L: temizle</span>`,
`<span class="accent">COMMANDS</span> <span class="dim">— clickable; use man &lt;command&gt; for details</span>

<span class="dim">── explore ────────────────────────────────</span>
  ${cmdButton("help")}            This menu
  ${cmdButton("whoami")}          Short identity card
  ${cmdButton("about")}           Full biography
  ${cmdButton("neofetch")}        System / person summary
  ${cmdButton("stats")}           Numeric profile
  ${cmdButton("skills")}          Tech stack
  ${cmdButton("career")}          Career timeline
  ${cmdButton("contact")}         Contact info
  ${cmdButton("mail")}            Email address
  ${cmdButton("cv")}              CV summary
  ${cmdButton("social")}          Social links
  ${cmdButton("github")}          GitHub profile

<span class="dim">── projects ───────────────────────────────</span>
  ${cmdButton("projects")}        All projects
  ${cmdButton("project tengri")}    Project detail (e.g. project tengri)
  ${cmdButton("open tengri")}       Open project in browser

<span class="dim">── filesystem ─────────────────────────────</span>
  ${cmdButton("tree")}            File tree
  ${cmdButton("ls")}              List current directory
  ${cmdButton("cd projeler")}       Change directory (cd .. to go back)
  ${cmdButton("cat .gizli")}     Read a file (e.g. cat .gizli)
  ${cmdButton("grep güvenlik")}    Search text in files
  ${cmdButton("find tengri")}       Find file / project

<span class="dim">── tools &amp; effects ───────────────────────</span>
  ${cmdButton("theme red")}   red | green | amber | cyan
  ${cmdButton("matrix")}          Matrix rain
  ${cmdButton("crt")}             CRT scanline effect
  ${cmdButton("sound")}           Toggle key sounds
  ${cmdButton("scan")}            Demo port scan
  ${cmdButton("hack")}            Cinematic hacker mode
  ${cmdButton("snake")}           Snake game in terminal

<span class="dim">── other ──────────────────────────────────</span>
  ${cmdButton("lang tr")}         Dil değiştir (TR / EN)
  ${cmdButton("man theme")}          Command manual
  ${cmdButton("banner")}          ASCII logo
  ${cmdButton("fortune")}         Random quote
  ${cmdButton("date")}            Date / time
  ${cmdButton("history")}         Command history
  ${cmdButton("clear")}           Clear screen
  ${cmdButton("reset")}           Reset settings (theme, language, history)
  ${cmdButton("sudo")}            Try it
  ${cmdButton("exit")}            Exit (joke)

<span class="dim">Tab: complete · ↑↓: history · Ctrl+R: reverse search · Ctrl+L: clear</span>`
);
const whoamiText = () => T(
`<span class="accent">FERİT</span>
<span class="dim">────────────────────────────────────────</span>
<span class="table-row"><span class="table-key">rol</span><span>Güvenlik Mimarı &amp; Sistem Geliştirici</span></span>
<span class="table-row"><span class="table-key">odak</span><span>Siber güvenlik · otomasyon · sistem programlama</span></span>
<span class="table-row"><span class="table-key">diller</span><span>Python · C++ · Rust · Kotlin · C# · TypeScript</span></span>
<span class="table-row"><span class="table-key">platform</span><span>Windows · Android · Linux · Web</span></span>
<span class="table-row"><span class="table-key">ilke</span><span>Yerel öncelikli, açık kaynak, sıfır telemetri</span></span>
<span class="table-row"><span class="table-key">e-posta</span><span><a class="link" href="mailto:${EMAIL}">${EMAIL}</a></span></span>
<span class="table-row"><span class="table-key">github</span><span><a class="link" href="https://github.com/Memati8383" target="_blank" rel="noreferrer">github.com/Memati8383</a></span></span>`,
`<span class="accent">FERİT</span>
<span class="dim">────────────────────────────────────────</span>
<span class="table-row"><span class="table-key">role</span><span>Security Architect &amp; Systems Developer</span></span>
<span class="table-row"><span class="table-key">focus</span><span>Cybersecurity · automation · systems programming</span></span>
<span class="table-row"><span class="table-key">languages</span><span>Python · C++ · Rust · Kotlin · C# · TypeScript</span></span>
<span class="table-row"><span class="table-key">platforms</span><span>Windows · Android · Linux · Web</span></span>
<span class="table-row"><span class="table-key">principle</span><span>Local-first, open source, zero telemetry</span></span>
<span class="table-row"><span class="table-key">email</span><span><a class="link" href="mailto:${EMAIL}">${EMAIL}</a></span></span>
<span class="table-row"><span class="table-key">github</span><span><a class="link" href="https://github.com/Memati8383" target="_blank" rel="noreferrer">github.com/Memati8383</a></span></span>`
);

const aboutText = () => T(
`<span class="accent">HAKKIMDA</span>

Siber güvenlik, otomasyon ve sistem programlama kesişiminde açık kaynak araçlar geliştiriyorum.
Windows'un alt seviye sistemlerinden Android servislerine, masaüstü ve web arayüzlerine kadar
uçtan uca çalışıyorum.

<span class="dim">"Okunur kod, çalışan çıktı, sıfır telemetri."</span>

Şu anda yerel yapay zekâ, gömülü sistemler ve üretken araçlara odaklanıyorum:
kadraj video stüdyosu, turkish-mcu-assistant, nirengi açık veri haritası ve
büyüyen çevrimdışı uygulama koleksiyonu.`,
`<span class="accent">ABOUT</span>

I build open-source tools at the intersection of cybersecurity, automation and
systems programming. From low-level Windows internals and Android services to
polished desktop and web interfaces — end to end.

<span class="dim">"Readable code, working output, zero telemetry."</span>

Currently focused on local AI, embedded systems and creative tooling:
kadraj video studio, turkish-mcu-assistant, the nirengi open-data map and a
growing collection of offline-first applications.`
);

const projectsText = () => {
  const rows = PROJECTS.map(
    (p, index) => `
    <div class="project-card" role="listitem">
      <div class="project-title">[${String(index + 1).padStart(2, "0")}] ${p.name}</div>
      <div class="dim">${T(p.category, p.categoryEn)}</div>
      <div class="cyan">${p.stack}</div>
      <div>${T(p.desc, p.descEn)}</div>
      <div class="dim">${T("komut", "command")}: <span class="amber">project ${p.id}</span> · <a class="link" href="${p.link}" target="_blank" rel="noreferrer">${T("kaynak kod", "source code")} →</a>${p.demo ? ` · <a class="link" href="${p.demo}" target="_blank" rel="noreferrer">${T("canlı demo", "live demo")} →</a>` : ""}</div>
    </div>`
  ).join("");
  return `<span class="accent">${T("PROJELER", "PROJECTS")} (${PROJECTS.length})</span><div role="list" aria-label="${T("Projeler", "Projects")}">${rows}</div>`;
};

const projectText = (slug: string) => {
  const project = PROJECTS.find((p) => p.id === slug.toLowerCase());
  if (!project) {
    return `<span class="accent">${T("hata:", "error:")}</span> "${escapeHtml(slug)}" ${T("bulunamadı.", "not found.")} <span class="dim">project &lt;${T("ad", "name")}&gt; — ${T("örnek:", "example:")} project tengri</span>`;
  }
  return `
    <span class="accent">${project.name}</span>
    <span class="dim">────────────────────────────────────────</span>
    <span class="table-row"><span class="table-key">${T("kategori", "category")}</span><span>${T(project.category, project.categoryEn)}</span></span>
    <span class="table-row"><span class="table-key">stack</span><span>${project.stack}</span></span>
    <span class="table-row"><span class="table-key">${T("açıklama", "description")}</span><span>${T(project.desc, project.descEn)}</span></span>
    <span class="table-row"><span class="table-key">${T("kaynak", "source")}</span><span><a class="link" href="${project.link}" target="_blank" rel="noreferrer">${T("kaynak kod", "source code")} →</a> <span class="dim">${project.link}</span></span></span>
    ${project.demo ? `<span class="table-row"><span class="table-key">${T("canlı demo", "live demo")}</span><span><a class="link" href="${project.demo}" target="_blank" rel="noreferrer">${T("demoyu aç", "open demo")} →</a> <span class="dim">${project.demo}</span></span></span>` : ""}
  `;
};

const skillsText = () => {
  const groups: Array<[string, string, string, string, string, string]> = [
    ["Sistem & Masaüstü", "Systems & Desktop", "C++17, Rust, Win32, DirectX 11, Dear ImGui, Slint, .NET 8", "C++17, Rust, Win32, DirectX 11, Dear ImGui, Slint, .NET 8", "██████████", "90%"],
    ["Güvenlik & Ağ", "Security & Network", "Python, OSINT, recon, proxy, ağ protokolleri, güvenlik araçları", "Python, OSINT, recon, proxy, network protocols, security tooling", "█████████░", "85%"],
    ["Mobil", "Mobile", "Kotlin, Android, Jetpack Compose, Material 3, SQLite, IME", "Kotlin, Android, Jetpack Compose, Material 3, SQLite, IME", "████████░░", "80%"],
    ["Web & Ürün", "Web & Product", "TypeScript, React, Tauri 2, Remotion, FastAPI, Supabase, Three.js", "TypeScript, React, Tauri 2, Remotion, FastAPI, Supabase, Three.js", "████████░░", "80%"],
    ["Gömülü & AI", "Embedded & AI", "C, Arduino, ESP32/ESP8266, int8 model, RAG, Gemini", "C, Arduino, ESP32/ESP8266, int8 model, RAG, Gemini", "███████░░░", "70%"],
  ];
  return `<span class="accent">${T("YETENEKLER", "SKILLS")}</span>${groups
    .map(
      ([nameTr, nameEn, descTr, descEn, bar, pct]) => `
    <div class="project-card">
      <div class="project-title">${T(nameTr, nameEn)} <span class="dim">${pct}</span></div>
      <div class="bar">${bar}</div>
      <div>${T(descTr, descEn)}</div>
    </div>`
    )
    .join("")}`;
};

const careerText = () => T(
`<span class="accent">KARİYER &amp; DENEYİM</span>

<span class="cyan">2023 — Bağımsız Geliştirici · Açık Kaynak &amp; Serbest</span>
Masaüstü otomasyon ve web araçlarıyla başladım. İlk açık kaynak araçları yayınladım;
yerel öncelikli ve sıfır telemetri odaklı çalışma tarzını oturttum.

<span class="cyan">2024 — Sistem &amp; Güvenlik Araçları · Açık Kaynak</span>
Windows ve Android ürün hattını kurdum: Tengri, argus, HackKeys, erlik ve ProxyScraper —
C++17, Rust, Kotlin ve Python ile yerel arayüzlü, harici çalışma zamanı gerektirmeyen projeler.

<span class="cyan">ŞİMDİ — Yerel Ürünler · Açık Kaynak</span>
Yerel yapay zekâ, gömülü sistemler ve üretken araçlara odaklandım:
kadraj video stüdyosu, turkish-mcu-assistant, nirengi açık veri haritası ve
büyüyen çevrimdışı uygulama koleksiyonu.`,
`<span class="accent">CAREER &amp; EXPERIENCE</span>

<span class="cyan">2023 — Independent Developer · Open Source &amp; Freelance</span>
Started with desktop automation and web utilities. Shipped the first open-source tools and
established a local-first, zero-telemetry engineering style.

<span class="cyan">2024 — Systems &amp; Security Tooling · Open Source</span>
Built the Windows and Android lineup: Tengri, argus, HackKeys, erlik and ProxyScraper —
native interfaces with no external runtimes, written in C++17, Rust, Kotlin and Python.

<span class="cyan">NOW — Local-First Products · Open Source</span>
Focused on local AI, embedded systems and creative tooling:
kadraj video studio, turkish-mcu-assistant, the nirengi open-data map and a
growing collection of offline-first applications.`
);

const mailText = () => T(
`<span class="accent">E-POSTA</span>

<a class="link" href="mailto:${EMAIL}">${EMAIL}</a>

<span class="dim">Posta istemcin açılıyor olmalı. Açılmadıysa adresi kopyalayabilirsin.</span>`,
`<span class="accent">EMAIL</span>

<a class="link" href="mailto:${EMAIL}">${EMAIL}</a>

<span class="dim">Your mail client should open. If not, copy the address.</span>`
);

const cvText = () => T(
`<span class="accent">ÖZGEÇMİŞ</span>
<span class="dim">────────────────────────────────────────</span>
<span class="table-row"><span class="table-key">ad</span><span>Ferit Akdemir</span></span>
<span class="table-row"><span class="table-key">rol</span><span>Güvenlik Mimarı &amp; Sistem Geliştirici</span></span>
<span class="table-row"><span class="table-key">iletişim</span><span><a class="link" href="mailto:${EMAIL}">${EMAIL}</a></span></span>
<span class="table-row"><span class="table-key">github</span><span><a class="link" href="https://github.com/Memati8383" target="_blank" rel="noreferrer">github.com/Memati8383</a></span></span>
<span class="table-row"><span class="table-key">konum</span><span>İstanbul, Türkiye</span></span>
<span class="table-row"><span class="table-key">diller</span><span>Python · C++ · Rust · Kotlin · C# · TypeScript</span></span>
<span class="table-row"><span class="table-key">uzmanlık</span><span>Sistem programlama · siber güvenlik · otomasyon · masaüstü &amp; mobil</span></span>

<span class="accent">DENEYİM</span>
<span class="cyan">2023 — Bağımsız Geliştirici · Açık Kaynak</span>
Masaüstü otomasyon ve web araçları; ilk açık kaynak sürümler.
<span class="cyan">2024 — Sistem &amp; Güvenlik Araçları</span>
Tengri, argus, HackKeys, erlik, ProxyScraper.
<span class="cyan">ŞİMDİ — Yerel Ürünler</span>
kadraj, turkish-mcu-assistant, nirengi.

<span class="accent">ÖNE ÇIKAN PROJELER</span>
${PROJECTS.map((p) => `  ${p.name} — ${T(p.category, p.categoryEn)}`).join("\n")}

<span class="dim">Tam CV: <a class="link" href="./cv.html" target="_blank" rel="noreferrer">cv.html</a> · <a class="link" href="./cv-en.html" target="_blank" rel="noreferrer">cv-en.html</a> — yazdırılabilir sayfa.</span>`,
`<span class="accent">CV</span>
<span class="dim">────────────────────────────────────────</span>
<span class="table-row"><span class="table-key">name</span><span>Ferit Akdemir</span></span>
<span class="table-row"><span class="table-key">role</span><span>Security Architect &amp; Systems Developer</span></span>
<span class="table-row"><span class="table-key">contact</span><span><a class="link" href="mailto:${EMAIL}">${EMAIL}</a></span></span>
<span class="table-row"><span class="table-key">github</span><span><a class="link" href="https://github.com/Memati8383" target="_blank" rel="noreferrer">github.com/Memati8383</a></span></span>
<span class="table-row"><span class="table-key">location</span><span>Istanbul, Türkiye</span></span>
<span class="table-row"><span class="table-key">languages</span><span>Python · C++ · Rust · Kotlin · C# · TypeScript</span></span>
<span class="table-row"><span class="table-key">expertise</span><span>Systems programming · cybersecurity · automation · desktop &amp; mobile</span></span>

<span class="accent">EXPERIENCE</span>
<span class="cyan">2023 — Independent Developer · Open Source</span>
Desktop automation and web utilities; first open-source releases.
<span class="cyan">2024 — Systems &amp; Security Tooling</span>
Tengri, argus, HackKeys, erlik, ProxyScraper.
<span class="cyan">NOW — Local-First Products</span>
kadraj, turkish-mcu-assistant, nirengi.

<span class="accent">FEATURED PROJECTS</span>
${PROJECTS.map((p) => `  ${p.name} — ${T(p.category, p.categoryEn)}`).join("\n")}

<span class="dim">Full CV: <a class="link" href="./cv-en.html" target="_blank" rel="noreferrer">cv-en.html</a> · <a class="link" href="./cv.html" target="_blank" rel="noreferrer">cv.html</a> — printable page.</span>`
);

const contactText = () => T(
`<span class="accent">İLETİŞİM</span>

<span class="table-row"><span class="table-key">e-posta</span><span><a class="link" href="mailto:${EMAIL}">${EMAIL}</a></span></span>
<span class="table-row"><span class="table-key">github</span><span><a class="link" href="https://github.com/Memati8383" target="_blank" rel="noreferrer">github.com/Memati8383</a></span></span>
<span class="table-row"><span class="table-key">instagram</span><span><a class="link" href="https://instagram.com/ferit22901" target="_blank" rel="noreferrer">@ferit22901</a></span></span>
<span class="table-row"><span class="table-key">site</span><span><a class="link" href="https://memati8383.github.io/terminal-portfolio/" target="_blank" rel="noreferrer">memati8383.github.io/terminal-portfolio</a></span></span>

<span class="dim">Açık kaynak iş birliği ve güvenlik araştırması için GitHub üzerinden ulaşabilirsin.</span>`,
`<span class="accent">CONTACT</span>

<span class="table-row"><span class="table-key">email</span><span><a class="link" href="mailto:${EMAIL}">${EMAIL}</a></span></span>
<span class="table-row"><span class="table-key">github</span><span><a class="link" href="https://github.com/Memati8383" target="_blank" rel="noreferrer">github.com/Memati8383</a></span></span>
<span class="table-row"><span class="table-key">instagram</span><span><a class="link" href="https://instagram.com/ferit22901" target="_blank" rel="noreferrer">@ferit22901</a></span></span>
<span class="table-row"><span class="table-key">site</span><span><a class="link" href="https://memati8383.github.io/terminal-portfolio/" target="_blank" rel="noreferrer">memati8383.github.io/terminal-portfolio</a></span></span>

<span class="dim">Reach out on GitHub for open-source collaboration and security research.</span>`
);

const socialText = () => T(
`<span class="accent">SOSYAL</span>

  E-posta      <a class="link" href="mailto:${EMAIL}">${EMAIL}</a>
  GitHub       <a class="link" href="https://github.com/Memati8383" target="_blank" rel="noreferrer">github.com/Memati8383</a>
  Instagram    <a class="link" href="https://instagram.com/ferit22901" target="_blank" rel="noreferrer">@ferit22901</a>
  Terminal     <a class="link" href="https://memati8383.github.io/terminal-portfolio/" target="_blank" rel="noreferrer">memati8383.github.io/terminal-portfolio</a>`,
`<span class="accent">SOCIAL</span>

  Email        <a class="link" href="mailto:${EMAIL}">${EMAIL}</a>
  GitHub       <a class="link" href="https://github.com/Memati8383" target="_blank" rel="noreferrer">github.com/Memati8383</a>
  Instagram    <a class="link" href="https://instagram.com/ferit22901" target="_blank" rel="noreferrer">@ferit22901</a>
  Terminal     <a class="link" href="https://memati8383.github.io/terminal-portfolio/" target="_blank" rel="noreferrer">memati8383.github.io/terminal-portfolio</a>`
);

const githubText = () => T(
`<span class="accent">GITHUB PROFİLİ</span>

  kullanıcı   <a class="link" href="https://github.com/Memati8383" target="_blank" rel="noreferrer">Memati8383</a>
  repo        <span class="green">35+</span> public repository
  odak        güvenlik araçları, sistem optimizasyonu, Android, web ve yerel AI
  öne çıkanlar Tengri, argus, nirengi, erlik, HackKeys, kadraj, ProxyScraper, silgi

<span class="dim">Tüm repolar: <a class="link" href="https://github.com/Memati8383?tab=repositories" target="_blank" rel="noreferrer">github.com/Memati8383?tab=repositories</a></span>`,
`<span class="accent">GITHUB PROFILE</span>

  user        <a class="link" href="https://github.com/Memati8383" target="_blank" rel="noreferrer">Memati8383</a>
  repos       <span class="green">35+</span> public repositories
  focus       security tools, system optimization, Android, web and local AI
  featured    Tengri, argus, nirengi, erlik, HackKeys, kadraj, ProxyScraper, silgi

<span class="dim">All repos: <a class="link" href="https://github.com/Memati8383?tab=repositories" target="_blank" rel="noreferrer">github.com/Memati8383?tab=repositories</a></span>`
);

const statsText = () => T(
`<span class="accent">SAYISAL PROFİL</span>

<span class="table-row"><span class="table-key">public repo</span><span><span class="green">35+</span> <span class="bar">██████████</span></span></span>
<span class="table-row"><span class="table-key">vitrin projesi</span><span><span class="green">${PROJECTS.length}</span> <span class="bar">███░░░░░░░</span></span></span>
<span class="table-row"><span class="table-key">dil</span><span><span class="green">6</span> <span class="bar">██████░░░░</span></span></span>
<span class="table-row"><span class="table-key">platform</span><span><span class="green">4</span> <span class="bar">████░░░░░░</span></span></span>
<span class="table-row"><span class="table-key">telemetri</span><span><span class="green">0</span> <span class="bar">░░░░░░░░░░</span></span></span>`,
`<span class="accent">NUMERIC PROFILE</span>

<span class="table-row"><span class="table-key">public repos</span><span><span class="green">35+</span> <span class="bar">██████████</span></span></span>
<span class="table-row"><span class="table-key">featured projects</span><span><span class="green">${PROJECTS.length}</span> <span class="bar">███░░░░░░░</span></span></span>
<span class="table-row"><span class="table-key">languages</span><span><span class="green">6</span> <span class="bar">██████░░░░</span></span></span>
<span class="table-row"><span class="table-key">platforms</span><span><span class="green">4</span> <span class="bar">████░░░░░░</span></span></span>
<span class="table-row"><span class="table-key">telemetry</span><span><span class="green">0</span> <span class="bar">░░░░░░░░░░</span></span></span>`
);

const neofetchText = () => T(
`<span class="accent">ferit</span>@<span class="accent">terminal</span>
<span class="dim">──────────────────────────────</span>
<span class="table-row"><span class="table-key">OS</span><span>TerminalOS 2.0 x86_64</span></span>
<span class="table-row"><span class="table-key">Host</span><span>İstanbul / Türkiye</span></span>
<span class="table-row"><span class="table-key">Kernel</span><span>güvenlik · sistem programlama</span></span>
<span class="table-row"><span class="table-key">Uptime</span><span>2019'dan beri kod</span></span>
<span class="table-row"><span class="table-key">Shell</span><span>zsh 5.9</span></span>
<span class="table-row"><span class="table-key">Diller</span><span>Python · C++ · Rust · Kotlin · C# · TypeScript</span></span>
<span class="table-row"><span class="table-key">Terminal</span><span>ferit-terminal-portfolio v3</span></span>
<span class="table-row"><span class="table-key">Tema</span><span id="nf-theme">${currentTheme}</span></span>
<span class="table-row"><span class="table-key">Telemetri</span><span class="green">0 (sıfır)</span></span>`,
`<span class="accent">ferit</span>@<span class="accent">terminal</span>
<span class="dim">──────────────────────────────</span>
<span class="table-row"><span class="table-key">OS</span><span>TerminalOS 2.0 x86_64</span></span>
<span class="table-row"><span class="table-key">Host</span><span>Istanbul / Türkiye</span></span>
<span class="table-row"><span class="table-key">Kernel</span><span>security · systems programming</span></span>
<span class="table-row"><span class="table-key">Uptime</span><span>coding since 2019</span></span>
<span class="table-row"><span class="table-key">Shell</span><span>zsh 5.9</span></span>
<span class="table-row"><span class="table-key">Languages</span><span>Python · C++ · Rust · Kotlin · C# · TypeScript</span></span>
<span class="table-row"><span class="table-key">Terminal</span><span>ferit-terminal-portfolio v3</span></span>
<span class="table-row"><span class="table-key">Theme</span><span id="nf-theme">${currentTheme}</span></span>
<span class="table-row"><span class="table-key">Telemetry</span><span class="green">0 (zero)</span></span>`
);

const treeText = () => `
<span class="accent">/home/ferit</span>
├── <span class="cyan">hakkimda.txt</span>
├── <span class="cyan">iletisim.txt</span>
├── <span class="cyan">projeler.txt</span>
├── <span class="cyan">readme.md</span>
├── <span class="cyan">.bashrc</span>
├── <span class="cyan">.gizli</span>
└── <span class="accent">projeler/</span>
${PROJECTS.map((p, i) => `    ${i === PROJECTS.length - 1 ? "└──" : "├──"} ${p.id}/`).join("\n")}
`;
const cowsay = (text: string) => {
  const clean = text || "merhaba";
  const line = "─".repeat(clean.length + 2);
  return ` ${"╭"}${line}${"╮"}
 │ ${escapeHtml(clean)} │
 ${"╰"}${line}${"╯"}
        \\   ^__^
         \\  (oo)\\_______
            (__)\\       )\\/\\
                ||----w |
                ||     ||
`;
};

/* ----------------------------- matrix rain ----------------------------- */
let matrixOn = false;
let matrixFrame = 0;
let matrixResizeHandler: (() => void) | null = null;

const startMatrix = () => {
  const ctx = matrixCanvas.getContext("2d")!;
  const resize = () => {
    matrixCanvas.width = window.innerWidth;
    matrixCanvas.height = window.innerHeight;
  };
  resize();
  const chars = "01FERIT>_#$%&@!?{}[]";
  const fontSize = 14;
  const columns = Math.floor(matrixCanvas.width / fontSize);
  const drops = Array.from({ length: columns }, () => Math.random() * -40);
  let last = 0;
  let ticks = 0;
  let accent = getComputedStyle(document.body).getPropertyValue("--accent").trim() || "#ff2b2b";

  const draw = (time: number) => {
    matrixFrame = requestAnimationFrame(draw);
    if (time - last < 55) return;
    last = time;
    ctx.fillStyle = "rgba(7, 3, 3, 0.12)";
    ctx.fillRect(0, 0, matrixCanvas.width, matrixCanvas.height);
    // Re-read the theme colour periodically; every frame is wasted getComputedStyle work.
    if (++ticks % 30 === 0) {
      accent = getComputedStyle(document.body).getPropertyValue("--accent").trim() || "#ff2b2b";
    }
    ctx.fillStyle = accent;
    ctx.font = `${fontSize}px monospace`;
    for (let i = 0; i < drops.length; i++) {
      const text = chars[Math.floor(Math.random() * chars.length)];
      ctx.fillText(text, i * fontSize, drops[i] * fontSize);
      if (drops[i] * fontSize > matrixCanvas.height && Math.random() > 0.975) drops[i] = 0;
      drops[i]++;
    }
  };
  window.addEventListener("resize", resize);
  matrixResizeHandler = () => window.removeEventListener("resize", resize);
  matrixFrame = requestAnimationFrame(draw);
};

const stopMatrix = () => {
  cancelAnimationFrame(matrixFrame);
  matrixResizeHandler?.();
  matrixResizeHandler = null;
  const ctx = matrixCanvas.getContext("2d");
  ctx?.clearRect(0, 0, matrixCanvas.width, matrixCanvas.height);
};

const toggleMatrix = () => {
  matrixOn = !matrixOn;
  document.body.classList.toggle("matrix-on", matrixOn);
  if (matrixOn) startMatrix();
  else stopMatrix();
  return matrixOn
    ? T("Matrix yağmuru açıldı. Kapatmak için tekrar <span class='cyan'>matrix</span> yaz.", "Matrix rain enabled. Type <span class='cyan'>matrix</span> again to turn it off.")
    : T("Matrix yağmuru kapatıldı.", "Matrix rain disabled.");
};

/* ------------------------------- theme -------------------------------- */
const setTheme = (theme: Theme) => {
  currentTheme = theme;
  document.body.classList.remove("theme-green", "theme-amber", "theme-cyan", "theme-light");
  if (theme !== "red") document.body.classList.add(`theme-${theme}`);
  const nf = document.getElementById("nf-theme");
  if (nf) nf.textContent = theme;
  safeSet("ferit-theme", theme);
  refreshChrome();
};

const cycleTheme = () => {
  const next = THEMES[(THEMES.indexOf(currentTheme) + 1) % THEMES.length];
  setTheme(next);
  return T(`Tema <span class="accent">${next}</span> olarak ayarlandı.`, `Theme set to <span class="accent">${next}</span>.`);
};

const setLang = (next: Lang) => {
  lang = next;
  safeSet("ferit-lang", lang);
  refreshChrome();
  repaintLive();
};

const cycleLang = () => {
  const next: Lang = lang === "tr" ? "en" : "tr";
  setLang(next);
  return next === "tr" ? "Dil Türkçe olarak ayarlandı." : "Language set to English.";
};

/* -------------------------------- sound ------------------------------- */
const clickSound = () => {
  if (!soundOn) return;
  try {
    if (!audioCtx) audioCtx = new AudioContext();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = "square";
    osc.frequency.value = 520 + Math.random() * 180;
    gain.gain.value = 0.018;
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + 0.025);
  } catch {
    /* audio context blocked: stay silent */
  }
};

const toggleSound = () => {
  soundOn = !soundOn;
  refreshChrome();
  if (soundOn) clickSound();
  return soundOn ? T("Tuş sesleri açıldı.", "Key sounds enabled.") : T("Tuş sesleri kapatıldı.", "Key sounds disabled.");
};

/* ------------------------------- scan --------------------------------- */
const runScan = async (target: string) => {
  busy = true;
  const host = target || "hedef";
  const block = addOutput(
    `<span class="accent">nmap</span> <span class="dim">${T("demo tarama", "demo scan")} →</span> ${escapeHtml(host)}\n<span class="dim">${T("tarama başlıyor...", "starting scan...")}</span>`
  );
  const ports = [22, 80, 443, 3000, 8080, 8443];
  const open = new Set([22, 80, 443]);
  for (let i = 0; i <= 100; i += 10) {
    const filled = "█".repeat(i / 10) + "░".repeat(10 - i / 10);
    block.innerHTML = `<span class="accent">nmap</span> <span class="dim">${T("demo tarama", "demo scan")} →</span> ${escapeHtml(host)}\n<span class="bar">${filled}</span> ${i}%`;
    await delay(55);
  }
  block.innerHTML = `<span class="accent">nmap</span> <span class="dim">${T("demo tarama", "demo scan")} →</span> ${escapeHtml(host)}\n` +
    ports
      .map(
        (p) =>
          `<span class="green">${p}/tcp  ${T("açık", "open")}</span>    <span class="dim">${
            p === 22 ? "ssh" : p === 80 ? "http" : p === 443 ? "https" : p === 3000 ? "dev-server" : p === 8080 ? "http-alt" : "https-alt"
          }</span>`
      )
      .join("\n") +
    `\n\n<span class="dim">${open.size} ${T("açık port · demo verisi · gerçek tarama için argus projesine bak.", "open ports · demo data · see the argus project for real scanning.")}</span>`;
  scrollToBottom();
  busy = false;
};

/* -------------------------------- hack -------------------------------- */
const runHack = async () => {
  busy = true;
  const lines = lang === "tr" ? [
    "<span class='dim'>[*] hedef izleniyor...</span>",
    "<span class='dim'>[*] port taraması: 1-65535</span>",
    "<span class='green'>[+] servis keşfi tamamlandı</span>",
    "<span class='dim'>[*] protokol el sıkışması...</span>",
    "<span class='amber'>[!] erişim katmanı aşılıyor</span>",
    "<span class='green'>[+] kabuk bağlantısı kuruldu</span>",
    "<span class='dim'>[*] dosya sistemi taranıyor...</span>",
    "<span class='accent'>[✓] erişim sağlandı: ferit@terminal</span>",
    "<span class='dim'>...şaka. Bu sadece bir portfolyo.</span>",
  ] : [
    "<span class='dim'>[*] target observed...</span>",
    "<span class='dim'>[*] port scan: 1-65535</span>",
    "<span class='green'>[+] service discovery complete</span>",
    "<span class='dim'>[*] protocol handshake...</span>",
    "<span class='amber'>[!] bypassing access layer</span>",
    "<span class='green'>[+] shell connection established</span>",
    "<span class='dim'>[*] scanning filesystem...</span>",
    "<span class='accent'>[✓] access granted: ferit@terminal</span>",
    "<span class='dim'>...just kidding. This is only a portfolio.</span>",
  ];
  for (const line of lines) {
    addOutput(line);
    await delay(230);
  }
  busy = false;
};

/* --------------------------- virtual filesystem ----------------------- */
const readFile = (name: string): string | null => {
  const clean = name.replace(/^~\//, "");
  if (cwd.startsWith("~/projeler/") && (clean === "README.md" || clean === "readme.md")) {
    const id = cwd.split("/")[2];
    const proj = PROJECTS.find((p) => p.id === id);
    if (proj) return `${proj.name} — ${proj.category}\n${proj.desc}\nStack: ${proj.stack}\nRepo: ${proj.link}${proj.demo ? `\nDemo: ${proj.demo}` : ""}`;
  }
  if (cwd === "~/projeler" && PROJECTS.some((p) => p.id === clean)) {
    const proj = PROJECTS.find((p) => p.id === clean)!;
    return `${proj.name} — ${proj.category}\n${proj.desc}\nStack: ${proj.stack}\nRepo: ${proj.link}`;
  }
  const direct = FS_FILES[clean];
  if (direct) return direct;
  const prefixed = FS_FILES[`${cwd.replace(/^~\//, "")}/${clean}`];
  return prefixed ?? null;
};

const lsText = () => {
  if (cwd === "~") {
    return `<span class="accent">~/</span>\n${Object.keys(FS_FILES).map((f) => `<span class="cyan">${f}</span>`).join("\n")}\n<span class="accent">projeler/</span>`;
  }
  if (cwd === "~/projeler") {
    return `<span class="accent">~/projeler/</span>\n${PROJECTS.map((p) => `<span class="cyan">${p.id}/</span>`).join("\n")}`;
  }
  const id = cwd.split("/")[2];
  return `<span class="accent">~/projeler/${id}/</span>\n<span class="cyan">README.md</span>`;
};

const cdText = (target: string) => {
  if (!target || target === "~" || target === "/") {
    setCwd("~");
    return "";
  }
  if (target === "..") {
    if (cwd.startsWith("~/projeler/")) setCwd("~/projeler");
    else setCwd("~");
    return "";
  }
  if (target === "projeler" || target === "~/projeler" || target === "projects") {
    setCwd("~/projeler");
    return "";
  }
  const proj = PROJECTS.find((p) => p.id === target.toLowerCase());
  if (proj) {
    setCwd(`~/projeler/${proj.id}`);
    return "";
  }
  return `<span class="accent">cd:</span> ${escapeHtml(target)}: ${T("böyle bir dizin yok.", "no such directory.")}`;
};

/* ----------------------------- commands ------------------------------- */
const execute = (raw: string): void => {
  const { trimmed, command, args, arg } = parseCommand(raw);
  if (!trimmed || busy) return;

  addLine(promptHtml(trimmed), "cmd-line");
  announce(T("Komut: ", "Command: ") + command);

  if (!["history", "gecmis", "geçmiş"].includes(command)) {
    commandHistory.push(trimmed);
    historyIndex = commandHistory.length;
    safeSet("ferit-history", JSON.stringify(commandHistory.slice(-100)));
  }

  if (args.includes("--help") || args.includes("-h")) {
    addLive(() => manText(command, lang, T));
    return;
  }

  switch (command) {
    case "help":
    case "?":
    case "h":
    case "yardim":
    case "yardım":
      addLive(() => helpText());
      break;
    case "whoami":
    case "me":
    case "hakkimda":
    case "hakkımda":
      addLive(() => whoamiText());
      break;
    case "about":
      addLive(() => aboutText());
      break;
    case "projects":
    case "projeler":
      addLive(() => projectsText());
      break;
    case "ls":
      addOutput(lsText());
      break;
    case "cd":
      {
        const msg = cdText(arg);
        if (msg) addLive(() => cdText(arg));
      }
      break;
    case "grep":
      addLive(() => grepText(arg, T));
      break;
    case "find":
      addLive(() => findText(arg, T));
      break;
    case "head":
    case "tail":
    case "wc":
      if (!arg) {
        addLive(() => `<span class="accent">${T("kullanım", "usage")}:</span> ${command} &lt;${T("dosya", "file")}&gt;`);
      } else {
        const content = readFile(arg);
        if (content === null) {
          addLive(() => `<span class="accent">${command}:</span> ${escapeHtml(arg)}: ${T("dosya bulunamadı.", "file not found.")}`);
        } else if (command === "wc") {
          const lines = content.split("\n").length;
          const words = content.trim().split(/\s+/).length;
          addLive(() => `<span class="cyan">${lines}</span> ${T("satır", "lines")}  <span class="cyan">${words}</span> ${T("kelime", "words")}  <span class="cyan">${content.length}</span> ${T("karakter", "chars")}  <span class="dim">${escapeHtml(arg)}</span>`);
        } else {
          const lines = content.split("\n");
          const selected = command === "head" ? lines.slice(0, 5) : lines.slice(-5);
          addOutput(`<span class="dim">${command} ${escapeHtml(arg)}</span>\n${escapeHtml(selected.join("\n"))}`);
        }
      }
      break;
    case "man":
      addLive(() => manText(arg, lang, T));
      break;
    case "project":
    case "proje":
      if (!arg) addLive(() => `<span class="accent">${T("kullanım", "usage")}:</span> project &lt;${T("ad", "name")}&gt; <span class="dim">— ${T("örnek", "example")}: project tengri</span>`);
      else addLive(() => projectText(arg));
      break;
    case "skills":
    case "yetenekler":
      addLive(() => skillsText());
      break;
    case "career":
    case "kariyer":
    case "deneyim":
      addLive(() => careerText());
      break;
    case "contact":
    case "iletisim":
    case "iletişim":
      addLive(() => contactText());
      break;
    case "mail":
    case "eposta":
    case "e-posta":
      addLive(() => mailText());
      break;
    case "cv":
    case "ozgecmis":
    case "özgeçmiş":
      addLive(() => cvText());
      break;
    case "social":
    case "sosyal":
      addLive(() => socialText());
      break;
    case "github":
      addLive(() => githubText());
      break;
    case "stats":
    case "istatistik":
      addLive(() => statsText());
      break;
    case "neofetch":
    case "sys":
      addLive(() => neofetchText());
      break;
    case "tree":
    case "agac":
    case "ağaç":
      addOutput(treeText());
      break;
    case "cat":
      if (!arg) {
        addLive(() => `<span class="accent">${T("kullanım", "usage")}:</span> cat &lt;${T("dosya", "file")}&gt; <span class="dim">— ${T("tree komutuyla dosyaları gör", "list files with tree")}</span>`);
      } else {
        const content = readFile(arg);
        if (content !== null) addOutput(`<span class="accent">${escapeHtml(arg)}</span>\n\n${escapeHtml(content)}`);
        else addLive(() => `<span class="accent">cat:</span> ${escapeHtml(arg)}: ${T("böyle bir dosya yok.", "no such file.")} <span class="dim">${T("tree yaz.", "try tree.")}</span>`);
      }
      break;
    case "banner":
      addLive(() => banner());
      break;
    case "date":
    case "tarih":
      addOutput(new Date().toLocaleString(lang === "en" ? "en-US" : "tr-TR", { dateStyle: "full", timeStyle: "medium" }));
      break;
    case "echo":
      addOutput(escapeHtml(args.join(" ")));
      break;
    case "fortune":
    case "soz":
    case "söz":
      const list = lang === "tr" ? FORTUNES : FORTUNES_EN;
      addOutput(`<span class="cyan">"${list[Math.floor(Math.random() * list.length)]}"</span>`);
      break;
    case "cowsay":
      addOutput(`<pre class="cow">${escapeHtml(cowsay(args.join(" ")))}</pre>`);
      break;
    case "history":
    case "gecmis":
    case "geçmiş":
      addOutput(commandHistory.map((c, i) => `<span class="dim">${String(i + 1).padStart(3, " ")}</span>  ${escapeHtml(c)}`).join("\n"));
      break;
    case "lang":
    case "dil":
      if (arg === "tr" || arg === "turkce" || arg === "türkçe") {
        setLang("tr");
        addOutput("Dil Türkçe olarak ayarlandı.");
      } else if (arg === "en" || arg === "english" || arg === "ingilizce") {
        setLang("en");
        addOutput("Language set to English.");
      } else if (!arg) {
        addOutput(cycleLang());
      } else {
        addLive(() => T("kullanım:", "usage:") + " <span class=\"cyan\">lang tr|en</span>");
      }
      break;
    case "clear":
    case "cls":
    case "temizle":
      clearScreen();
      break;
    case "reset":
    case "sifirla":
    case "sıfırla": {
      for (const key of ["ferit-theme", "ferit-lang", "ferit-history"]) {
        try {
          window.localStorage.removeItem(key);
        } catch {
          /* storage blocked */
        }
      }
      try {
        window.sessionStorage.removeItem("ferit-booted");
      } catch {
        /* storage blocked */
      }
      commandHistory.length = 0;
      historyIndex = 0;
      setTheme("red");
      setLang(typeof navigator !== "undefined" && navigator.language.toLowerCase().startsWith("tr") ? "tr" : "en");
      clearScreen();
      addLive(() =>
        T(
          "Ayarlar sıfırlandı: tema, dil ve geçmiş temizlendi.",
          "Settings reset: theme, language and history cleared."
        )
      );
      break;
    }
    case "theme":
    case "tema":
      if (!arg) addLive(() => `<span class="accent">${T("kullanım", "usage")}:</span> theme &lt;red|green|amber|cyan&gt;`);
      else if (THEMES.includes(arg as Theme)) {
        setTheme(arg as Theme);
        addLive(() => T(`Tema <span class="accent">${arg}</span> olarak ayarlandı.`, `Theme set to <span class="accent">${arg}</span>.`));
      } else addLive(() => `<span class="accent">${T("hata", "error")}:</span> ${T("bilinmeyen tema", "unknown theme")} "${escapeHtml(arg)}". ${T("Seçenekler", "Options")}: red, green, amber, cyan`);
      break;
    case "matrix": {
      const msg = toggleMatrix();
      addLive(() => msg);
      break;
    }
    case "crt":
      document.body.classList.toggle("crt");
      addLive(() => T(`CRT efekti <span class="cyan">${document.body.classList.contains("crt") ? "açık" : "kapalı"}</span>.`, `CRT effect <span class="cyan">${document.body.classList.contains("crt") ? "on" : "off"}</span>.`));
      break;
    case "sound": {
      const msg = toggleSound();
      addLive(() => msg);
      break;
    }
    case "scan":
    case "nmap":
      void runScan(args.join(" "));
      break;
    case "hack":
      void runHack();
      break;
    case "snake":
      runSnake({ T, addOutput, input, setBusy: (value) => { busy = value; }, scrollToBottom });
      break;
    case "sudo":
      addLive(() => T(`<span class="accent">ferit</span> sudoers dosyasında değil. <span class="dim">Bu terminalde gerçek komut çalışmaz — ama iyi denemeydi.</span>`, `<span class="accent">ferit</span> is not in the sudoers file. <span class="dim">No real commands run here — but good try.</span>`));
      break;
    case "exit":
    case "quit":
    case "logout":
      addLive(() => T(`oturum kapatılamıyor: burası portfolyo. <span class="dim">Çıkış yok, sadece keşif var.</span>`, `cannot log out: this is a portfolio. <span class="dim">No exit, only exploring.</span>`));
      break;
    case "open":
      if (arg) {
        const p = PROJECTS.find((x) => x.id === arg);
        if (p) {
          window.open(p.link, "_blank", "noopener,noreferrer");
          addLive(() => `${T("Açılıyor", "Opening")}: <span class="cyan">${p.name}</span> → ${p.link}`);
        } else addLive(() => `<span class="accent">${T("hata", "error")}:</span> "${escapeHtml(arg)}" ${T("bulunamadı.", "not found.")}`);
      } else addLive(() => `<span class="accent">${T("kullanım", "usage")}:</span> open &lt;${T("proje", "project")}&gt;`);
      break;
    default:
      addLive(() => `<span class="accent">ferit:</span> ${T("komut bulunamadı", "command not found")}: ${escapeHtml(command)} <span class="dim">— ${T("yardım için", "for help type")} "help".</span>`);
  }
};

/* ------------------------------ input -------------------------------- */
const submit = () => {
  if (booting || busy) return;
  const value = input.value;
  input.value = "";
  execute(value);
};

input.addEventListener("keydown", (event) => {
  const ctrl = event.ctrlKey || event.metaKey;

  if (ctrl && event.key.toLowerCase() === "l") {
    event.preventDefault();
    clearScreen();
    return;
  }
  if (ctrl && event.key.toLowerCase() === "c") {
    event.preventDefault();
    input.value = "";
    if (searchMode) setSearchMode(false);
    return;
  }
  if (ctrl && event.key.toLowerCase() === "r") {
    event.preventDefault();
    setSearchMode(true);
    const query = input.value.toLowerCase();
    searchResults = filterHistory(commandHistory, query);
    searchIndex = 0;
    renderSearchPreview();
    return;
  }

  if (searchMode) {
    if (event.key === "Escape") {
      event.preventDefault();
      setSearchMode(false);
      input.value = "";
      return;
    }
    if (event.key === "Enter") {
      event.preventDefault();
      const pick = searchResults[searchIndex];
      setSearchMode(false);
      if (pick) {
        input.value = pick;
        submit();
      }
      return;
    }
    if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      event.preventDefault();
      if (searchResults.length) {
        searchIndex = (searchIndex + (event.key === "ArrowDown" ? 1 : -1) + searchResults.length) % searchResults.length;
        renderSearchPreview();
      }
      return;
    }
  }

  if (event.key === "Enter") {
    event.preventDefault();
    submit();
    return;
  }
  if (event.key === "ArrowUp") {
    event.preventDefault();
    if (historyIndex > 0) {
      historyIndex--;
      input.value = commandHistory[historyIndex] ?? "";
    }
    return;
  }
  if (event.key === "ArrowDown") {
    event.preventDefault();
    if (historyIndex < commandHistory.length - 1) {
      historyIndex++;
      input.value = commandHistory[historyIndex] ?? "";
    } else {
      historyIndex = commandHistory.length;
      input.value = "";
    }
    return;
  }
  if (event.key === "Tab") {
    event.preventDefault();
    const current = input.value.toLowerCase();
    if (current.startsWith("project ") || current.startsWith("proje ")) {
      const prefix = current.startsWith("proje ") ? "proje " : "project ";
      const match = PROJECTS.map((p) => p.id).find((id) => id.startsWith(current.slice(prefix.length)));
      if (match) input.value = prefix + match;
    } else if (current.startsWith("cat ") || current.startsWith("head ") || current.startsWith("tail ") || current.startsWith("wc ")) {
      input.value = completeFilePath(input.value, Object.keys(FS_FILES));
    } else if (current.startsWith("cd ")) {
      input.value = completeCdPath(input.value, ["projeler", "..", "~", ...PROJECTS.map((p) => p.id)]);
    } else if (current.startsWith("man ")) {
      const match = COMMANDS.find((c) => c.startsWith(current.slice(4)));
      if (match) input.value = `man ${match}`;
    } else {
      const matches = COMMANDS.filter((c) => c.startsWith(current));
      if (matches.length === 1) input.value = matches[0];
      else if (matches.length > 1 && current) {
        addLine(promptHtml(input.value), "cmd-line");
        addOutput(matches.map((m) => `<span class="cyan">${m}</span>`).join("  "));
      }
    }
  }
  clickSound();
});

input.addEventListener("input", () => {
  if (!searchMode) return;
  const query = input.value.toLowerCase();
  searchResults = filterHistory(commandHistory, query);
  searchIndex = 0;
  renderSearchPreview();
});

document.addEventListener("click", (event) => {
  const target = event.target as HTMLElement;
  const run = target.closest<HTMLButtonElement>(".cmd-link");
  if (run && run.dataset.run) {
    input.value = "";
    setSearchMode(false);
    execute(run.dataset.run);
    input.focus();
    return;
  }
  const toggle = target.closest<HTMLButtonElement>("[data-toggle]");
  if (toggle) {
    const kind = toggle.dataset.toggle;
    if (kind === "matrix") addOutput(toggleMatrix());
    else if (kind === "lang") addOutput(cycleLang());
    else if (kind === "crt") {
      document.body.classList.toggle("crt");
      toggle.classList.toggle("active", document.body.classList.contains("crt"));
    } else if (kind === "theme") addOutput(cycleTheme());
    return;
  }
  const chip = target.closest<HTMLButtonElement>(".chip");
  if (chip && chip.dataset.cmd) {
    input.value = "";
    execute(chip.dataset.cmd);
    input.focus();
    return;
  }
  if (target.classList.contains("term-body")) input.focus();
});

document.addEventListener("click", (event) => {
  const target = event.target as HTMLElement;
  if (!target.closest("a,button") && !isSnakeRunning()) input.focus();
});

document.addEventListener("keydown", (event) => {
  if (event.key === "/" && document.activeElement !== input && !isSnakeRunning()) {
    event.preventDefault();
    input.focus();
  }
  if (event.key === "Escape" && document.body.classList.contains("matrix-on")) {
    document.body.classList.remove("matrix-on");
    matrixOn = false;
    stopMatrix();
  }
});

/* ------------------------------- clock -------------------------------- */
const tickClock = () => {
  clockEl.textContent = new Date().toLocaleTimeString("tr-TR", { hour12: false });
};
tickClock();
setInterval(tickClock, 1000);

/* ------------------------------- boot --------------------------------- */
const showWelcome = () => {
  addLive(() => banner());
  addLive(() => `<span class="dim">${T("Hoş geldin. Keşfetmek için", "Welcome. To explore,")} <span class="accent">help</span> ${T("yaz ya da alttaki kısayolları kullan.", "or use the shortcuts below.")}</span>`);
  addLive(() => `<div class="welcome-grid">
    <div class="welcome-card"><div class="welcome-title">${T("PROJELER", "PROJECTS")}</div>${T("Açık kaynak araçların vitrini", "Showcase of open-source tools")}<div class="welcome-cmd">projects</div></div>
    <div class="welcome-card"><div class="welcome-title">${T("YETENEKLER", "SKILLS")}</div>${T("Sistem, güvenlik, mobil, web, gömülü", "Systems, security, mobile, web, embedded")}<div class="welcome-cmd">skills</div></div>
    <div class="welcome-card"><div class="welcome-title">${T("İLETİŞİM", "CONTACT")}</div>${T("GitHub ve sosyal bağlantılar", "GitHub and social links")}<div class="welcome-cmd">contact</div></div>
  </div>`, "output-block welcome-block");
};

const boot = () => {
  const savedTheme = safeGet("ferit-theme") as Theme | null;
  if (savedTheme && THEMES.includes(savedTheme)) setTheme(savedTheme);
  else setTheme("red");
  refreshChrome();

  input.disabled = true;
  booting = true;

  runBoot({
    lines: BOOT_LINES,
    lang,
    storageKey: "ferit-booted",
    onDone: () => {
      input.disabled = false;
      booting = false;
      showWelcome();
      window.addEventListener("pointerdown", () => input.focus(), { once: true });
      window.addEventListener("keydown", () => {
        if (document.activeElement !== input && !isSnakeRunning() && !busy) input.focus();
      }, { once: true });
    },
  });
};

boot();
