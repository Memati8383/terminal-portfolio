export type Project = {
  id: string;
  name: string;
  category: string;
  categoryEn: string;
  desc: string;
  descEn: string;
  stack: string;
  link: string;
  demo?: string;
};

export const PROJECTS: Project[] = [
  {
    id: "tengri",
    name: "Tengri",
    category: "Windows Sistem Optimizasyonu",
    categoryEn: "Windows System Optimizer",
    desc: "80 ince ayar, 92 belgelenmiş registry anahtarı, MFT disk analizi, medya adası ve ICMP gecikme ölçümü. Portatif, sıfır telemetri.",
    descEn: "80 tweaks, 92 documented registry keys, MFT disk analysis, media island and ICMP latency measurement. Portable, zero telemetry.",
    stack: "C++17 · Dear ImGui · DirectX 11",
    link: "https://github.com/Memati8383/Tengri",
  },
  {
    id: "argus",
    name: "argus",
    category: "OSINT & Keşif Konsolu",
    categoryEn: "OSINT & Recon Console",
    desc: "Domain, IP, e-posta, telefon, kullanıcı adı (107 site) ve kişi taraması; saldırı yüzeyi, proxy yöneticisi ve Kali cephaneliği.",
    descEn: "Domain, IP, email, phone, username (107 sites) and person scans; attack surface, proxy manager and Kali arsenal.",
    stack: "Python 3.10+ · Sıfır bağımlılık",
    link: "https://github.com/Memati8383/argus",
  },
  {
    id: "nirengi",
    name: "nirengi",
    category: "Türkiye Açık Veri Haritası",
    categoryEn: "Türkiye Open-Data Map",
    desc: "Deprem, uçak, uydu, hava, trafik ve resmî yayınları tek haritada toplayan sunucusuz veri panosu. 19 katman, 18 kaynak.",
    descEn: "Serverless data dashboard combining earthquakes, aircraft, satellites, weather, traffic and official feeds on one map. 19 layers, 18 sources.",
    stack: "Python · MapLibre · Statik site",
    link: "https://github.com/Memati8383/nirengi",
    demo: "https://memati8383.github.io/nirengi",
  },
  {
    id: "erlik",
    name: "erlik",
    category: "Android Filo Komuta Paneli",
    categoryEn: "Android Fleet Command",
    desc: "Win32 + DirectX 11 + Dear ImGui ile çizilen tek EXE masaüstü konsolu: canlı ekran, kumanda, dosya, konum, APK üretimi, tünel yönetimi.",
    descEn: "Single-EXE desktop console drawn with Win32 + DirectX 11 + Dear ImGui: live screen, remote control, files, location, APK build and tunnel management.",
    stack: "C++17 · Win32 · DirectX 11 · ImGui",
    link: "https://github.com/Memati8383/erlik",
    demo: "https://erlik-panel.erlik-menu.workers.dev/",
  },
  {
    id: "hackkeys",
    name: "HackKeys",
    category: "Çevrimdışı Android Klavyesi",
    categoryEn: "Offline Android Keyboard",
    desc: "Terminal, SSH ve kod yazımı için geliştirici odaklı, tamamen çevrimdışı klavye. Ağ izni yok, sıfır bağımlılık.",
    descEn: "Developer-focused, fully offline keyboard for terminal, SSH and coding. No network permission, zero dependencies.",
    stack: "Kotlin · Android IME",
    link: "https://github.com/Memati8383/HackKeys",
  },
  {
    id: "kadraj",
    name: "kadraj",
    category: "Yerel Video Atölyesi",
    categoryEn: "Local Video Studio",
    desc: "Tauri 2 masaüstü kabuğu, Remotion 4 render hattı ve Türkçe TTS motorları. Bulut yok, hesap yok.",
    descEn: "Tauri 2 desktop shell, Remotion 4 render pipeline and Turkish TTS engines. No cloud, no account.",
    stack: "Tauri 2 · Remotion 4 · Rust · TypeScript",
    link: "https://github.com/Memati8383/kadraj",
    demo: "https://memati8383.github.io/kadraj/",
  },
  {
    id: "proxyscraper",
    name: "ProxyScraper",
    category: "Proxy Stüdyosu",
    categoryEn: "Proxy Studio",
    desc: "48 kaynaktan paralel proxy toplayan, HTTP/HTTPS/SOCKS4/SOCKS5 doğrulayan, çevrimdışı GeoIP ve tek portlu rotating proxy sunucusu.",
    descEn: "Collects proxies from 48 sources in parallel, verifies HTTP/HTTPS/SOCKS4/SOCKS5, includes offline GeoIP and a single-port rotating proxy server.",
    stack: "Rust · Tokio · Slint",
    link: "https://github.com/Memati8383/ProxyScraper",
  },
  {
    id: "silgi",
    name: "silgi",
    category: "Windows Kaldırıcı",
    categoryEn: "Windows Uninstaller",
    desc: "Hızlı, yerel ve güvenli uygulama kaldırıcı ve sistem temizleyici. Karantina, kalıntı tarayıcı, başlangıç yöneticisi.",
    descEn: "Fast, local and safe uninstaller plus system cleaner. Quarantine, leftovers scanner and startup manager.",
    stack: "Rust · Slint",
    link: "https://github.com/Memati8383/silgi",
  },
  {
    id: "mcu",
    name: "turkish-mcu-assistant",
    category: "Gömülü Türkçe Asistan",
    categoryEn: "Embedded Turkish Assistant",
    desc: "ESP32 ve ESP8266 için çevrimdışı, 51 KB int8 nicemlenmiş Türkçe niyet sınıflandırıcı. Cihazda harici kütüphane yok.",
    descEn: "Offline 51 KB int8 quantized Turkish intent classifier for ESP32 and ESP8266. No external libraries on device.",
    stack: "C · Arduino · Python",
    link: "https://github.com/Memati8383/turkish-mcu-assistant",
  },
];

