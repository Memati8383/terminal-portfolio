import { spawn, execSync } from "node:child_process";
import { chromium } from "playwright";
import AxeBuilder from "@axe-core/playwright";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(root, "..");
const port = 4399;
const base = `http://127.0.0.1:${port}`;

let viteProc;
const results = [];

const ok = (name, detail = "") => {
  results.push({ name, pass: true, detail });
  console.log(`  PASS  ${name}${detail ? " — " + detail : ""}`);
};
const fail = (name, detail = "") => {
  results.push({ name, pass: false, detail });
  console.log(`  FAIL  ${name}${detail ? " — " + detail : ""}`);
};
const check = (name, condition, detail = "") => {
  if (condition) ok(name, detail);
  else fail(name, detail);
};

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitForServer(url, attempts = 60) {
  for (let i = 0; i < attempts; i++) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      /* retry */
    }
    await wait(200);
  }
  throw new Error("preview sunucusu başlamadı");
}

async function main() {
  console.log("\n[1/5] Build alınıyor...");
  execSync("npm run build", { cwd: projectRoot, stdio: "inherit" });

  console.log("\n[2/5] Preview sunucusu başlatılıyor...");
  viteProc = spawn(
    process.execPath,
    [path.join(projectRoot, "node_modules/vite/bin/vite.js"), "preview", "--port", String(port), "--strictPort", "--host", "127.0.0.1"],
    { cwd: projectRoot, stdio: ["ignore", "pipe", "pipe"] }
  );
  await waitForServer(base);
  ok("preview sunucusu yanıt veriyor", base);

  console.log("\n[3/5] Statik kontrol (SEO / dosyalar)...");
  const html = await (await fetch(base + "/")).text();
  check("HTML title doğru", html.includes("ferit@terminal"));
  check("lang=tr", html.includes('lang="tr"'));
  check("meta description var", html.includes('name="description"'));
  check("JSON-LD Person var", html.includes('"@type": "Person"'));
  check("noscript içeriği var", html.includes("<noscript>"));
  const robots = await fetch(base + "/robots.txt");
  check("robots.txt 200", robots.status === 200);
  const sitemap = await fetch(base + "/sitemap.xml");
  check("sitemap.xml 200", sitemap.status === 200);
  const cvRes = await fetch(base + "/cv.html");
  const cvHtml = await cvRes.text();
  check("cv.html 200", cvRes.status === 200);
  check("cv.html içeriği dolu", cvHtml.includes("Ferit Akdemir") && cvHtml.includes("akdemirferit608@gmail.com"));
  const cvEnRes = await fetch(base + "/cv-en.html");
  const cvEnHtml = await cvEnRes.text();
  check("cv-en.html 200", cvEnRes.status === 200);
  check("cv-en.html İngilizce içerik", cvEnHtml.includes("Security Architect") && cvEnHtml.includes("Featured Projects"));

  console.log("\n[4/5] Tarayıcı testleri (Playwright Chromium)...");
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "tr-TR" });
  const page = await context.newPage();

  const pageErrors = [];
  const consoleErrors = [];
  page.on("pageerror", (err) => pageErrors.push(String(err)));
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });

  await page.goto(base, { waitUntil: "domcontentloaded" });

  // Boot ekranı
  await page.waitForSelector(".boot-overlay", { timeout: 4000 }).catch(() => {});
  const bootVisible = await page.locator(".boot-overlay").isVisible().catch(() => false);
  check("Linux boot ekranı açılıyor", bootVisible);
  if (bootVisible) {
    const bootText = await page.locator(".boot-overlay").innerText();
    check("Boot ekranında TerminalOS var", bootText.includes("TerminalOS"));
    await page.waitForFunction(
      () => (document.querySelector(".boot-overlay")?.textContent ?? "").includes("[  OK  ]"),
      { timeout: 5000 }
    ).catch(() => {});
    const bootText2 = await page.locator(".boot-overlay").innerText();
    check("Boot ekranında systemd [ OK ] var", bootText2.includes("[  OK  ]"));
    await page.waitForFunction(
      () => (document.querySelector(".boot-overlay")?.textContent ?? "").includes("terminal login: ferit"),
      { timeout: 8000 }
    ).catch(() => {});
    const bootText3 = await page.locator(".boot-overlay").innerText();
    check("Boot ekranında login satırı var", bootText3.includes("terminal login: ferit"));
    await page.keyboard.press("Space");
  }
  await page.waitForSelector(".boot-overlay", { state: "detached", timeout: 12000 });
  await page.waitForFunction(() => {
    const input = document.querySelector("#cmd-input");
    return input && !input.disabled;
  }, { timeout: 12000 });
  ok("Boot atlanabiliyor ve input açılıyor");
  check("semantik main/header/footer var", await page.evaluate(() => !!document.querySelector("main.terminal") && !!document.querySelector("header.titlebar") && !!document.querySelector("footer.statusbar")));
  check("sr-only h1 var", (await page.locator("h1.sr-only").count()) === 1);
  check(
    "sr-doc semantik bölüm/başlık/liste içeriyor",
    await page.evaluate(() => {
      const d = document.querySelector("#sr-doc");
      return !!d && d.querySelectorAll("section").length >= 5 && d.querySelectorAll("h2").length >= 5 && d.querySelectorAll("li").length >= 10;
    })
  );
  check("butonlar aria-label taşıyor", await page.evaluate(() => !!document.querySelector("#lang-btn")?.getAttribute("aria-label") && !!document.querySelector("#theme-btn")?.getAttribute("aria-label")));

  const input = page.locator("#cmd-input");
  const body = page.locator("#term-body");

  const clear = async () => {
    await input.fill("clear");
    await input.press("Enter");
    await wait(60);
  };
  const run = async (cmd, expect, waitMs = 120) => {
    await clear();
    await input.fill(cmd);
    await input.press("Enter");
    await wait(waitMs);
    const text = await body.innerText();
    check(`komut: ${cmd}`, text.includes(expect), expect);
    return text;
  };

  await run("help", "KOMUTLAR");
  const helpLinks = await page.locator(".cmd-link").count();
  check("help içinde tıklanabilir komutlar var", helpLinks > 20, `${helpLinks} adet`);

  await run("whoami", "FERİT");
  await run("about", "HAKKIMDA");
  await run("projects", "Tengri");
  const projText = await run("projects", "turkish-mcu-assistant");
  check("projects 9 kayıt gösteriyor", projText.includes("PROJELER (9)"));
  await run("project tengri", "C++17");
  await run("skills", "YETENEKLER");
  await run("career", "KARİYER");
  await run("contact", "github.com/Memati8383");
  const contactOut = await run("contact", "akdemirferit608@gmail.com");
  check("contact e-posta içeriyor", contactOut.includes("akdemirferit608@gmail.com"));
  await run("mail", "akdemirferit608@gmail.com");
  const cvOut = await run("cv", "Ferit Akdemir");
  check("cv özgeçmiş özeti veriyor", cvOut.includes("ÖZGEÇMİŞ") && cvOut.includes("Tengri"));
  await run("social", "SOSYAL");
  await run("github", "GITHUB PROFİLİ");
  await run("stats", "SAYISAL PROFİL");
  await run("neofetch", "TerminalOS");
  await run("tree", "projeler/");
  await run("banner", "███████");
  await run("date", "2026");
  await run("echo merhaba", "merhaba");
  await run("fortune", "");
  await run("cowsay test", "test");
  await run("sudo", "sudoers");
  await run("exit", "oturum kapatılamıyor");
  await run("bilinmeyenkomut", "komut bulunamadı");

  // Dosya sistemi
  await run("cat hakkimda.txt", "Siber güvenlik");
  await run("cat .gizli", "FERIT{terminal_ruhu}");
  await run("cat yok.txt", "böyle bir dosya yok");
  await clear();
  await input.fill("cd projeler");
  await input.press("Enter");
  await wait(80);
  const path1 = await page.locator("#prompt-path").innerText();
  check("cd projeler prompt yolunu değiştiriyor", path1 === "~/projeler", path1);
  await clear();
  await input.fill("ls");
  await input.press("Enter");
  await wait(80);
  check("ls projeleri listeliyor", (await body.innerText()).includes("tengri/"));
  await clear();
  await input.fill("cd tengri");
  await input.press("Enter");
  await wait(80);
  const path2 = await page.locator("#prompt-path").innerText();
  check("cd tengri proje dizinine giriyor", path2 === "~/projeler/tengri", path2);
  await clear();
  await input.fill("cat README.md");
  await input.press("Enter");
  await wait(80);
  check("proje README.md okunuyor", (await body.innerText()).includes("Tengri"));
  await input.fill("cd ..");
  await input.press("Enter");
  await wait(60);
  await input.fill("cd ~");
  await input.press("Enter");
  await wait(60);
  check("cd .. ve cd ~ çalışıyor", (await page.locator("#prompt-path").innerText()) === "~");
  await run("grep güvenlik", "eşleşme");
  await run("find tengri", "tengri");
  await run("head hakkimda.txt", "Siber güvenlik");
  await run("tail hakkimda.txt", "sıfır telemetri");
  await run("wc readme.md", "kelime");
  await run("man theme", "theme <tema>");
  await run("theme --help", "theme");
  await run("man bilinmeyen", "kayıt yok");

  // Geçmiş ve kısayollar
  await clear();
  await input.fill("whoami");
  await input.press("Enter");
  await wait(80);
  await input.fill("");
  await input.press("ArrowUp");
  check("ArrowUp geçmişi getiriyor", (await input.inputValue()) === "whoami");
  await input.fill("");
  await input.press("Control+r");
  await wait(50);
  await page.keyboard.type("who");
  await wait(80);
  const preview = await page.locator("#search-preview").innerText();
  check("Ctrl+R ters arama önizlemesi", preview.includes("whoami"), preview);
  await input.press("Enter");
  await wait(120);
  check("Ctrl+R seçimi çalıştırıyor", (await body.innerText()).includes("FERİT"));
  // Ctrl+L
  await input.press("Control+l");
  await wait(50);
  check("Ctrl+L ekranı temizliyor", (await body.innerText()).trim() === "");
  // Ctrl+R önizleme yerelleştirmesi (TR / EN)
  await clear();
  await input.fill("whoami");
  await input.press("Enter");
  await wait(80);
  await input.fill("");
  await input.press("Control+r");
  await wait(50);
  await page.keyboard.type("who");
  await wait(80);
  const previewTr = await page.locator("#search-preview").innerText();
  check("Ctrl+R önizleme Türkçe", previewTr === "ara: whoami", previewTr);
  // Açık önizleme dil değişince yeniden çizilmeli
  await page.locator("#lang-btn").click();
  await wait(100);
  const previewLive = await page.locator("#search-preview").innerText();
  check("Ctrl+R önizleme dil değişince İngilizceye döner", previewLive === "search: whoami", previewLive);
  await page.locator("#lang-btn").click();
  await wait(100);
  await input.press("Escape");
  await wait(50);
  await input.fill("");
  // İngilizce sitede aynı akış
  await input.fill("lang en");
  await input.press("Enter");
  await wait(120);
  await clear();
  await input.fill("whoami");
  await input.press("Enter");
  await wait(80);
  await input.fill("");
  await input.press("Control+r");
  await wait(50);
  await page.keyboard.type("who");
  await wait(80);
  const previewEn = await page.locator("#search-preview").innerText();
  check("Ctrl+R önizleme İngilizce", previewEn === "search: whoami", previewEn);
  await input.press("Escape");
  await wait(50);
  await input.fill("");
  await input.fill("lang tr");
  await input.press("Enter");
  await wait(120);
  await clear();

  // Tab tamamlama
  await input.fill("who");
  await input.press("Tab");
  await wait(40);
  check("Tab tamamlama çalışıyor", (await input.inputValue()).startsWith("whoami"), await input.inputValue());
  await input.fill("");

  // Dil değiştirme
  await run("lang en", "Language set to English");
  check("lang en html lang attribute", (await page.evaluate(() => document.documentElement.lang)) === "en");
  check("lang en meta description güncelleniyor", (await page.evaluate(() => document.querySelector('meta[name="description"]')?.getAttribute("content") ?? "")).includes("security architect"));
  check("lang en sr-doc içeriği İngilizce", await page.evaluate(() => (document.querySelector("#sr-doc")?.textContent ?? "").includes("Projects")));
  check("lang en help butonu TR oldu", (await page.locator("#lang-btn").innerText()) === "TR");
  await run("whoami", "Security Architect");
  await run("help", "COMMANDS");
  await run("lang tr", "Dil Türkçe");
  check("lang tr html lang attribute", (await page.evaluate(() => document.documentElement.lang)) === "tr");
  await clear();
  await page.locator("#lang-btn").click();
  await wait(80);
  check("dil butonu İngilizceye geçiyor", (await page.evaluate(() => document.documentElement.lang)) === "en");
  await page.locator("#lang-btn").click();
  await wait(80);
  check("dil butonu Türkçeye dönüyor", (await page.evaluate(() => document.documentElement.lang)) === "tr");

  // Anlık dil değişimi: ekrandaki mevcut çıktılar da yenilenmeli
  await clear();
  await run("whoami", "Güvenlik Mimarı");
  await page.locator("#lang-btn").click();
  await wait(100);
  check("dil değişince ekrandaki whoami anında İngilizceye döner", (await body.innerText()).includes("Security Architect"));
  check("dil değişince eski Türkçe metin kalmaz", !(await body.innerText()).includes("Güvenlik Mimarı"));
  await page.locator("#lang-btn").click();
  await wait(100);
  check("dil geri dönünce whoami anında Türkçeye döner", (await body.innerText()).includes("Güvenlik Mimarı"));

  await clear();
  await run("projects", "Windows Sistem Optimizasyonu");
  await input.fill("lang en");
  await input.press("Enter");
  await wait(100);
  const projEnText = await body.innerText();
  check("dil değişince projects kartları İngilizceye döner", projEnText.includes("Windows System Optimizer") && projEnText.includes("PROJECTS"));
  check("dil değişince eski Türkçe proje metni kalmaz", !projEnText.includes("PROJELER"));
  await input.fill("lang tr");
  await input.press("Enter");
  await wait(100);
  check("dil geri dönünce projects tekrar Türkçe", (await body.innerText()).includes("PROJELER"));

  await clear();
  await run("help", "KOMUTLAR");
  await page.locator("#lang-btn").click();
  await wait(100);
  const helpEnText = await body.innerText();
  check("dil değişince help menüsü anında İngilizceye döner", helpEnText.includes("COMMANDS") && !helpEnText.includes("KOMUTLAR"));
  await page.locator("#lang-btn").click();
  await wait(100);

  await clear();
  await run("skills", "YETENEKLER");
  await page.locator("#lang-btn").click();
  await wait(100);
  check("dil değişince skills anında İngilizceye döner", (await body.innerText()).includes("SKILLS"));
  await page.locator("#lang-btn").click();
  await wait(100);

  await clear();
  await run("career", "KARİYER");
  await page.locator("#lang-btn").click();
  await wait(100);
  check("dil değişince career anında İngilizceye döner", (await body.innerText()).includes("CAREER"));
  await page.locator("#lang-btn").click();
  await wait(100);

  await clear();
  await run("neofetch", "2019'dan beri");
  await page.locator("#lang-btn").click();
  await wait(100);
  check("dil değişince neofetch anında İngilizceye döner", (await body.innerText()).includes("coding since 2019"));
  await page.locator("#lang-btn").click();
  await wait(100);

  await clear();
  await run("sudo", "sudoers");
  await page.locator("#lang-btn").click();
  await wait(100);
  check("dil değişince sudo mesajı anında İngilizceye döner", (await body.innerText()).includes("is not in the sudoers file"));
  await page.locator("#lang-btn").click();
  await wait(100);
  check("dil geri dönünce sudo mesajı Türkçe", (await body.innerText()).includes("sudoers dosyasında değil"));

  await clear();
  await run("banner", "███████");
  await clear();
  await run("whoami", "FERİT");

  // Tema / matrix / crt / sound
  await run("theme green", "green");
  check("theme green body sınıfı", await page.evaluate(() => document.body.classList.contains("theme-green")));
  await run("theme red", "red");
  check("theme red body sınıfı kalkıyor", await page.evaluate(() => !document.body.classList.contains("theme-green")));
  await clear();
  await page.locator('[data-toggle="theme"]').click();
  await wait(80);
  check("TEMA butonu yeşile geçiyor", await page.evaluate(() => document.body.classList.contains("theme-green")));
  await page.locator('[data-toggle="theme"]').click();
  await wait(80);
  check("TEMA butonu amber'a geçiyor", await page.evaluate(() => document.body.classList.contains("theme-amber")));
  await page.locator('[data-toggle="theme"]').click();
  await wait(80);
  check("TEMA butonu cyan'a geçiyor", await page.evaluate(() => document.body.classList.contains("theme-cyan")));
  await page.locator('[data-toggle="theme"]').click();
  await wait(80);
  check("TEMA butonu açık temaya geçiyor", await page.evaluate(() => document.body.classList.contains("theme-light")));
  await page.locator('[data-toggle="theme"]').click();
  await wait(80);
  check("TEMA butonu beşe tamamlanıp kırmızıya dönüyor", await page.evaluate(() => !document.body.classList.contains("theme-green") && !document.body.classList.contains("theme-amber") && !document.body.classList.contains("theme-cyan") && !document.body.classList.contains("theme-light")));
  await run("matrix", "Matrix");
  check("matrix body sınıfı", await page.evaluate(() => document.body.classList.contains("matrix-on")));
  await run("matrix", "kapatıldı");
  await run("crt", "CRT");
  check("crt body sınıfı", await page.evaluate(() => document.body.classList.contains("crt")));
  await run("crt", "CRT");
  await run("sound", "sesleri");
  check("ses durumu güncelleniyor", (await page.locator("#status-sound").innerText()).includes("AÇIK"));
  await run("sound", "sesleri");
  await run("theme amber", "amber");
  await run("theme cyan", "cyan");
  await run("theme red", "red");
  await run("theme green", "green");
  await run("reset", "Ayarlar sıfırlandı");
  check("reset temasını kırmızıya döndürdü", await page.evaluate(() => !document.body.classList.contains("theme-green")));
  check("reset geçmişi temizledi", await page.evaluate(() => { const h = localStorage.getItem("ferit-history"); return !h || JSON.parse(h).length === 0; }));
  await clear();

  // Tıklanabilir komut & chip
  await clear();
  await input.fill("help");
  await input.press("Enter");
  await wait(80);
  await page.locator('.cmd-link[data-run="whoami"]').click();
  await wait(100);
  check("help içindeki tıklanabilir komut çalışıyor", (await body.innerText()).includes("FERİT"));
  await clear();
  await page.locator('.chip[data-cmd="projects"]').click();
  await wait(80);
  check("hızlı komut chip'i çalışıyor", (await body.innerText()).includes("PROJELER"));

  // Async komutlar
  await clear();
  await input.fill("scan 10.0.0.1");
  await input.press("Enter");
  await wait(1800);
  const scanText = await body.innerText();
  check("scan tamamlanıyor", scanText.includes("açık") && scanText.includes("demo"));
  await clear();
  await input.fill("hack");
  await input.press("Enter");
  await wait(2600);
  const hackText = await body.innerText();
  check("hack akışı tamamlanıyor", hackText.includes("erişim sağlandı"));
  await clear();
  await input.fill("snake");
  await input.press("Enter");
  await wait(300);
  const snakeText = await body.innerText();
  check("snake oyunu başlıyor", snakeText.includes("SNAKE") && snakeText.includes("skor"));
  const snakeDisabled = await input.isDisabled();
  check("snake sırasında input kilitleniyor", snakeDisabled);
  await page.keyboard.press("Escape");
  await wait(100);
  check("snake ESC ile kapanıyor", !(await input.isDisabled()));

  check("sayfada JS hatası yok", pageErrors.length === 0, pageErrors.join(" | "));
  check("konsolda hata yok", consoleErrors.length === 0, consoleErrors.join(" | "));

  // Mobil
  console.log("\n[5/5] Mobil görünüm testi...");
  const enCtx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "en-US" });
  const ep = await enCtx.newPage();
  await ep.goto(base, { waitUntil: "domcontentloaded" });
  await ep.waitForSelector(".boot-overlay").catch(() => {});
  await ep.keyboard.press("Space");
  await ep.waitForSelector(".boot-overlay", { state: "detached", timeout: 12000 }).catch(() => {});
  await wait(150);
  check("en-US tarayıcıda varsayılan dil EN", (await ep.evaluate(() => document.documentElement.lang)) === "en");
  await enCtx.close();

  const mobile = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: "tr-TR" });
  const mp = await mobile.newPage();
  await mp.goto(base, { waitUntil: "domcontentloaded" });
  await mp.waitForSelector(".boot-overlay").catch(() => {});
  await mp.keyboard.press("Space");
  await mp.waitForSelector(".boot-overlay", { state: "detached", timeout: 12000 }).catch(() => {});
  await wait(300);
  const overflow = await mp.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  check("mobilde yatay taşma yok", overflow <= 1, `${overflow}px`);
  check("mobilde terminal görünüyor", await mp.locator(".terminal").isVisible());
  await mobile.close();

  // Accessibility (axe)
  console.log("\n[6/6] Erişilebilirlik (axe) testi...");
  const axeCtx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "tr-TR" });
  const ap = await axeCtx.newPage();
  await ap.goto(base + "/?noboot", { waitUntil: "domcontentloaded" });
  await wait(500);
  const axe = await new AxeBuilder({ page: ap })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
    .analyze();
  const serious = axe.violations.filter((v) => ["critical", "serious"].includes(v.impact));
  check(
    "axe kritik/ciddi ihlal yok",
    serious.length === 0,
    serious.map((v) => `${v.id}(${v.nodes.length})`).join(", ")
  );
  check("axe toplam ihlal 0", axe.violations.length === 0, axe.violations.map((v) => v.id).join(", "));
  await axeCtx.close();

  await browser.close();
}

main()
  .catch((err) => {
    console.error("\nTEST HATASI:", err);
    results.push({ name: "test runner", pass: false, detail: String(err) });
  })
  .finally(() => {
    if (viteProc) viteProc.kill();
    const passed = results.filter((r) => r.pass).length;
    const failed = results.filter((r) => !r.pass);
    console.log(`\n────────────────────────────────────────────`);
    console.log(`SONUÇ: ${passed} geçti, ${failed.length} kaldı`);
    if (failed.length) {
      console.log("KALANLAR:");
      failed.forEach((f) => console.log(`  - ${f.name}${f.detail ? " — " + f.detail : ""}`));
    }
    process.exit(failed.length ? 1 : 0);
  });
