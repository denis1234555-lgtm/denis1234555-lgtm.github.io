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
  // 網頁版下架後，遊戲本體放在 _src/index.html（根目錄的 index.html 只是 App Store 介紹頁）
  const src = f === 'index.html' && fs.existsSync(path.join(ROOT, '_src', f)) ? path.join(ROOT, '_src', f) : path.join(ROOT, f);
  if (fs.existsSync(src)) fs.copyFileSync(src, path.join(WWW, f));
}
if (!fs.readFileSync(path.join(WWW, 'index.html'), 'utf8').includes('const SCN_OBJ')) throw new Error('拿到的 index.html 不是遊戲本體（可能是介紹頁），請確認 _src/index.html 存在');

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

// 4 兒童類 App 不能有第三方統計：App 裡完全不載入 GoatCounter
must("if(localStorage.getItem('ddn-nostat')==='1')return;", "if(localStorage.getItem('ddn-nostat')==='1'||window.DDN_APP)return;");

// 5 App 版拿掉解鎖碼輸入畫面（之後改用 App 內購買）
must('<p class="note">已經有解鎖碼的家長，在下面輸入就能開啟。</p>', '<p class="note">App 內購買功能準備中，敬請期待。</p>');
must('<p class="hz-note">已經有 DDH 開頭主角解鎖碼的家長，在下面輸入就能開啟。</p>', '<div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin:6px 0"><button class="btn small" data-iap="h" type="button">購買我的主角</button><button class="btn small ghost" data-iap="restore" type="button">恢復購買</button></div><p class="hz-note iapMsg" aria-live="polite"></p>');
must('</head>', `<style>
/* App 版不顯示：解鎖碼輸入、放到桌面、方案價目表、統計開關 */
.code-row,label[for="codeInput"],#codeMsg,.hz-code,#hzCodeMsg,#installCard,#installSheet,.plan-list,#lockPlan,label.nostat,#rankBlock,.pk-card[data-g="rank"]{display:none!important}
/* iPhone 瀏海／動態島：全螢幕的畫面從狀態列下方開始，按鈕才不會被擋住 */
#printView,.mb-ov,.mv-ov,.co-ov,.calm-ov,.eye-ov,.sl-ov,.hs-ov,.tl-ov,.pkx-dex{top:env(safe-area-inset-top,0px)!important}
.pk-lock,.pk-ask,.al-show,.wcard,.fr-name,.hz-pay,.hz-pv,.cl-alb,.lv-ov,.co-lock,.tc-ov,.cert-ov,.kid-ov,.ls-ov,.move-box{padding-top:max(16px,env(safe-area-inset-top,0px))!important;padding-bottom:max(16px,env(safe-area-inset-bottom,0px))!important}
#ddnSB{position:fixed;left:0;right:0;top:0;height:env(safe-area-inset-top,0px);background:#FFF6E0;z-index:2147483000;pointer-events:none}
</style>
</head>`);
// 價目表拿掉後，說明文字也一起改
must('免費版的 25 個主題都可以一直玩。想玩更多，可以選這些方案：', '免費版的 25 個主題都可以一直玩。');
must('一次買斷，不用月費。每個鎖住的主題都可以先免費試玩 3 題。', '每個鎖住的主題都可以先免費試玩 3 題。');
must("'<p class=\"note\">購買連結即將推出。</p>'", "''");

// 5b App 版還沒有網站上的分級方案：價目、方案名稱都改成「進階版」，之後接 App 內訂閱
must('<span>標準版 $149 開放 45 個主題；完整版 $299 有 69 個主題和跨能力挑戰；幼小銜接版 $399 再多 22 個升小一主題。想印紙本學習單，可以選含列印的方案。</span>', '<span>免費版 25 個主題可以一直玩。進階版有更多主題、跨能力挑戰、幼小銜接專區和列印學習單。</span>');
must('🔒 開啟「完整版＋列印學習單」或「幼小銜接版＋列印學習單」，就能列印學習單', '🔒 開啟進階版就能列印學習單');
must('<small class="note">⭐ 含列印的方案</small>', '<small class="note">⭐ 進階版</small>');
must('⭐ 完整版</small>', '⭐ 進階版</small>');
must('開啟完整版後，就能看到每週的學習報告', '開啟進階版後，就能看到每週的學習報告');
must('🔒 完整版</span>', '🔒 進階</span>');
must("'🔒 完整版'", "'🔒 進階'");
must('這是「幼小銜接版」的內容', '這是進階版的內容');
must('下面 19 個主題是「幼小銜接版＋列印學習單」的內容', '下面 19 個主題是進階版的內容');
must("const EZL_TIER_NAME = ['免費版', '標準版', '完整版', '幼小銜接版', '幼小銜接版＋列印學習單'];", "const EZL_TIER_NAME = ['免費版', '進階版', '進階版', '進階版', '進階版'];");
// 網站用語改成 App 用語
must('紀錄只存在這台裝置的瀏覽器裡，換手機或清除瀏覽器資料就會不見。', '紀錄只存在這台裝置裡，刪除 App 就會不見。');
must('換手機或清除瀏覽器資料前', '換手機或刪除 App 前');
must('本網站的題目', '本 App 的題目');