export const EMAIL = "akdemirferit608@gmail.com";

export const COMMANDS = [
  "help",
  "whoami",
  "about",
  "projects",
  "project",
  "skills",
  "career",
  "contact",
  "social",
  "mail",
  "cv",
  "github",
  "stats",
  "neofetch",
  "tree",
  "cat",
  "theme",
  "matrix",
  "crt",
  "scan",
  "nmap",
  "hack",
  "sound",
  "snake",
  "fortune",
  "cowsay",
  "banner",
  "date",
  "echo",
  "history",
  "lang",
  "dil",
  "man",
  "cd",
  "grep",
  "find",
  "head",
  "tail",
  "wc",
  "clear",
  "reset",
  "sudo",
  "exit",
];

export const THEMES = ["red", "green", "amber", "cyan", "light"] as const;
export type Theme = (typeof THEMES)[number];

export const FS_FILES: Record<string, string> = {
  "hakkimda.txt": "Siber güvenlik, otomasyon ve sistem programlama kesişiminde açık kaynak araçlar geliştiriyorum.\nOkunur kod, çalışan çıktı, sıfır telemetri.",
  "iletisim.txt": `E-posta: ${EMAIL}\nGitHub: https://github.com/Memati8383\nInstagram: https://instagram.com/ferit22901\nSite: https://memati8383.github.io/terminal-portfolio/`,
  "projeler.txt": "8+ aktif proje: Tengri, argus, nirengi, erlik, HackKeys, kadraj, ProxyScraper, silgi.\nDetay için: projects",
  "readme.md": "# Ferit Terminal Portfolio\nVite + TypeScript ile yazılmış, sıfır framework bağımlılıklı etkileşimli terminal portfolyosu.\nKomutlar için: help",
  ".bashrc": "export THEME=red\nexport TELEMETRY=0\nalias hack='echo iyi deneme'\nalias sudo='echo ferit sudoers degil'",
  ".gizli": "Tebrikler, gizli dosyayı buldun. Anahtar: FERIT{terminal_ruhu}\nİpucu: 'hack' ve 'snake' komutlarını dene.",
};

export const FORTUNES_EN = [
  "Readable code, working output, zero telemetry.",
  "Security is a habit, not a product.",
  "The best interface is the one the user never has to think about.",
  "A tool that runs locally beats one lost in the cloud.",
  "You cannot optimize a system you do not understand.",
  "A terminal is always open.",
];

export const FORTUNES = [
  "Okunur kod, çalışan çıktı, sıfır telemetri.",
  "Güvenlik bir ürün değil, alışkanlıktır.",
  "En iyi arayüz, kullanıcıyı düşündürmeyen arayüzdür.",
  "Yerel çalışan bir araç, bulutta kaybolan bir araçtan iyidir.",
  "Anlamadığın sistemi optimize edemezsin.",
  "Bir terminal her zaman açıktır.",
];
