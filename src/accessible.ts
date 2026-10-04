import { PROJECTS, EMAIL, type Project } from "./data";

const pick = (lang: "tr" | "en", tr: string, en: string) => (lang === "tr" ? tr : en);

/**
 * Semantic, screen-reader-friendly mirror of the whole portfolio.
 * Rendered visually hidden so assistive tech and crawlers get real
 * headings, sections and lists instead of terminal-only divs.
 */
export const accessibleDocument = (lang: "tr" | "en"): string => {
  const skills: Array<[string, string, string, string]> = [
    ["Sistem & Masaüstü", "Systems & Desktop", "C++17, Rust, Win32, DirectX 11, Dear ImGui, Slint, .NET 8", "C++17, Rust, Win32, DirectX 11, Dear ImGui, Slint, .NET 8"],
    ["Güvenlik & Ağ", "Security & Network", "Python, OSINT, recon, proxy, ağ protokolleri, güvenlik araçları", "Python, OSINT, recon, proxy, network protocols, security tooling"],
    ["Mobil", "Mobile", "Kotlin, Android, Jetpack Compose, Material 3, SQLite, IME", "Kotlin, Android, Jetpack Compose, Material 3, SQLite, IME"],
    ["Web & Ürün", "Web & Product", "TypeScript, React, Tauri 2, Remotion, FastAPI, Supabase, Three.js", "TypeScript, React, Tauri 2, Remotion, FastAPI, Supabase, Three.js"],
    ["Gömülü & AI", "Embedded & AI", "C, Arduino, ESP32/ESP8266, int8 model, RAG, Gemini", "C, Arduino, ESP32/ESP8266, int8 model, RAG, Gemini"],
  ];

  const projectItem = (p: Project) =>
    `<li><a href="${p.link}">${p.name}</a> — ${pick(lang, p.category, p.categoryEn)}. ${pick(lang, p.desc, p.descEn)} <span>(${p.stack})</span></li>`;

  return `
    <section>
      <h2>${pick(lang, "Hakkımda", "About")}</h2>
      <p>${
        pick(
          lang,
          "Ferit Akdemir — güvenlik mimarı ve sistem geliştirici. Siber güvenlik, otomasyon ve sistem programlama kesişiminde açık kaynak araçlar geliştiriyorum. Okunur kod, çalışan çıktı, sıfır telemetri.",
          "Ferit Akdemir — security architect and systems developer. I build open-source tools at the intersection of cybersecurity, automation and systems programming. Readable code, working output, zero telemetry."
        )
      }</p>
    </section>
    <section>
      <h2>${pick(lang, "Yetenekler", "Skills")}</h2>
      <ul>
        ${skills
          .map(([tr, en, dtr, den]) => `<li><strong>${pick(lang, tr, en)}</strong>: ${pick(lang, dtr, den)}</li>`)
          .join("")}
      </ul>
    </section>
    <section>
      <h2>${pick(lang, "Kariyer", "Career")}</h2>
      <ul>
        <li>${pick(lang, "2023 — Bağımsız Geliştirici, Açık Kaynak", "2023 — Independent Developer, Open Source")}</li>
        <li>${pick(lang, "2024 — Sistem & Güvenlik Araçları", "2024 — Systems & Security Tooling")}</li>
        <li>${pick(lang, "Şimdi — Yerel Ürünler, Açık Kaynak", "Now — Local-First Products, Open Source")}</li>
      </ul>
    </section>
    <section>
      <h2>${pick(lang, "Projeler", "Projects")}</h2>
      <ul>
        ${PROJECTS.map(projectItem).join("")}
      </ul>
    </section>
    <section>
      <h2>${pick(lang, "İletişim", "Contact")}</h2>
      <ul>
        <li>${pick(lang, "E-posta", "Email")}: <a href="mailto:${EMAIL}">${EMAIL}</a></li>
        <li>GitHub: <a href="https://github.com/Memati8383">github.com/Memati8383</a></li>
        <li>Instagram: <a href="https://instagram.com/ferit22901">@ferit22901</a></li>
        <li>${pick(lang, "Site", "Site")}: <a href="https://memati8383.github.io/terminal-portfolio/">memati8383.github.io/terminal-portfolio</a></li>
      </ul>
    </section>`;
};
