// 把網站（repo 根目錄）複製成 App 用的 www/，並做 App 版專用的調整。
// 在 Codemagic 打包時自動執行：node prepare.js
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');        // 網站檔案所在（repo 根目錄）
const WWW = path.join(__dirname, 'www');
const SITE = 'https://denis1234555-lgtm.github.io/'; // 語音檔放在網站上，App 直接連過去抓（播過會存在手機裡）

fs.rmSync(WWW, { recursive: true, force: true });
fs.mkdirSync(WWW, { recursive: true });
for (const f of ['index.html', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png', 'manifest.webmanifest']) {
  const src = path.join(ROOT, f);
  if (fs.existsSync(src)) fs.copyFileSync(src, path.join(WWW, f));
}

let s = fs.readFileSync(path.join(WWW, 'index.html'), 'utf8');
const must = (from, to) => {
  if (!s.includes(from)) throw new Error('prepare.js 找不到要改的地方：' + from);
  s = s.split(from).join(to);
};

// 1 語音、注音音檔、停用名單：改成連到網站
must("'audio/v/", "'" + SITE + 'audio/v/');
must("'audio/zy/", "'" + SITE + 'audio/zy/');
must('`audio/zy/', '`' + SITE + 'audio/zy/');
must("fetch('revoked.json", "fetch('" + SITE + 'revoked.json');

// 2 App 版不能有外部付款（Apple 規定）：拿掉蝦皮購買連結、綠界贊助
s = s.replace(/const BUY_URL = '[^']*';/, "const BUY_URL = '';");
s = s.replace(/const DONATE_URL = '[^']*';/, "const DONATE_URL = '';");

// 3 標記為 iOS App（之後內購、家長驗證會用到）；App 裡不註冊 service worker
must('<head>', '<head>\n<script>window.DDN_APP = "ios";</script>');
must("navigator.serviceWorker.register('sw.js')", "(window.DDN_APP ? Promise.resolve() : navigator.serviceWorker.register('sw.js'))");

fs.writeFileSync(path.join(WWW, 'index.html'), s);
console.log('www 準備完成：', fs.readdirSync(WWW).join(', '));
