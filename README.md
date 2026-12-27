# Ferit — Terminal Portfolyo

[memati8383.github.io/terminal-portfolio](https://memati8383.github.io/terminal-portfolio/) · **Ferit Akdemir** — Güvenlik Mimarı & Sistem Geliştirici

Etkileşimli terminal portfolyosu. Vite + TypeScript, sıfır runtime bağımlılığı, saf DOM ve CSS.

## Öne çıkanlar

- **Linux boot ekranı** — gerçekçi kernel/donanım/servis logları, `[ OK ]` / `[ INFO ]` / `[ WARN ]`, progress bar, `SYSTEM READY`; tuşla atlanabilir, `?noboot` ile kapatılabilir, `prefers-reduced-motion`'a saygılı.
- **40+ komut** — kimlik, projeler, yetenekler, kariyer, iletişim, CV, dosya sistemi, efektler ve eğlence.
- **Sanal dosya sistemi** — `ls`, `cd`, `cat`, `grep`, `find`, `head`, `tail`, `wc`; proje README'leri ve gizli bir easter egg.
- **Anlık TR / EN** — ekrandaki eski çıktılar dahil her şey tek tıkla yeniden çizilir; ilk ziyarette tarayıcı diline göre otomatik seçim.
- **5 tema** — red, green, amber, cyan ve açık tema (`light`).
- **Kendi sunucunda font** — JetBrains Mono (variable, latin + latin-ext, ~43 KB); dış font isteği yok.
- **Efektler** — Matrix yağmuru, CRT, tuş sesi (WebAudio), hepsi açılıp kapanabilir.
- **Eğlence** — terminalde `snake`, sinematik `hack`, demo `scan`, `cowsay`, `fortune`, `banner`.
- **İki dilli CV** — `/cv.html` (TR) ve `/cv-en.html` (EN), yazdırma düzenli.
- **Erişilebilirlik** — skip-link, semantik landmark'lar, ekran okuyucular için tam metin aynası, ayrı `aria-live`, odak stilleri; otomatik `axe` taraması 0 ihlal.
- **SEO & paylaşım** — canonical, OG/Twitter, JSON-LD, dinamik meta, `robots.txt`, `sitemap.xml`, `llms.txt`.

## Klavye kısayolları

| Tuş | İşlev |
|---|---|
| `Tab` | Komut / proje / dosya tamamlama |
| `↑` `↓` | Komut geçmişi |
| `Ctrl+R` | Geçmişte ters arama |
| `Ctrl+L` | Ekranı temizle |
| `Ctrl+C` | Çalışan işlemi iptal et |

## Kurulum

Node.js 18+ gerekir.

```bash
npm install
npm run dev       # geliştirme sunucusu
npm run build     # üretim derlemesi (dist/)
npm run preview   # derlemeyi önizle
npm run typecheck # tsc --noEmit
npm run test:unit # Vitest birim testleri (20 test)
npm test          # Vitest + preview + Playwright + axe (142 E2E testi)
```

## Yapı

```
index.html          giriş HTML + SEO / JSON-LD
src/main.ts         terminal runtime: durum, komutlar, giriş, efektler
src/core.ts         saf yardımcılar (HTML kaçışı, komut ayrıştırma, geçmiş, tamamlama)
src/manual.ts       komut kılavuzları (TR/EN man sayfaları)
src/filesystem.ts   dosya tarama / grep / find yardımcıları
src/snake.ts        terminal yılan oyunu
src/*.test.ts       Vitest birim testleri (core + modüller)
src/data.ts         projeler, dosya sistemi, temalar, sabitler
src/boot.ts         Linux açılış animasyonu (BOOT_LINES + timing)
src/accessible.ts   ekran okuyucular için semantik portfolyo aynası
src/style.css       tema, terminal, boot ekranı stilleri
public/cv.html      yazdırılabilir özgeçmiş (TR)
public/cv-en.html   yazdırılabilir özgeçmiş (EN)
public/             robots, sitemap, llms.txt, favicon, og-image
scripts/test.mjs    Playwright + axe tabanlı uçtan uca test paketi
```

## Özelleştirme

- **Projeler / dosyalar / temalar:** `src/data.ts` (`PROJECTS`, `FS_FILES`, `THEMES`).
- **Boot akışı:** `src/boot.ts` içindeki `BOOT_LINES` ve `speed` / `readyDelay` alanları.
- **Renkler ve stiller:** `src/style.css` başındaki CSS değişkenleri; yeni tema için `body.theme-<ad>`.
- **Komutlar:** `src/main.ts` içindeki `execute` switch'i; kılavuz metni `src/manual.ts`, birim testi `src/modules.test.ts`.
- **CV:** `public/cv.html` ve `public/cv-en.html` bağımsız tek dosyalardır.

## Test ve doğrulama

- **Birim:** `src/core.test.ts` + `src/modules.test.ts` — 20 test (HTML kaçışı, ayrıştırma, geçmiş, tamamlama, man sayfaları, dosya arama, veri bütünlüğü).
- **Uçtan uca:** `scripts/test.mjs` — 142 kontrol: boot, komutlar, dosya sistemi, geçmiş, Tab, TR/EN canlı geçiş, temalar, reset, XSS, mobil taşma, CV sayfaları, SEO meta, yapısal erişilebilirlik ve `axe` WCAG 2.2 A/AA taraması.
- **Tip güvenliği:** `strict`, `noUnusedLocals`, `noUnusedParameters`, `noFallthroughCasesInSwitch`.

## Erişilebilirlik

- Klavye ile tam kullanım, görünür odak, skip-link.
- Terminal çıktısı semantik bir aynayla (`src/accessible.ts`) gerçek başlık, bölüm ve listelere dönüşür.
- Dil değişiminde `aria-label`, `lang` ve meta etiketleri güncellenir.
- `prefers-reduced-motion` açıkken boot ve matrix kapalı başlar.

## Teknoloji

TypeScript · Vite · HTML · CSS · Vitest · Playwright · axe-core (test)

## Lisans

MIT — bkz. [LICENSE](LICENSE).

## İletişim

E-posta: [akdemirferit608@gmail.com](mailto:akdemirferit608@gmail.com) · GitHub: [Memati8383](https://github.com/Memati8383)
