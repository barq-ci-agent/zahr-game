/* زهر — مشروعي في مصر: طبقة التقدم (عملات داخل اللعبة فقط) */
(function () {
  'use strict';
  var KEY = 'zahr.empire.v1';
  var CAP_MIN = 8 * 60; // أقصى تجميع أوفلاين: 8 ساعات
  var MAXLV = 10;
  var CITIES = [
    { id: 'tanta', name: 'طنطا', lv: 1, cm: 1, im: 1, desc: 'بلدك. ابدأ بمحل صغير.', shops: [
      ['kushari', '🍲', 'كشري التحرير', 250, 6], ['qasab', '🥤', 'عصير قصب', 600, 15],
      ['mobile', '📱', 'محل موبايلات', 1500, 38], ['hoodie', '🧥', 'محل هوديز زهر', 4000, 95] ] },
    { id: 'cairo', name: 'القاهرة', lv: 3, cm: 5, im: 4, desc: 'وسط البلد والزحمة.', shops: [
      ['cafe', '☕', 'كافيه وسط البلد', 250, 6], ['fool', '🧆', 'مطعم فول وطعمية', 600, 15],
      ['clothes', '👕', 'محل ملابس', 1500, 38], ['gym', '🏋️', 'جيم', 4000, 95] ] },
    { id: 'alex', name: 'الإسكندرية', lv: 6, cm: 25, im: 18, desc: 'على البحر.', shops: [
      ['fish', '🐟', 'مطعم سمك', 250, 6], ['ice', '🍦', 'جيلاتي الكورنيش', 600, 15],
      ['hotel', '🏨', 'بنسيون', 1500, 38], ['mall', '🛍️', 'مول صغير', 4000, 95] ] },
    { id: 'sharm', name: 'شرم الشيخ', lv: 10, cm: 120, im: 80, desc: 'سياحة وفلوس كتير.', shops: [
      ['dive', '🤿', 'سنتر غوص', 250, 6], ['resort', '🌴', 'ريزورت', 600, 15],
      ['bazaar', '🏺', 'بازار', 1500, 38], ['aqua', '🎡', 'مدينة ملاهي', 4000, 95] ] }
  ];
  var P = {
    cup:'<path d="M5 8h11v6a5 5 0 0 1-5 5H10a5 5 0 0 1-5-5zM16 10h2a2.5 2.5 0 0 1 0 5h-2M8 3v2M12 3v2"/>',
    bowl:'<path d="M3 11h18a9 9 0 0 1-18 0zM8 7c0-2 2-2 2-4M13 7c0-2 2-2 2-4M8 21h8"/>',
    phone:'<rect x="7" y="3" width="10" height="18" rx="2.5"/><path d="M11 18h2"/>',
    shirt:'<path d="M8 4 3 7l2 4 3-1v10h8V10l3 1 2-4-5-3a4 4 0 0 1-8 0z"/>',
    fish:'<path d="M3 12c4-6 11-6 14 0-3 6-10 6-14 0zM17 12l4-4v8zM8 11h.01"/>',
    bed:'<path d="M3 18V6M3 14h18v4M21 14v-2a3 3 0 0 0-3-3h-8v5M6.5 11h.01"/>',
    bag:'<path d="M5 8h14l-1 12H6zM9 8V6a3 3 0 0 1 6 0v2"/>',
    star:'<path d="m12 3 2.7 5.6 6.1.8-4.5 4.2 1.1 6-5.4-3-5.4 3 1.1-6L3.2 9.4l6.1-.8z"/>',
    dumb:'<path d="M3 10v4M6 8v8M18 8v8M21 10v4M6 12h12"/>',
    wave:'<path d="M3 15c3-3 4 3 7 0s4 3 7 0 3-2 4-1M3 19c3-3 4 3 7 0s4 3 7 0 3-2 4-1M12 4v7M9 7h6"/>'
  };
  var IC = {kushari:'bowl',qasab:'cup',mobile:'phone',hoodie:'shirt',cafe:'cup',fool:'bowl',clothes:'shirt',gym:'dumb',fish:'fish',ice:'cup',hotel:'bed',mall:'bag',dive:'wave',resort:'bed',bazaar:'bag',aqua:'star'};
  function icon(id){return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+P[IC[id]||'star']+'</svg>';}
  function coin(){return '<i class="coin"></i>';}
  var S = load();
  var city = 'tanta';

  function load() {
    var s = null;
    try { s = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
    if (!s || typeof s !== 'object') s = { coins: 200, earned: 0, shops: {}, last: Date.now(), wins: 0 };
    s.shops = s.shops || {}; s.last = s.last || Date.now();
    return s;
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
  function level() { return 1 + Math.floor(Math.sqrt(S.earned / 200)); }
  function lvFloor(l) { return (l - 1) * (l - 1) * 200; }
  function lvCeil(l) { return l * l * 200; }
  function fmt(n) { return Math.floor(n).toLocaleString('en-US'); }
  function cityOf(id) { return CITIES.filter(function (c) { return c.id === id; })[0]; }
  function shopIncome(c, sh, lv) { return sh[4] * c.im * lv; }
  function shopCost(c, sh, lv) { return Math.round(sh[3] * c.cm * Math.pow(1.7, lv)); }
  function perMin() {
    var t = 0;
    CITIES.forEach(function (c) { c.shops.forEach(function (sh) {
      var lv = S.shops[c.id + ':' + sh[0]] || 0; if (lv) t += shopIncome(c, sh, lv); }); });
    return t;
  }
  function pending() {
    var mins = Math.min(CAP_MIN, Math.max(0, (Date.now() - S.last) / 60000));
    return perMin() * mins;
  }
  function earn(n) { S.coins += n; S.earned += n; }

  /* مكافأة الفوز: بتتنادى من اللعبة */
  function reward(info) {
    var base = info.mode === 'bot' ? 300 : 150;
    var cap = Math.min(info.captures || 0, 10) * 15;
    var total = base + cap;
    var before = level();
    earn(total); S.wins = (S.wins || 0) + 1; save();
    return { total: total, base: base, cap: cap, levelUp: level() > before, level: level() };
  }
  function consolation() { earn(40); save(); return 40; }

  var $ = function (id) { return document.getElementById(id); };
  var el = {};

  function renderShops() {
    var L = level();
    $('emCoins').textContent = fmt(S.coins);
    $('emLevel').textContent = L;
    var pct = Math.max(0, Math.min(100, (S.earned - lvFloor(L)) / (lvCeil(L) - lvFloor(L)) * 100));
    $('emXp').style.width = pct + '%';
    $('emRate').textContent = 'بتكسب ' + fmt(perMin()) + ' في الدقيقة';
    var p = pending();
    $('emPending').textContent = fmt(p);
    $('emCollect').disabled = p < 1;
    // tabs
    var tabs = $('emTabs'); tabs.innerHTML = '';
    CITIES.forEach(function (c) {
      var b = document.createElement('button');
      var locked = L < c.lv;
      b.className = 'em-tab' + (c.id === city ? ' on' : '') + (locked ? ' lock' : '');
      b.textContent = (locked ? '× ' : '') + c.name;
      b.onclick = function () { city = c.id; render(); };
      tabs.appendChild(b);
    });
    var c = cityOf(city), list = $('emShops'); list.innerHTML = '';
    if (L < c.lv) {
      list.innerHTML = '<div class="em-lock">' + c.name + ' تفتح عند مستوى ' + c.lv + '<br><small>مستواك دلوقتي ' + L + '. اكسب فلوس أكتر تطلع مستوى.</small></div>';
      return;
    }
    var d = document.createElement('div'); d.className = 'em-city-desc'; d.textContent = c.desc; list.appendChild(d);
    c.shops.forEach(function (sh) {
      var k = c.id + ':' + sh[0], lv = S.shops[k] || 0;
      var card = document.createElement('div'); card.className = 'em-shop' + (lv ? ' own' : '');
      var cost = lv >= MAXLV ? 0 : shopCost(c, sh, lv);
      var inc = shopIncome(c, sh, Math.max(1, lv));
      card.innerHTML = '<div class="em-ico">' + icon(sh[0]) + '</div><div class="em-info"><strong>' + sh[2] + '</strong>' +
        '<small>' + (lv ? 'مستوى ' + lv + ' من ' + MAXLV + ' · بيكسب ' + fmt(shopIncome(c, sh, lv)) + ' في الدقيقة' : 'لسه مفتوحش · هيكسب ' + fmt(inc) + ' في الدقيقة') + '</small>' +
        '<div class="em-pips">' + Array.apply(null, Array(MAXLV)).map(function (_, i) { return '<i class="' + (i < lv ? 'f' : '') + '"></i>'; }).join('') + '</div></div>';
      var b = document.createElement('button');
      if (lv >= MAXLV) { b.className = 'em-buy max'; b.textContent = 'أعلى مستوى'; b.disabled = true; }
      else {
        b.className = 'em-buy'; b.disabled = S.coins < cost;
        b.innerHTML = (lv ? 'طوّر' : 'افتح') + '<span>' + coin() + fmt(cost) + '</span>';
        b.onclick = function () {
          if (S.coins < cost) return;
          settle(); S.coins -= cost; S.shops[k] = lv + 1; save(); beep(); render();
        };
      }
      card.appendChild(b); list.appendChild(card);
    });
  }

  /* ================= السوق: بيع وشراء ================= */
  var GOODS = [
    { id: 'wheat', n: 'قمح', base: 100, vol: .035, t: 'سلعة هادية، سعرها ثابت تقريبًا' },
    { id: 'orange', n: 'برتقال', base: 60, vol: .07, t: 'سعرها بيتحرك بسرعة حسب الموسم' },
    { id: 'tea', n: 'شاي', base: 180, vol: .045, t: 'طلب ثابت طول السنة' },
    { id: 'cotton', n: 'قطن', base: 250, vol: .06, t: 'مشهور في مصر، بيتأثر بالتصدير' },
    { id: 'gold', n: 'ذهب', base: 2000, vol: .03, t: 'غالي، وبيطلع لما الناس تخاف' }
  ];
  var NEWS = {
    wheat: [[1, 'الحكومة بتشتري قمح أكتر من المخازن'], [-1, 'موسم حصاد قمح كبير']],
    orange: [[1, 'طلب التصدير على البرتقال زاد'], [-1, 'موسم برتقال والسوق مليان']],
    tea: [[1, 'الشحنات اتأخرت في الميناء'], [-1, 'وصلت شحنة شاي كبيرة']],
    cotton: [[1, 'المصانع طالبة قطن بكميات كبيرة'], [-1, 'التصدير وقف مؤقتًا']],
    gold: [[1, 'الناس بتشتري ذهب خوفًا من الغلا'], [-1, 'الدولار هدي والناس بتبيع ذهب']]
  };
  var TICK = 15000, HIST = 30, FEE = .03;
  var view = 'shops';
  function gd(id) { return GOODS.filter(function (g) { return g.id === id; })[0]; }
  function mk() {
    var m = S.market;
    if (!m) {
      m = S.market = { p: {}, inv: {}, tr: {}, news: [], t: Date.now(), trades: 0, profit: 0, buys: 0, wins: 0, loss: 0 };
      GOODS.forEach(function (g) { var a = []; var p = g.base; for (var i = 0; i < HIST; i++) { p = step(g, p, 0); a.push(p); } m.p[g.id] = a; });
    }
    return m;
  }
  function step(g, p, dir) {
    var rev = (g.base - p) / g.base * .08;
    var r = (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;
    var np = p * (1 + rev + dir * g.vol * .55 + r * g.vol);
    return Math.max(g.base * .45, Math.min(g.base * 2.2, np));
  }
  function tick1(m) {
    GOODS.forEach(function (g) {
      var t = m.tr[g.id], dir = 0;
      if (t && t.left > 0) { dir = t.dir; t.left--; if (t.left <= 0) delete m.tr[g.id]; }
      var h = m.p[g.id]; h.push(step(g, h[h.length - 1], dir)); if (h.length > HIST) h.shift();
    });
    if (Math.random() < .22) {
      var g = GOODS[Math.floor(Math.random() * GOODS.length)];
      if (!m.tr[g.id]) {
        var n = NEWS[g.id][Math.floor(Math.random() * 2)];
        var truth = Math.random() < .75;
        m.tr[g.id] = { dir: truth ? n[0] : -n[0], left: 10 };
        m.news.unshift({ g: g.id, d: n[0], txt: n[1], at: Date.now() });
        if (m.news.length > 4) m.news.pop();
      }
    }
  }
  function advance() {
    var m = mk(), n = Math.min(200, Math.floor((Date.now() - m.t) / TICK));
    for (var i = 0; i < n; i++) tick1(m);
    if (n > 0) m.t += n * TICK;
    if (Date.now() - m.t > TICK * 200) m.t = Date.now();
    return n;
  }
  function price(id) { var h = mk().p[id]; return h[h.length - 1]; }
  function avg(id) { var h = mk().p[id]; return h.reduce(function (a, b) { return a + b; }, 0) / h.length; }
  function capacity() { var n = 0; for (var k in S.shops) n += S.shops[k] || 0; return 20 + n * 5; }
  function used() { var n = 0, m = mk(); for (var k in m.inv) n += m.inv[k].q; return n; }
  function buy(id, q) {
    var m = mk(), p = Math.round(price(id)); q = Math.min(q, capacity() - used(), Math.floor(S.coins / p));
    if (q < 1) return false;
    var it = m.inv[id] || (m.inv[id] = { q: 0, c: 0 });
    it.c = (it.c * it.q + p * q) / (it.q + q); it.q += q; S.coins -= p * q; m.buys++; save(); return true;
  }
  function sell(id, q) {
    var m = mk(), it = m.inv[id]; if (!it || it.q < 1) return false;
    q = Math.min(q, it.q); var p = Math.round(price(id) * (1 - FEE));
    var gain = (p - it.c) * q; S.coins += p * q; it.q -= q; m.trades++; m.profit += gain;
    if (gain >= 0) m.wins++; else m.loss++;
    if (gain > 0) S.earned += Math.round(gain);
    if (it.q < 1) delete m.inv[id];
    save(); return gain;
  }
  function spark(h, c) {
    var mn = Math.min.apply(null, h), mx = Math.max.apply(null, h), w = 120, ht = 34;
    var pts = h.map(function (v, i) { return (i * w / (h.length - 1)).toFixed(1) + ',' + (ht - 3 - (v - mn) / ((mx - mn) || 1) * (ht - 6)).toFixed(1); }).join(' ');
    return '<svg class="sp" preserveAspectRatio="none" viewBox="0 0 ' + w + ' ' + ht + '"><polyline points="' + pts + '" fill="none" stroke="' + c + '" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/></svg>';
  }
  function lesson() {
    var m = mk(), tot = 0, big = 0, bigName = '';
    GOODS.forEach(function (g) { var it = m.inv[g.id]; if (it) { var v = it.q * price(g.id); tot += v; if (v > big) { big = v; bigName = g.n; } } });
    if (m.buys === 0) return ['الدرس 1: ابدأ صغير', 'اشتري كمية قليلة أول مرة. التاجر الشاطر بيتعلم الأول من غير ما يخسر كتير. جرّب تشتري ٥ وحدات من أي سلعة سعرها "رخيص".'];
    if (m.trades === 0) return ['الدرس 2: اشتري رخيص وبيع غالي', 'خد بالك من علامة "رخيص" و"غالي" جنب كل سلعة. استنى السعر يعلى فوق اللي اشتريت بيه، وبعدين بيع. فيه عمولة ٣٪ على كل بيع، فمتبيعش على ربح صغير.'];
    if (m.loss > 0 && m.loss >= m.wins) return ['الدرس 3: الخسارة جزء من التجارة', 'خسرت في صفقات أكتر من اللي كسبتها. اسأل نفسك: اشتريت وقت ما السعر كان غالي؟ اقرا الأخبار وبص على الرسم قبل ما تشتري.'];
    if (tot > 0 && big / tot > .8 && Object.keys(m.inv).length === 1) return ['الدرس 4: متحطش كل فلوسك في سلعة واحدة', 'أنت ماسك ' + bigName + ' بس. لو سعرها نزل هتخسر كله. وزّع على كذا سلعة عشان الخسارة في واحدة متكسرش ضهرك.'];
    if (m.news.length) return ['الدرس 5: الأخبار مش دايمًا صح', 'الخبر بيقولك السعر رايح فين، بس ممكن يطلع غلط (حوالي ربع المرات). متعتمدش على خبر واحد، شوف الرسم كمان.'];
    return ['الدرس 6: صبّر', 'التاجر الناجح مش بيتحرك كل دقيقة. استنى الفرصة، واشتري لما السعر ينزل عن متوسطه.'];
  }
  function mtitle() { var p = mk().profit; return p > 20000 ? 'معلّم تجارة' : p > 3000 ? 'تاجر شاطر' : p > 300 ? 'تاجر' : 'مبتدئ'; }
  function renderMarket() {
    var m = mk(), box = $('emMarket'), L = lesson();
    var html = '<div class="mk-lesson"><b>' + L[0] + '</b><p>' + L[1] + '</p></div>';
    html += '<div class="mk-stats"><div><small>لقبك</small><b>' + mtitle() + '</b></div><div><small>صفقات</small><b>' + m.trades + '</b></div><div><small>صافي الربح</small><b class="' + (m.profit >= 0 ? 'up' : 'dn') + '">' + (m.profit >= 0 ? '+' : '-') + fmt(Math.abs(m.profit)) + '</b></div><div><small>المخزن</small><b>' + used() + ' / ' + capacity() + '</b></div></div>';
    if (m.news.length) {
      html += '<div class="mk-news"><h4>أخبار السوق</h4>' + m.news.slice(0, 3).map(function (n) {
        return '<div class="nw"><span class="' + (n.d > 0 ? 'up' : 'dn') + '">' + (n.d > 0 ? '▲' : '▼') + '</span>' + gd(n.g).n + ': ' + n.txt + '</div>'; }).join('') + '</div>';
    }
    GOODS.forEach(function (g) {
      var h = m.p[g.id], p = Math.round(h[h.length - 1]), prev = Math.round(h[h.length - 2]), a = avg(g.id);
      var ch = (p - prev) / prev * 100, it = m.inv[g.id];
      var tag = p < a * .93 ? '<i class="tag cheap">رخيص</i>' : p > a * 1.07 ? '<i class="tag dear">غالي</i>' : '';
      var up = p >= prev, col = up ? '#37BF9A' : '#F16A6C';
      html += '<div class="mk-good"><div class="mk-top"><div><strong>' + g.n + '</strong> ' + tag + '<small>' + g.t + '</small></div>' +
        '<div class="mk-pr"><b>' + fmt(p) + '</b><span class="' + (up ? 'up' : 'dn') + '">' + (up ? '▲' : '▼') + ' ' + Math.abs(ch).toFixed(1) + '%</span></div></div>' +
        spark(h, col) +
        '<div class="mk-own">' + (it ? 'معاك ' + it.q + ' · اشتريت بمتوسط ' + fmt(it.c) + ' · لو بعت دلوقتي ' + (p * (1 - FEE) >= it.c ? 'تكسب ' : 'تخسر ') + fmt(Math.abs((p * (1 - FEE) - it.c) * it.q)) : 'مفيش معاك منها') + '</div>' +
        '<div class="mk-btns" data-g="' + g.id + '"><button data-a="b1">اشتري 1</button><button data-a="b5">اشتري 5</button><button data-a="bm">أقصى</button>' +
        '<button data-a="s1" class="s">بيع 1</button><button data-a="sa" class="s">بيع الكل</button></div></div>';
    });
    html += '<p class="em-note">الأسعار بتتغير كل ١٥ ثانية وبتكمل وأنت بره (لحد ٥٠ دقيقة). كل ما تفتح محلات أكتر المخزن بيكبر.</p>';
    box.innerHTML = html;
    var btns = box.querySelectorAll('.mk-btns button');
    Array.prototype.forEach.call(btns, function (b) {
      var id = b.parentNode.getAttribute('data-g'), a = b.getAttribute('data-a'), it = m.inv[id], p = Math.round(price(id));
      if (a[0] === 'b') b.disabled = S.coins < p || used() >= capacity(); else b.disabled = !it;
      b.onclick = function () {
        var r;
        if (a === 'b1') r = buy(id, 1); else if (a === 'b5') r = buy(id, 5); else if (a === 'bm') r = buy(id, 9999);
        else if (a === 's1') r = sell(id, 1); else r = sell(id, 9999);
        if (r !== false) beep(); render();
      };
    });
  }
  function render() {
    advance();
    $('emShopView').classList.toggle('hidden', view !== 'shops');
    $('emMarket').classList.toggle('hidden', view !== 'market');
    $('emVShops').classList.toggle('on', view === 'shops');
    $('emVMarket').classList.toggle('on', view === 'market');
    renderShops();
    if (view === 'market') renderMarket();
  }
  function settle() { var p = pending(); if (p >= 1) earn(Math.floor(p)); S.last = Date.now(); }
  function collect() {
    var p = Math.floor(pending()); if (p < 1) return;
    earn(p); S.last = Date.now(); save(); beep(); render();
  }
  function beep() {
    try { var a = new (window.AudioContext || window.webkitAudioContext)(), o = a.createOscillator(), g = a.createGain();
      o.type = 'triangle'; o.frequency.value = 880; g.gain.value = .08; o.connect(g); g.connect(a.destination);
      o.start(); o.frequency.setValueAtTime(1320, a.currentTime + .08); o.stop(a.currentTime + .18); } catch (e) {}
  }
  function open() {
    $('screenStart').classList.add('hidden'); $('screenEmpire').classList.remove('hidden');
    window.scrollTo(0, 0); render();
  }
  function close() {
    $('screenEmpire').classList.add('hidden'); $('screenStart').classList.remove('hidden'); updateBtn();
  }
  function updateBtn() {
    var s = $('empireSub'); if (!s) return;
    var n = 0; for (var k in S.shops) if (S.shops[k]) n++;
    s.textContent = 'رصيدك ' + fmt(S.coins) + ' عملة' + (n ? ' · ' + n + ' محل' : ' · افتح أول محل');
  }
  function init() {
    $('empireBtn').addEventListener('click', open);
    $('emBack').addEventListener('click', close);
    $('emCollect').addEventListener('click', collect);
    $('emVShops').addEventListener('click', function () { view = 'shops'; render(); });
    $('emVMarket').addEventListener('click', function () { view = 'market'; render(); });
    var ovGo = $('ovEmpire'); if (ovGo) ovGo.addEventListener('click', function () {
      $('overlay').classList.add('hidden'); $('screenGame').classList.add('hidden'); $('btnMenu').classList.add('hidden');
      if (window.ZAHR && ZAHR.home) ZAHR.home(true);
      open();
    });
    setInterval(function () { if (!$('screenEmpire').classList.contains('hidden')) {
      var p = pending(); $('emPending').textContent = fmt(p); $('emCollect').disabled = p < 1;
      if (view === 'market' && advance() > 0) render(); } }, 1000);
    updateBtn();
  }
  window.ZEmpire = { reward: reward, consolation: consolation, state: function () { return S; }, view: function (v) { view = v; render(); }, tick: function () { var m = mk(); tick1(m); render(); }, open: open, fmt: fmt };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