// 6 家長驗證：打開外部連結、購買之前，要先答對大人才會的乘法題（Apple 兒童類規定）
must('</body>', `<script>
(function () {
  var sb = document.createElement('div'); sb.id = 'ddnSB'; document.body.appendChild(sb);
  var W = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
  window.ddnParentGate = function () {
    return new Promise(function (done) {
      var a = 3 + Math.floor(Math.random() * 7), b = 3 + Math.floor(Math.random() * 7);
      var m = document.createElement('div');
      m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true');
      m.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;padding:20px';
      m.innerHTML = '<div style="background:#FFF6E0;border-radius:18px;padding:22px 20px;max-width:340px;width:100%;text-align:center;font-family:inherit;color:#4a3b2a">'
        + '<h3 style="margin:0 0 6px">請家長回答</h3>'
        + '<p style="margin:0 0 14px;font-size:15px">接下來的內容要請爸爸媽媽確認</p>'
        + '<p style="margin:0 0 10px;font-size:20px;font-weight:700">' + W[a] + ' 乘以 ' + W[b] + ' 等於多少？</p>'
        + '<input id="pgIn" type="number" inputmode="numeric" aria-label="答案" style="font-size:22px;width:120px;text-align:center;padding:6px;border-radius:10px;border:2px solid #c9b48a">'
        + '<p id="pgMsg" style="min-height:20px;margin:8px 0;color:#b8341a;font-size:14px"></p>'
        + '<div style="display:flex;gap:10px;justify-content:center"><button id="pgNo" class="btn ghost small">取消</button><button id="pgOk" class="btn small">確定</button></div></div>';
      document.body.appendChild(m);
      var input = m.querySelector('#pgIn'); setTimeout(function () { input.focus(); }, 50);
      function end(ok) { m.remove(); done(ok); }
      m.querySelector('#pgNo').onclick = function () { end(false); };
      m.querySelector('#pgOk').onclick = function () {
        if (+input.value === a * b) end(true);
        else { m.querySelector('#pgMsg').textContent = '答案不對喔'; setTimeout(function () { end(false); }, 900); }
      };
      input.onkeydown = function (e) { if (e.key === 'Enter') m.querySelector('#pgOk').click(); };
    });
  };
  // App 裡沒有「下載」：存圖、備份檔、PDF 一律改用 iPhone 的分享選單（可以存到檔案、照片或傳 LINE）
  var blobs = {}, mk = URL.createObjectURL;
  URL.createObjectURL = function (o) { var u = mk.call(URL, o); if (o instanceof Blob) blobs[u] = o; return u; };
  function toast(t) { var d = document.createElement('div'); d.textContent = t; d.style.cssText = 'position:fixed;left:50%;bottom:calc(env(safe-area-inset-bottom,0px) + 90px);transform:translateX(-50%);z-index:99999;background:rgba(40,30,20,.88);color:#fff;padding:10px 16px;border-radius:12px;font-size:15px;max-width:86vw;text-align:center'; document.body.appendChild(d); setTimeout(function () { d.remove(); }, 2600); }
  function dataBlob(u) { var i = u.indexOf(','), meta = u.slice(5, i), b64 = /;base64/.test(meta), raw = b64 ? atob(u.slice(i + 1)) : decodeURIComponent(u.slice(i + 1)), a = new Uint8Array(raw.length); for (var k = 0; k < raw.length; k++) a[k] = raw.charCodeAt(k); return new Blob([a], { type: meta.split(';')[0] }); }
  var oc = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () {
    if (!this.hasAttribute('download')) return oc.call(this);
    var u = this.href, b = blobs[u] || (/^data:/.test(u) ? dataBlob(u) : null);
    if (!b) { toast('這個檔案在 App 裡沒辦法儲存'); return; }
    var name = this.getAttribute('download') || 'file', f = new File([b], name, { type: b.type || 'application/octet-stream' });
    if (navigator.canShare && navigator.share && navigator.canShare({ files: [f] })) navigator.share({ files: [f] }).catch(function () {});
    else toast('這台裝置沒辦法儲存檔案');
  };
  // 所有連到外面網站的連結都先過家長驗證
  document.addEventListener('click', function (e) {
    var el = e.target.closest && e.target.closest('a[href]');
    if (!el) return;
    var href = el.getAttribute('href') || '';
    if (!/^(https?:|mailto:|tel:)/i.test(href) || el.dataset.pgOk) return;
    e.preventDefault(); e.stopPropagation();
    window.ddnParentGate().then(function (ok) { if (ok) window.open(el.href, '_blank'); });
  }, true);
})();
</script>
</body>`);
// 主角購買說明原本是「簡單加法」，App 版改用上面的家長驗證
must('function hzPay() {', "function hzPay() { if (window.DDN_APP) { $('hzPay').hidden = false; hzPayInfo(); return; }");


