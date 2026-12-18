/* 動動腦小學堂 App 版：Apple App 內購買（訂閱「進階版」、買一次「我的主角」）
 * 只會放進 App 版的 index.html（prepare.js 注入），網站版沒有這段。
 * 開通狀態以 Apple 的購買紀錄為準：每次打開 App、回到前景、買完、恢復購買都會重新確認。 */
(function () {
  var NP = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.NativePurchases;
  var ID = { m: 'tw.dongdongnao.kids.pro.monthly', y: 'tw.dongdongnao.kids.pro.yearly', h: 'tw.dongdongnao.kids.hero' };
  var EULA = 'https://www.apple.com/legal/internet-services/itunes/dev/stdeula/';
  var PRIVACY = 'https://denis1234555-lgtm.github.io/privacy.html';
  var S = { prod: {}, sub: '', subExp: '', subEnd: false, hero: false, busy: false, msg: '' };
  var set = function (k, v) { try { localStorage.setItem('ddn-' + k, JSON.stringify(v)); } catch (e) {} };
  var get = function (k, d) { try { var v = localStorage.getItem('ddn-' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } };
  var esc = function (t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var price = function (k, d) { var p = S.prod[ID[k]]; return p && p.priceString ? p.priceString : d; };
  function apply() { try { window.__ddnApply && window.__ddnApply(); } catch (e) {} paintHeroPrice(); }
  function paintHeroPrice() { document.querySelectorAll('.iapHeroPrice').forEach(function (x) { x.textContent = price('h', 'NT$30'); }); }

  // 依照 Apple 的購買紀錄，算出這台裝置開了什麼
  function fromPurchases(list) {
    var now = Date.now(), sub = '', exp = '', end = false, hero = false, heroJws = '';
    (list || []).forEach(function (t) {
      if (!t || t.revocationDate) return;
      if (t.productIdentifier === ID.h) { hero = true; if (t.jwsRepresentation) heroJws = t.jwsRepresentation; return; }
      if (t.productIdentifier === ID.m || t.productIdentifier === ID.y) {
        var live = t.isActive !== false && (!t.expirationDate || new Date(t.expirationDate).getTime() > now);
        if (live && (!sub || t.productIdentifier === ID.y)) { sub = t.productIdentifier; exp = t.expirationDate || ''; end = t.willCancel === true || !!(t.renewalInfo && t.renewalInfo.willAutoRenew === false); }
      }
    });
    S.sub = sub; S.subExp = exp; S.subEnd = end; S.hero = hero;
    set('proLevel', sub ? 3 : 0); set('printOK', !!sub); set('heroIAP', hero);
    if (heroJws) try { localStorage.setItem('ddn-heroJws', heroJws.split('.')[1] || ''); } catch (e) {}
    if (!hero) try { localStorage.removeItem('ddn-heroJws'); } catch (e) {}
    apply();
  }
  async function refresh() {
    if (!NP) return;
    try { var r = await NP.getPurchases({ onlyCurrentEntitlements: true }); fromPurchases(r && r.purchases); } catch (e) {}
  }
  async function loadProducts() {
    if (!NP) return;
    try {
      var a = await NP.getProducts({ productIdentifiers: [ID.m, ID.y], productType: 'subs' });
      var b = await NP.getProducts({ productIdentifiers: [ID.h], productType: 'inapp' });
      (a.products || []).concat(b.products || []).forEach(function (p) { S.prod[p.identifier] = p; });
    } catch (e) {}
    apply();
  }

  // 購買：先過家長驗證，再交給 Apple
  async function buy(k) {
    if (!NP) { say('這台裝置不能購買，請更新 iOS 後再試。'); return; }
    if (S.busy) return;
    var ok = window.ddnParentGate ? await window.ddnParentGate() : false;
    if (!ok) return;
    S.busy = true; say('正在連到 App Store，請稍等…');
    var opt = { productIdentifier: ID[k], productType: k === 'h' ? 'inapp' : 'subs', quantity: 1 };
    var skip = function (e) { return /cancel|pending|deferred|ask/i.test(String((e && (e.message || e.code)) || '')); };
    try {
      try { await NP.purchaseProduct(opt); }
      catch (e1) {
        // 第一次沒成功（不是按取消）：重新向 App Store 取得商品，再試一次
        if (skip(e1)) throw e1;
        await loadProducts();
        await new Promise(function (r) { setTimeout(r, 800); });
        await NP.purchaseProduct(opt);
      }
      await refresh();
      say(k === 'h' ? '🎉 「我的主角」開啟成功！到主角設計室幫孩子設計主角吧。' : '🎉 進階版開啟成功！全部主題都可以玩了，謝謝你的支持。');
      if (k === 'h') { var P = document.getElementById('hzPay'); if (P) P.hidden = true; }
    } catch (e) {
      var m = String((e && (e.message || e.code)) || '');
      say(/cancel/i.test(m) ? '已經取消，沒有扣款。' : /pending|deferred|ask/i.test(m) ? '購買正在等待核准（例如「購買前詢問」），核准後會自動開啟。' : '購買沒有完成，沒有扣款。請確認已登入 Apple ID、網路正常後再試一次。' + (m ? '（' + m.slice(0, 80) + '）' : ''));
    }
    S.busy = false; apply();
  }
  async function restore() {
    if (!NP || S.busy) return;
    S.busy = true; say('正在向 App Store 確認購買紀錄…');
    try { await NP.restorePurchases(); } catch (e) {}
    await refresh(); S.busy = false;
    say(S.sub || S.hero ? '✅ 已經恢復你的購買。' : '這個 Apple ID 沒有找到購買紀錄。');
    apply();
  }
  async function manage() { try { await NP.manageSubscriptions(); } catch (e) { say('請到 iPhone「設定」→ 點最上方你的名字 →「訂閱項目」管理。'); } }
  function say(t) { S.msg = t; document.querySelectorAll('.iapMsg').forEach(function (x) { x.textContent = t; }); }

  // 家長專區「進階版」那一格（取代網站版的方案表＋解鎖碼）
  window.ddnIAPRender = function (el, c) {
    var yP = price('y', 'NT$690'), mP = price('m', 'NT$90'), hP = price('h', 'NT$30');
    var exp = S.subExp ? new Date(S.subExp) : null, pad = function (n) { return (n < 10 ? '0' : '') + n; }, expT = exp && !isNaN(exp) ? (exp.getMonth() + 1) + '/' + exp.getDate() + ' ' + pad(exp.getHours()) + ':' + pad(exp.getMinutes()) : '';
    var top = S.sub
      ? '<p class="pro-ok">✅ 已開啟進階版（' + (S.sub === ID.y ? '年訂閱' : '月訂閱') + '），全部主題、幼小銜接專區、英語小學堂和列印學習單都可以使用。</p>'
        + (expT ? (S.subEnd ? '<p class="note">已經取消續訂，可以用到 ' + expT + '，之後回到免費版（星星和紀錄都會保留）。</p>' : '<p class="note">下次續訂：' + expT + '。可以隨時取消，取消後用到期滿為止。</p>') : '')
        + '<button class="btn small ghost" data-iap="manage" type="button">管理或取消訂閱</button>'
      : '<p class="note">免費版的 25 個主題都可以一直玩。開啟進階版，就能玩全部主題、幼小銜接專區、英語小學堂，還能列印學習單。每個鎖住的主題都可以先免費試玩 3 題。</p>'
        + '<div class="iap-list" style="display:flex;flex-direction:column;gap:8px">'
        + row('y', '進階版・年訂閱', '新訂閱前 2 週免費，之後每年 ' + esc(yP) + '，比月訂閱划算', esc(yP) + '／年', true)
        + row('m', '進階版・月訂閱', '新訂閱前 2 週免費，之後每月 ' + esc(mP), esc(mP) + '／月', false)
        + '</div>'
        + '<p class="note" style="font-size:.78rem;line-height:1.55">訂閱會自動續訂，除非在目前期間結束前至少 24 小時關閉。費用從 Apple ID 帳號扣款；可以隨時到 iPhone「設定」→ 你的名字 →「訂閱項目」管理或取消。免費試用期間取消不會收費。'
        + ' <a href="' + PRIVACY + '">隱私權政策</a>・<a href="' + EULA + '">使用條款</a></p>';
    el.innerHTML = top
      + '<div class="hz-prorow"><div><b>👑 我的主角</b><small>寶哥、筑筑換成孩子的名字，用專屬 AI 語音叫孩子；全部答對時大聲稱讚。買一次永久使用。</small></div><span class="plan-price">' + (S.hero || c.heroPaid ? '已開啟' : esc(hP)) + '</span></div>'
      + '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">'
      + (S.hero || c.heroPaid ? '' : '<button class="btn small" data-iap="h" type="button">購買我的主角</button>')
      + '<button class="btn small ghost" id="heroFromPro" type="button">' + (S.hero || c.heroPaid ? '✅ 打開主角設計室' : '👀 先看看主角設計室') + '</button></div>'
      + '<p style="margin-top:12px"><button class="btn small ghost" data-iap="restore" type="button">恢復購買</button></p>'
      + '<p class="note iapMsg" aria-live="polite">' + esc(S.msg) + '</p>';
    var b = el.querySelector('#heroFromPro'); if (b) b.onclick = function () { c.openHero('b1'); };
  };
  function row(k, name, sub, p, best) {
    return '<button type="button" class="plan-row' + (best ? ' yx' : '') + '" data-iap="' + k + '" style="width:100%;border:0;font:inherit;color:inherit;text-align:left;cursor:pointer">'
      + '<div><b>' + name + (best ? ' ⭐' : '') + '</b><small>' + sub + '</small></div><span class="plan-price">' + p + '</span></button>';
  }

  // 所有購買相關按鈕（家長專區、主角購買說明）都在這裡處理
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-iap]'); if (!b) return;
    e.preventDefault();
    var k = b.getAttribute('data-iap');
    if (k === 'restore') restore(); else if (k === 'manage') manage(); else buy(k);
  });

  // App 回到前景時重新確認（訂閱到期、退款、家人共享變更）
  document.addEventListener('visibilitychange', function () { if (!document.hidden) refresh(); });
  if (NP) {
    try { NP.addListener('transactionUpdated', function () { refresh(); }); } catch (e) {}
    loadProducts(); refresh();
  }
  window.ddnIAP = { refresh: refresh, restore: restore, state: S };
})();