// 7 App 內購買（訂閱進階版、我的主角）：家長專區那一格改由 iap.js 畫，購買結果套用到整個網站
must('  function renderProBox() {\n', "  window.__ddnApply = () => { drawPro(); renderProBox(); renderWeekly(); renderVoices(); renderZone(); renderPrint(); HERO_REV++; heroSync(true); };\n  function renderProBox() {\n    if (window.DDN_APP && window.ddnIAPRender) { window.ddnIAPRender($('proBody'), { heroPaid: heroPaid(), openHero }); return; }\n");
must('<div class="hz-price"><b>NT$39</b>', '<div class="hz-price"><b class="iapHeroPrice">NT$30</b>');
must('每組主角解鎖碼最多可以設定 3 個名字，請確認名字再按完成。', '最多可以設定 3 個名字，請確認名字再按完成。');
must('名字的語音只存在這台裝置，不會公開；每組解鎖碼最多可以設定 3 個名字', '名字的語音只存在這台裝置，不會公開；最多可以設定 3 個名字');
must('一次買斷不是月費；這台裝置的每位小朋友都能各自設定', '買一次永久使用，不是月費；家人共享的裝置也能用');
// 做名字專屬語音：App 版用 Apple 的購買紀錄代替主角解鎖碼
must("const key = store.get('heroKey', ''); if (!key) return { ok: false, reason: 'nokey' };", "const key = store.get('heroKey', ''), iap = window.DDN_APP ? (localStorage.getItem('ddn-heroJws') || '') : ''; if (!key && !iap) return { ok: false, reason: 'nokey' };");
must("const q = new URLSearchParams({ act: 'voice', key, dev: devId(),", "const q = new URLSearchParams({ act: 'voice', key, iap: key ? '' : iap, dev: devId(),");
must("limit: '這組主角解鎖碼已經設定過 3 個名字了（每組最多 3 個），需要再改的話，請聯絡我們。'", "limit: '已經設定過 3 個名字了（最多 3 個），需要再改的話，請聯絡我們。'");
must("revoked: '這組主角解鎖碼已經停用。', full: '這組主角解鎖碼已經在 3 台裝置使用過了。', key: '主角解鎖碼不對，請重新輸入。'", "revoked: '這筆購買已經停用，請聯絡我們。', full: '這筆購買已經在 6 台裝置做過專屬語音了，請聯絡我們。', key: '確認購買紀錄失敗，請到家長專區按「恢復購買」後再試。'");
must("if (r.reason === 'nokey') { pvAskKey(k, sayn); return; }", "if (r.reason === 'nokey') { if (window.DDN_APP) { window.ddnIAP && window.ddnIAP.restore(); r.reason = 'key'; } else { pvAskKey(k, sayn); return; } }");
must("if (r.reason === 'key') store.set('heroKey', '');", "if (r.reason === 'key' && !window.DDN_APP) store.set('heroKey', '');");
must('</body>', '<script>\n' + fs.readFileSync(path.join(__dirname, 'iap.js'), 'utf8') + '\n</script>\n</body>');

fs.writeFileSync(path.join(WWW, 'index.html'), s);
console.log('www 準備完成：', fs.readdirSync(WWW).join(', '));

// 8 修正 iPad 購買失敗（Apple 審查 2.1(b)）：購買外掛原本呼叫 product.purchase(options:)，
//   沒有指定購買視窗要顯示在哪個畫面；改用 Scene 啟動後，iPad 上會跳錯誤。
//   iOS 17 以上改成 purchase(confirmIn: 目前的畫面, options:)。
{
  const SW = path.join(__dirname, 'node_modules/@capgo/native-purchases/ios/Sources/NativePurchasesPlugin/NativePurchasesPlugin.swift');
  let w = fs.readFileSync(SW, 'utf8');
  if (!w.includes('ddnPurchaseScene')) {
    const OLD = 'let result = try await product.purchase(options: purchaseOptions)';
    if (!w.includes(OLD)) throw new Error('prepare.js 找不到購買外掛要改的地方：' + OLD);
    w = w.replace('import StoreKit\n', 'import StoreKit\nimport UIKit\n');
    w = w.replace(OLD, [
      'let result: Product.PurchaseResult',
      '                if #available(iOS 17.0, *), let scene = self.ddnPurchaseScene() {',
      '                    result = try await product.purchase(confirmIn: scene, options: purchaseOptions)',
      '                } else {',
      '                    result = try await product.purchase(options: purchaseOptions)',
      '                }'
    ].join('\n'));
    w += [
      '',
      '// 動動腦小學堂：找出目前顯示中的畫面，讓購買視窗顯示在上面（iPad 需要）',
      'extension NativePurchasesPlugin {',
      '    @MainActor func ddnPurchaseScene() -> UIWindowScene? {',
      '        if let s = self.bridge?.viewController?.view.window?.windowScene { return s }',
      '        let scenes = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }',
      '        return scenes.first(where: { $0.activationState == .foregroundActive }) ?? scenes.first',
      '    }',
      '}',
      ''
    ].join('\n');
    fs.writeFileSync(SW, w);
  }
  if (!fs.readFileSync(SW, 'utf8').includes('purchase(confirmIn: scene')) throw new Error('購買外掛修正沒有套用');
  console.log('購買外掛已修正：iPad 購買視窗指定畫面');
}
