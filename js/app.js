/*
 * 画面の制御。計算は fortune.js、文章は data.js。
 * 生年月日は端末の localStorage にだけ保存し、次回開いたときに今日の運勢をすぐ出す。
 */

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str == null ? "" : String(str);
  return div.innerHTML;
}

const STORAGE_KEY = "birthday-fortune:birth";

const form = document.getElementById("gen-form");
const selYear = document.getElementById("year");
const selMonth = document.getElementById("month");
const selDay = document.getElementById("day");
const selHour = document.getElementById("hour");
const selMinute = document.getElementById("minute");
const selPref = document.getElementById("pref");
const introSection = document.getElementById("screen-intro");
const resultSection = document.getElementById("screen-result");
const resultBody = document.getElementById("result-body");
const resultAge = document.getElementById("result-age");
const dailyBody = document.getElementById("daily-body");
const flowBody = document.getElementById("flow-body");
const westernBody = document.getElementById("western-body");
const sanmeiBody = document.getElementById("sanmei-body");
const sukuyoBody = document.getElementById("sukuyo-body");
const mayaBody = document.getElementById("maya-body");
const worldBody = document.getElementById("world-body");
const yakuBody = document.getElementById("yaku-body");
const offerBody = document.getElementById("offer-body");
const btnRestart = document.getElementById("btn-restart");
const btnCopy = document.getElementById("btn-copy");
const formError = document.getElementById("form-error");

let shareText = "";

/* ---------- セレクトの初期化 ---------- */

function fillSelects() {
  const now = new Date();
  const thisYear = now.getFullYear();
  const frag = document.createDocumentFragment();
  for (let y = thisYear; y >= 1920; y--) {
    const o = document.createElement("option");
    o.value = y;
    o.textContent = `${y}年`;
    frag.appendChild(o);
  }
  selYear.appendChild(frag);
  selYear.value = String(thisYear - 30);

  for (let m = 1; m <= 12; m++) {
    const o = document.createElement("option");
    o.value = m;
    o.textContent = `${m}月`;
    selMonth.appendChild(o);
  }
  for (let d = 1; d <= 31; d++) {
    const o = document.createElement("option");
    o.value = d;
    o.textContent = `${d}日`;
    selDay.appendChild(o);
  }

  // 時刻と場所は任意。空を既定にする
  selHour.appendChild(new Option("時刻を選ばない", ""));
  for (let h = 0; h <= 23; h++) selHour.appendChild(new Option(`${h}時`, h));
  for (let mi = 0; mi <= 55; mi += 5) selMinute.appendChild(new Option(`${mi}分`, mi));
  selMinute.value = "0";

  selPref.appendChild(new Option("場所を選ばない", ""));
  PREFS.forEach(([name], i) => selPref.appendChild(new Option(name, i)));
}

/* ---------- 保存 ---------- */

function loadSaved() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const v = JSON.parse(raw);
    if (!v || !isValidDate(v.y, v.m, v.d)) return null;
    return v;  // hour / minute / pref は無いこともある(旧バージョンの保存)
  } catch (e) {
    return null;
  }
}

function save(v) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(v));
  } catch (e) { /* 保存できなくても動作には影響しない */ }
}

function clearSaved() {
  try { localStorage.removeItem(STORAGE_KEY); } catch (e) { /* noop */ }
}

/* ---------- 描画 ---------- */

function stars(n) {
  return "★".repeat(n) + "☆".repeat(5 - n);
}

function fmtDate(y, m, d) {
  return `${y}年${m}月${d}日`;
}

/* 守り本尊。年の区切りを書いているお寺(大師山法楽寺)にならって立春で区切った年で出し、
   1月1日〜節分生まれで元日で区切ると仏が変わる人には両方を書く */
function buildMamoriHtml(p) {
  const kr = MAMORI_OF_SHI[p.etoRisshun.shiIndex];
  const kj = MAMORI_OF_SHI[p.eto.shiIndex];
  const mh = MAMORI_HONZON[kr];
  const year = (e) => `${e.shi}(${e.shiYomi})年`;
  let note = "";
  if (p.eto.shiIndex !== p.etoRisshun.shiIndex) {
    const rt = p.risshunTime;
    const why = p.m === 2 && p.d === p.risshun
      ? `立春の時刻(2月${rt.d}日 ${String(rt.hh).padStart(2, "0")}:${String(rt.mi).padStart(2, "0")})より前の生まれなので`
      : "1月1日〜節分の生まれなので";
    note = kr === kj
      ? `<p class="item__note">※ 立春より前の生まれなので、立春で区切ると前年の${escapeHtml(year(p.etoRisshun))}になりますが、守り本尊はどちらで数えても${escapeHtml(mh.name)}です。</p>`
      : `<p class="item__note item__note--warn">※ ${why}、年の区切り方で守り本尊が変わります。立春で区切ると${escapeHtml(year(p.etoRisshun))}の<b>${escapeHtml(mh.name)}</b>、元日で区切ると${escapeHtml(year(p.eto))}の<b>${escapeHtml(MAMORI_HONZON[kj].name)}</b>。区切りを書いているお寺(大師山法楽寺)は、立春から翌年の節分までを1年としています。</p>`;
  } else if (p.risshunAmbiguous) {
    const alt = eto(p.kyuseiYear === p.y ? p.y - 1 : p.y);
    const ka = MAMORI_OF_SHI[alt.shiIndex];
    if (ka !== kr) note = `<p class="item__note item__note--warn">※ 立春当日の生まれなので、生まれた時刻によっては${escapeHtml(year(alt))}の${escapeHtml(MAMORI_HONZON[ka].name)}になります。</p>`;
  }
  return `<div class="item">
        <p class="item__head"><span class="badge">守り本尊</span>${escapeHtml(mh.name)}<small>(${escapeHtml(mh.yomi)})</small></p>
        <p class="item__text">${escapeHtml(year(p.etoRisshun))}生まれの守り本尊。${escapeHtml(mh.text)}</p>
        ${note}
        <p class="item__note"><a href="guide/mamori-honzon/">守り本尊の早見表と、1月〜節分生まれの数え方</a></p>
      </div>`;
}

/* 生まれてからの日数(生まれた日を0日とする)と、次の誕生日までの日数。2月29日生まれは、うるう年でない年は3月1日 */
function lifeDays(p, today) {
  const ty = today.getFullYear();
  const t = jdn(ty, today.getMonth() + 1, today.getDate());
  const born = jdn(p.y, p.m, p.d);
  let next = jdn(ty, p.m, p.d);
  if (next < t) next = jdn(ty + 1, p.m, p.d);
  return { born, lived: t - born, toBd: next - t };
}

/* 結果のいちばん上。満年齢・数え年・日数をまとめて出す(2026-12-13) */
function buildAgeHtml(p, today) {
  const { lived, toBd } = lifeDays(p, today);
  return `
    <p class="result-age__birth">${escapeHtml(fmtDate(p.y, p.m, p.d))}生まれ</p>
    <p class="result-age__main">満${p.age}歳・数え${kazoeAge(p.y, today.getFullYear())}歳</p>
    <p class="result-age__sub"><span>生まれてから${lived.toLocaleString("ja-JP")}日</span> <span>${toBd === 0 ? "今日は誕生日です" : `次の誕生日まであと${toBd}日`}</span></p>`;
}

function buildProfileHtml(p) {
  const num = NUMEROLOGY[p.lifePath];
  const ks = KYUSEI[p.honmeisei];
  const zd = ZODIAC[p.zodiac];
  const wd = WEEKDAY[p.weekday];
  const mn = MOON[p.moonPhase];
  const bs = BIRTHSTONE[p.m];
  const rt = p.risshunTime;
  const risshunLabel = `${p.y}年は2月${rt.d}日 ${String(rt.hh).padStart(2, "0")}:${String(rt.mi).padStart(2, "0")}`;
  let etoNote = p.etoRisshun.label !== p.eto.label
    ? `<p class="item__note">※ 立春(${risshunLabel})より前の生まれなので、九星や四柱推命では前年の「${escapeHtml(p.etoRisshun.label)}(${escapeHtml(p.etoRisshun.yomi)})」として扱われます。</p>`
    : "";
  if (p.risshunAmbiguous) {
    etoNote += `<p class="item__note item__note--warn">※ 立春当日(${risshunLabel})生まれです。この日は<b>時刻によって九星と四柱推命の年が変わります</b>。正午とみなして計算しているので、生まれた時刻を入れ直すと正確になります。</p>`;
  }

  return `
    <div class="result-headline">
      <p class="result-headline__label">あなたの</p>
      <p class="result-headline__value">ライフパスナンバー ${p.lifePath}</p>
      <p class="result-headline__sub">「${escapeHtml(num.key)}」</p>
    </div>

    <div class="item">
      <p class="item__text">${escapeHtml(num.text)}</p>
      <p class="item__line"><span>向いていること</span>${escapeHtml(num.good)}</p>
      <p class="item__line"><span>気をつけたいこと</span>${escapeHtml(num.care)}</p>
      ${p.lifePath >= 11 ? '<p class="item__note">※ 11・22・33は「マスターナンバー」と呼ばれ、1桁に還元せずそのまま読みます。</p>' : ""}
    </div>

    <div class="fgrid">
      <div class="item">
        <p class="item__head"><span class="badge">九星気学</span>${escapeHtml(ks.name)}<small>(${escapeHtml(ks.yomi)})</small></p>
        <p class="item__key">${escapeHtml(ks.key)}</p>
        <p class="item__text">${escapeHtml(ks.text)}</p>
      </div>
      <div class="item">
        <p class="item__head"><span class="badge">干支</span>${escapeHtml(p.eto.label)}<small>(${escapeHtml(p.eto.yomi)})</small></p>
        <p class="item__text">${escapeHtml(ETO_TEXT[p.eto.shiIndex].text)}</p>
        ${etoNote}
      </div>
      ${buildMamoriHtml(p)}
      <div class="item">
        <p class="item__head"><span class="badge">星座</span>${escapeHtml(zd.name)}<small>(${escapeHtml(zd.elem)}のエレメント)</small></p>
        <p class="item__text">${escapeHtml(zd.text)}</p>
      </div>
      <div class="item">
        <p class="item__head"><span class="badge">生まれた曜日</span>${escapeHtml(wd.name)}</p>
        <p class="item__text">${escapeHtml(wd.text)}</p>
      </div>
      <div class="item">
        <p class="item__head"><span class="badge">生まれた日の月</span>${escapeHtml(mn.name)}<small>(月齢 ${p.moonAge.toFixed(1)})</small></p>
        <p class="item__text">${escapeHtml(mn.text)} <a href="tsuki/">月の形を絵で見る・二人の月を重ねる</a></p>
      </div>
      <div class="item">
        <p class="item__head"><span class="badge">誕生石</span>${escapeHtml(bs.name)}</p>
        <p class="item__text">石言葉は「${escapeHtml(bs.word)}」。</p>
      </div>
      ${(() => {
        const ko = ko72On(p.y, p.m, p.d);
        if (!ko) return "";
        return `<div class="item">
        <p class="item__head"><span class="badge">生まれた季節</span>${escapeHtml(ko.name)}<small>(${escapeHtml(ko.yomi)})</small></p>
        <p class="item__text">七十二候では${escapeHtml(ko.sekki)}の${escapeHtml(ko.part)}。${escapeHtml(ko.meaning)}ころに生まれました。</p>
      </div>`;
      })()}
    </div>
  `;
}

/* 年運・月運。九星の回座で決まる段階を主役にして、星と一言を添える */
function buildPeriodHtml(f, sub) {
  const pi = PALACE_INFO[f.palace];
  return `<div class="period">
    <p class="period__head"><span class="period__label">${escapeHtml(f.label)}</span>
      <span class="period__stars">${stars(f.overall)}</span></p>
    <p class="period__stage">${escapeHtml(pi.name)}<small>${escapeHtml(pi.palace)}・${escapeHtml(pi.key)}</small></p>
    <p class="period__text">${escapeHtml(pi.text)}</p>
    <p class="period__theme">${escapeHtml(f.theme)}</p>
    <div class="daily__rows">
      <p class="daily__row"><span>恋愛・人間関係</span><b>${stars(f.love)}</b></p>
      <p class="daily__row"><span>仕事・勉強</span><b>${stars(f.work)}</b></p>
      <p class="daily__row"><span>金運</span><b>${stars(f.money)}</b></p>
    </div>
    <p class="item__note">${escapeHtml(sub)}</p>
  </div>`;
}

function buildFlowHtml(yf, mf, honmeiName, houiHtml) {
  return `
    <p class="chart__lead">九星気学では、自分の星が毎年ひとつずつ盤の上を移っていき、<strong>9年でひと回り</strong>します。いま自分がその周期のどこにいるかは、計算で決まります。</p>
    ${buildPeriodHtml(yf, `${honmeiName}が${PALACE_INFO[yf.palace].palace}に回座。年の区切りは1月1日ではなく立春です。`)}
    ${buildPeriodHtml(mf, `月の区切りは節入り(立春・啓蟄など)です。`)}
    ${houiHtml}
  `;
}

/* ---------- 九星気学の吉方位 ---------- */

const STAR_SHORT = ["", "一白", "二黒", "三碧", "四緑", "五黄", "六白", "七赤", "八白", "九紫"];

/* 地図と同じく北を上にした3×3の盤 */
function houiBoardHtml(r) {
  const at = (dir) => r.dirs.find((d) => d.dir === dir);
  const cell = (dir) => {
    const d = at(dir);
    const cls = d.good ? "houi__cell is-good" : (d.bad.length ? "houi__cell is-bad" : "houi__cell");
    const label = d.good ? "吉" : (d.bad.length ? d.bad[0] : "");
    return `<div class="${cls}">
      <span class="houi__dir">${dir}</span>
      <span class="houi__star">${STAR_SHORT[d.star]}</span>
      <span class="houi__label">${escapeHtml(label)}${d.bad.length > 1 ? "ほか" : ""}</span>
    </div>`;
  };
  return `<div class="houi__board">
    ${cell("北西")}${cell("北")}${cell("北東")}
    ${cell("西")}<div class="houi__cell houi__cell--center"><span class="houi__dir">中宮</span><span class="houi__star">${STAR_SHORT[r.center]}</span></div>${cell("東")}
    ${cell("南西")}${cell("南")}${cell("東南")}
  </div>`;
}

function buildHouiHtml(honmei, fYear) {
  const years = [fYear, fYear + 1].map((y) => yearDirections(y, honmei));
  const friends = friendStars(honmei).map((s) => STAR_SHORT[s]).join("・");
  const block = (r, label) => {
    const badList = r.dirs.filter((d) => d.bad.length)
      .map((d) => `${d.dir}(${d.bad.join("・")})`).join("、");
    return `<div class="houi">
      <p class="houi__title">${label}(${r.year}年の立春から)</p>
      ${houiBoardHtml(r)}
      <p class="houi__good">吉方位: <b>${r.good.length ? r.good.join("・") : "なし"}</b></p>
      <p class="item__note">凶方位: ${escapeHtml(badList)}</p>
      ${r.hakkou ? '<p class="item__note item__note--warn">本命星が中宮に入る年(八方塞がり)です。吉方位があっても、大きな移動は慎重にとする考え方があります。</p>' : ""}
    </div>`;
  };
  return `
    <p class="chart__sub">吉方位</p>
    <p class="item__text">あなたの本命星と相性の良い星(${escapeHtml(friends)})がいる方位のうち、凶方位に当たらないところが吉方位です。引っ越しや旅行の方角を決めるときに使われます。</p>
    ${block(years[0], "今年")}
    ${block(years[1], "来年")}
    <p class="item__note">盤は地図と同じく北を上にしています(九星気学の本では南を上に描くのが一般的です)。月ごとの方位や小児殺など、流派によって加える凶方位は含めていません。</p>
  `;
}

/* ---------- 厄年と年祝い ---------- */

function warekiYear(y) {
  if (y >= 2019) return `令和${y === 2019 ? "元" : y - 2018}年`;
  if (y >= 1989) return `平成${y === 1989 ? "元" : y - 1988}年`;
  if (y >= 1926) return `昭和${y === 1926 ? "元" : y - 1925}年`;
  return `大正${y - 1911}年`;
}

function buildYakuHtml(birthY, today) {
  const ty = today.getFullYear();
  const kazoe = kazoeAge(birthY, ty);
  const rs = risshunDateOf(ty);
  const status = (sex) => {
    const st = yakuOf(birthY, ty, sex);
    return st
      ? `<b>${sex}なら${st.kind}${st.taiyaku ? "(大厄)" : ""}</b>`
      : `${sex}なら厄年ではありません`;
  };
  const yearCell = (y) => `<td class="${y === ty ? "is-now" : (y < ty ? "is-past" : "")}">${y}年<small>${warekiYear(y)}</small></td>`;
  const table = (sex) => `
    <p class="chart__sub">${sex}の厄年</p>
    <div class="chart__scroll">
      <table class="yaku__table">
        <thead><tr><th>本厄の年齢</th><th>前厄</th><th>本厄</th><th>後厄</th></tr></thead>
        <tbody>
          ${yakuYears(birthY, sex).map((r) => `<tr>
            <th>数え${r.honAge}歳${r.taiyaku ? "<small>大厄</small>" : ""}</th>
            ${yearCell(r.pre)}${yearCell(r.main)}${yearCell(r.post)}
          </tr>`).join("")}
        </tbody>
      </table>
    </div>`;
  const chojuRows = chojuYears(birthY).map((c) => {
    const past = c.manY < ty && c.kazoeY < ty;
    const now = c.manY === ty || c.kazoeY === ty;
    return `<tr class="${now ? "is-now" : (past ? "is-past" : "")}">
      <th>${c.name}<small>${c.yomi}・${c.age}歳</small></th>
      <td>${c.manY}年</td>
      <td>${c.kanreki ? "同じ" : c.kazoeY + "年"}</td>
      <td class="yaku__memo">${escapeHtml(c.text)}</td>
    </tr>`;
  }).join("");

  return `
    <p class="chart__lead">厄年も年祝いも、<strong>数え年</strong>で決まります。数え年は生まれたときを1歳とし、元日を迎えるたびに1つ増える数え方です。</p>
    <div class="item">
      <p class="item__head">${ty}年の数え年は ${kazoe}歳</p>
      <p class="item__text">${status("男性")}。${status("女性")}。</p>
      <p class="item__note">厄年の期間は元日から大晦日までとするのが一般的ですが、立春(${ty}年は${rs.m}月${rs.d}日)から翌年の節分までとする寺社もあります。年齢は神社本庁の案内(男性25・42・61歳、女性19・33・37・61歳)に合わせています。</p>
    </div>
    ${table("男性")}
    ${table("女性")}
    <p class="chart__sub">年祝い(長寿のお祝い)</p>
    <div class="chart__scroll">
      <table class="yaku__table yaku__table--choju">
        <thead><tr><th>お祝い</th><th>満年齢で祝う年</th><th>数え年で祝う年</th><th></th></tr></thead>
        <tbody>${chojuRows}</tbody>
      </table>
    </div>
    <p class="item__note">昔は数え年で祝いましたが、今は満年齢で祝うことも多いので両方の年を出しています。還暦だけは「満60歳＝数え61歳」なので、どちらでも同じ年です。</p>
    <p class="item__note"><a href="guide/yakudoshi-2027/">2027年の厄年早見表(神社・お寺で1年ずれる数え方)</a>・<a href="guide/yakudoshi-happoufusagari/">厄年と八方塞がりが重なるのはいつ？(女性の19歳・37歳は必ず重なる)</a>・<a href="guide/chouju-iwai-hayami/">長寿祝いの早見表</a>・<a href="oiwai/">赤ちゃんのお祝い日程カレンダー</a></p>
  `;
}

const WD_SHORT = ["日", "月", "火", "水", "木", "金", "土"];

/*
 * 今日の運勢。並びは「ひと目で分かるもの → これからの流れ → 方位 → 占いごとの説明」。
 *   L … daily.js の dailyLuckyOf、flow … dailyFlow
 */
function buildDailyHtml(f, today, L, honmeiName, flow, calcHtml) {
  const label = `${today.getMonth() + 1}月${today.getDate()}日(${WD_SHORT[today.getDay()]})`;
  const tile = (name, val, why) => `
      <div class="lucky__tile">
        <span class="lucky__name">${name}</span>
        <b class="lucky__val">${escapeHtml(val)}</b>
        <small class="lucky__why">${escapeHtml(why)}</small>
      </div>`;
  const good = L.dirs.dirs.filter((d) => d.good).map((d) => d.dir);
  const dirVal = good.length ? good.join("・") : "なし";
  const dirWhy = L.hakkou
    ? "本命星が盤の中央に入る日(八方塞がり)"
    : (good.length ? "日盤で相性のよい星がいて、凶方位でない方角" : "相性のよい星のいる方角が、どれも凶方位と重なる日");
  const where = L.palace === 5
    ? `日盤の中央(中宮)に入る日です`
    : `日盤の${L.luck.dir}(${PALACE_INFO[L.palace].palace}・${L.luck.star}の定位置)に入る日です`;
  const virtue = L.luck.virtue
    ? GUA_VIRTUE_TEXT[L.luck.virtue]
    : "五黄は盤の中央の星。外へ広げるより、足元を固める日";
  return `
    <p class="daily__date">${escapeHtml(label)}の運勢</p>
    <p class="daily__overall"><span class="daily__stars">${stars(f.overall)}</span></p>
    <p class="daily__msg">${escapeHtml(f.message)}</p>

    <div class="lucky">
      <p class="lucky__title">今日のラッキー</p>
      <p class="lucky__key">キーワード<b>「${escapeHtml(L.luck.keyword)}」</b></p>
      <div class="lucky__grid">
        ${tile("カラー", L.luck.color, L.luck.colorWhy)}
        ${tile("ナンバー", String(L.nums.day), "数秘術のパーソナルデー")}
        ${tile("フード", L.luck.food, L.luck.foodWhy)}
        ${tile("ドリンク", L.luck.drink, L.luck.drinkWhy)}
        ${tile("アイテム", L.luck.item, L.luck.itemWhy)}
        ${tile("方位", dirVal, dirWhy)}
      </div>
      <p class="lucky__basis">今日はあなたの${escapeHtml(honmeiName)}が${escapeHtml(where)}。${escapeHtml(virtue)}。カラー・フード・ドリンク・アイテムは、この場所に結びつけられてきた象(『易経』説卦伝の八卦と五行)から選んでいます。<a href="calendar/glossary/#lucky">9つの場所ごとの中身と言葉の意味 →</a></p>
    </div>

    <div class="daily__rows">
      <p class="daily__row"><span>恋愛・人間関係</span><b>${stars(f.love)}</b></p>
      <p class="daily__row"><span>仕事・勉強</span><b>${stars(f.work)}</b></p>
      <p class="daily__row"><span>金運</span><b>${stars(f.money)}</b></p>
    </div>
    <p class="daily__advice">${escapeHtml(f.advice)}</p>
    <p class="item__note">星の数は、九星の日盤であなたの星が入る場所を軸にしています(今年・今月の運勢と同じ考え方)。同じ日なら何度見ても同じです。メッセージとアドバイスだけは文例から選んでいて、暦とは関係がありません。</p>

    ${buildFlow7Html(flow)}
    ${buildDayHouiHtml(L)}
    ${calcHtml}
  `;
}

/* これからの7日間。星の数・宿曜の三九・四柱推命の通変星・九星で入る方位 */
function buildFlow7Html(flow) {
  const rows = flow.map((o, i) => {
    const day = `${o.m}/${o.d}(${WD_SHORT[o.wd]})`;
    const tag = i === 0 ? "<small>今日</small>" : (o.holiday ? `<small>${escapeHtml(o.holiday)}</small>` : "");
    return `<tr class="${o.best ? "is-best" : ""}${o.wd === 0 || o.wd === 6 || o.holiday ? " is-rest" : ""}">
      <th>${o.best ? "◎ " : ""}${day}${tag}</th>
      <td class="flow7__stars">${stars(o.stars)}</td>
      <td>${o.rel ? escapeHtml(o.rel) : "—"}</td>
      <td>${o.god ? escapeHtml(o.god) : "—"}</td>
      <td>${escapeHtml(PALACE_LUCK[o.palace].dir)}</td>
    </tr>`;
  }).join("");
  const best = flow.find((o) => o.best);
  return `
    <div class="flow7">
      <p class="daily__h">これからの7日間</p>
      <div class="chart__scroll">
        <table class="flow7__table">
          <thead><tr><th>日付</th><th>運勢</th><th>宿曜</th><th>通変星</th><th>星の位置</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
      <p class="item__note">◎は、宿曜で「衰・危・壊」にあたる日を除いて、いちばん星の多い日(同じなら「栄・親・友」の日)で、今回は${best.m}月${best.d}日です。宿曜は27日、通変星は10日、九星は9日でひと巡りします。「星の位置」は日盤であなたの星が入る方位です。</p>
    </div>`;
}

/* 今日の吉方位(日盤) */
function buildDayHouiHtml(L) {
  const r = L.dirs;
  const good = r.dirs.filter((d) => d.good).map((d) => d.dir);
  const badList = r.dirs.filter((d) => d.bad.length).map((d) => `${d.dir}(${d.bad.join("・")})`).join("、");
  return `
    <div class="houi houi--day">
      <p class="daily__h">今日の吉方位(日盤)</p>
      ${houiBoardHtml(r)}
      <p class="houi__good">吉方位: <b>${good.length ? good.join("・") : "なし"}</b></p>
      <p class="item__note">凶方位: ${escapeHtml(badList)}</p>
      ${L.hakkou ? '<p class="item__note item__note--warn">本命星が日盤の中央に入る日(八方塞がり)です。遠出や大きな買い物は別の日にする考え方があります。</p>' : ""}
      <p class="item__note">日盤の吉方位は、その日のうちの外出や買い物の方角に使われます。今日の日盤の中央は${STAR_SHORT[r.center]}(${r.yoton ? "陽遁" : "陰遁"})。凶方位は五黄殺・暗剣殺・本命殺・本命的殺・日破・定位対冲で、月命星を使う凶方位などは含めていません。</p>
    </div>`;
}

/*
 * 今日の運勢のうち「計算で決まる」部分。
 * 上の星の数と違って、こちらは誰が出しても同じ答えになる。
 *   宿曜   … 本命宿から見た今日の宿(旧暦のひと月で27宿が一巡)
 *   マヤ暦 … 今日のKINと、自分の紋章との関係(20日/260日で一周)
 *   四柱推命 … 今日の日干を自分の日主から見た通変星(10日で一周)
 *   暦注   … 六曜と吉日凶日
 */
function buildDailyCalcHtml(sk, mv, fp, p, today, L) {
  const ty = today.getFullYear(), tm = today.getMonth() + 1, td = today.getDate();
  const blocks = [];

  /* 数秘術 パーソナルイヤー・マンス・デー */
  const pn = PERSONAL_NUMBER_TEXT;
  blocks.push(`
    <div class="dk">
      <p class="dk__head">数秘術 <small>年・月・日の数</small></p>
      <p class="dk__val">今日は<b>${L.nums.day}「${escapeHtml(pn[L.nums.day].key)}」</b>の日。${escapeHtml(pn[L.nums.day].text)}日です</p>
      <p class="dk__text">${ty}年はパーソナルイヤー<b>${L.nums.year}「${escapeHtml(pn[L.nums.year].key)}」</b>、${tm}月はパーソナルマンス<b>${L.nums.month}「${escapeHtml(pn[L.nums.month].key)}」</b>。</p>
      <p class="dk__sub">誕生月と誕生日に、今年・今月・今日の数を足して1桁にした数です。年の切り替えは1月1日の流儀で計算しています(誕生日で切り替える流儀もあります)。</p>
    </div>`);

  /* 西洋占星術 今日の月 */
  const mz = ZODIAC[L.moon.sign];
  const change = L.moon.change
    ? `<p class="dk__text">今日は${L.moon.change.hour}時${String(L.moon.change.minute).padStart(2, "0")}分ごろ、月が${escapeHtml(ZODIAC[L.moon.change.from].name)}から${escapeHtml(ZODIAC[L.moon.change.to].name)}へ移ります。</p>`
    : "";
  blocks.push(`
    <div class="dk">
      <p class="dk__head">西洋占星術 <small>月は2日半ほどで次の星座へ</small></p>
      <p class="dk__val">今日の月は<b>${escapeHtml(mz.name)}</b>。あなたの太陽星座${escapeHtml(ZODIAC[p.zodiac].name)}から見て<b>${escapeHtml(L.aspect.name)}</b></p>
      <p class="dk__text">${escapeHtml(MOON_SIGN_DAY[L.moon.sign])}。${escapeHtml(L.aspect.text)}。</p>
      ${change}
      <p class="dk__sub">月の星座は日本時間の正午の位置で、角度は星座どうしで数えています。</p>
    </div>`);

  /* 宿曜の日運 */
  const todayShuku = honmeiShukuByLunar(ty, tm, td);
  if (sk && sk.main && todayShuku) {
    const rel = sankuRelation(sk.main.index, todayShuku.index);
    blocks.push(`
      <div class="dk">
        <p class="dk__head">宿曜 <small>旧暦のひと月で一巡</small></p>
        <p class="dk__val">今日は<b>${escapeHtml(todayShuku.name)}宿</b>。あなたの${escapeHtml(sk.main.name)}宿から見て<b>「${escapeHtml(rel.name)}」</b>の日</p>
        <p class="dk__text">${escapeHtml(SANKU_DAY_TEXT[rel.name])}</p>
      </div>`);
  }

  /* マヤ暦 */
  const dayMaya = dreamspellOf(ty, tm, td);
  const myKin = mv.dreamspell.kin;
  const myGlyphNo = (myKin - 1) % 20 + 1;
  const dayGlyphNo = (dayMaya.kin - 1) % 20 + 1;
  const grel = mayaGlyphRelation(myGlyphNo, dayGlyphNo);
  const nextKin = nextKinDate(myKin, ty, tm, td);
  const sameKin = dayMaya.kin === myKin;
  blocks.push(`
    <div class="dk">
      <p class="dk__head">マヤ暦 <small>260日で一周</small></p>
      <p class="dk__val">今日は<b>KIN${dayMaya.kin}「${escapeHtml(dayMaya.signature)}」</b></p>
      <p class="dk__text">${escapeHtml(MAYA_GLYPH_DAY[dayMaya.glyph])}</p>
      <p class="dk__text">紋章の色は<b>${escapeHtml(dayMaya.color)}</b>。${escapeHtml(MAYA_COLOR_DAY[dayMaya.color])}日です。</p>
      <p class="dk__text">KIN${dayMaya.wave.startKin}「${escapeHtml(dayMaya.wave.glyph)}」から始まる13日間の<b>${dayMaya.toneNo}日目</b>。音${dayMaya.toneNo}・${escapeHtml(dayMaya.tone)}は${escapeHtml(MAYA_TONE_TEXT[dayMaya.tone])}</p>
      ${sameKin
        ? `<p class="dk__text"><b>今日はあなたのKINそのものの日です。</b>260日に一度だけ回ってくる日で、マヤ暦での誕生日にあたります。</p>`
        : (grel ? `<p class="dk__text">あなたの${escapeHtml(mv.dreamspell.glyph)}から見て<b>${escapeHtml(grel)}</b>の紋章の日。${escapeHtml(MAYA_GLYPH_REL_TEXT[grel])}</p>` : "")}
      ${nextKin ? `<p class="dk__sub">あなたのKIN${myKin}が次にめぐるのは ${nextKin.y}年${nextKin.m}月${nextKin.d}日</p>` : ""}
    </div>`);

  /* 四柱推命の日運 */
  const dk = dayKoyomi(ty, tm, td);
  if (fp && fp.dayMaster !== null && fp.dayMaster !== undefined) {
    const god = tenGod(fp.dayMaster, dk.stem);
    blocks.push(`
      <div class="dk">
        <p class="dk__head">四柱推命 <small>10日で一周</small></p>
        <p class="dk__val">今日の日柱は<b>${escapeHtml(dk.eto)}</b>。あなたの日主 ${escapeHtml(KAN[fp.dayMaster])} から見て<b>「${escapeHtml(god)}」</b>の日</p>
        <p class="dk__text">${escapeHtml(TENGOD_INFO[god] || "")}</p>
      </div>`);
  }

  /* 暦注 */
  const holiday = holidayOf(ty, tm, td);
  const todayKo = ko72On(ty, tm, td);
  const goodTags = dk.good.map((t) => `<span class="dk__tag dk__tag--good">${escapeHtml(t)}</span>`).join("");
  const badTags = dk.bad.filter((t) => t !== "仏滅").map((t) => `<span class="dk__tag dk__tag--bad">${escapeHtml(t)}</span>`).join("");
  const holidayTag = holiday ? `<span class="dk__tag dk__tag--holiday">${escapeHtml(holiday)}</span>` : "";
  blocks.push(`
    <div class="dk">
      <p class="dk__head">今日の暦注</p>
      <p class="dk__val">六曜は<b>${escapeHtml(dk.rokuyo || "—")}</b>、十二直は<b>${escapeHtml(dk.junichoku)}</b>、旧暦${dk.lunar ? `${dk.lunar.leap ? "閏" : ""}${dk.lunar.num}月${dk.lunar.day}日` : "—"}</p>
      ${(holidayTag || goodTags || badTags) ? `<p class="dk__tags">${holidayTag}${goodTags}${badTags}</p>` : '<p class="dk__text">名前のついた吉日・凶日はありません。</p>'}
      ${dk.gedan.length ? `<p class="dk__text">昔の暦の下の段(暦注下段)では<b>${dk.gedan.map(escapeHtml).join("・")}</b>。${escapeHtml(GEDAN_TEXT[dk.gedan[0]])}。</p>` : ""}
      ${dk.gedanBad.length ? `<p class="dk__text">避けるとされる日では<b>${dk.gedanBad.map(escapeHtml).join("・")}</b>。${escapeHtml(GEDAN_BAD_TEXT[dk.gedanBad[0]])}。</p>` : ""}
      <p class="dk__text">日家九星は<b>${escapeHtml(KYUSEI_NAME[dk.kyusei.star - 1])}</b>(${dk.kyusei.yoton ? "陽遁" : "陰遁"})、中国の択日でいう十二天神は<b>${escapeHtml(dk.tenshin)}</b>(${dk.tenshinGood ? "黄道" : "黒道"})。${escapeHtml(TENSHIN_TEXT[dk.tenshin] || "")}。</p>
      ${todayKo ? `<p class="dk__text">七十二候は<b>「${escapeHtml(todayKo.name)}」</b>(${escapeHtml(todayKo.yomi)})。${escapeHtml(todayKo.meaning)}ころ(${todayKo.m}月${todayKo.d}日から)。</p>` : ""}
      <p class="dk__sub"><a href="calendar/">吉日カレンダーで今月ぜんたいを見る</a></p>
    </div>`);

  /* 生まれてからの日数 */
  const { born, lived, toBd } = lifeDays(p, today);
  const nextRound = (Math.floor(lived / 1000) + 1) * 1000;
  blocks.push(`
    <div class="dk">
      <p class="dk__head">生まれてからの日数</p>
      <p class="dk__val">今日で<b>${lived.toLocaleString("ja-JP")}日目</b>${toBd === 0 ? " ・ <b>今日は誕生日です</b>" : ` ・ 次の誕生日まであと${toBd}日`}</p>
      <p class="dk__sub">${nextRound.toLocaleString("ja-JP")}日目は ${(() => { const t = jdnToDate(born + nextRound); return `${t.y}年${t.m}月${t.d}日`; })()}（あと${nextRound - lived}日）</p>
    </div>`);

  return `
    <div class="daily__calc">
      <p class="daily__calc-title">占いごとに見る今日</p>
      <p class="daily__calc-lead">どれも暦と生年月日から計算していて、同じ日なら誰が出しても同じ答えになります。</p>
      ${blocks.join("")}
    </div>`;
}

function buildShareText(p, f, today, w, fp, sk, mv, L) {
  const num = NUMEROLOGY[p.lifePath];
  const label = `${today.getFullYear()}/${today.getMonth() + 1}/${today.getDate()}`;
  const pill = [fp.year, fp.month, fp.day, fp.hour]
    .filter(Boolean).map((x) => KAN[x.stem] + SHI[x.branch]).join(" ");
  const signOfKey = (k) => ZODIAC[w.positions.find((x) => x.key === k).sign].name;
  /* 今日ぶんの、計算で決まる部分 */
  const ty = today.getFullYear(), tm = today.getMonth() + 1, td = today.getDate();
  const tShuku = honmeiShukuByLunar(ty, tm, td);
  const tMaya = dreamspellOf(ty, tm, td);
  const tRel = (sk && sk.main && tShuku) ? sankuRelation(sk.main.index, tShuku.index).name : null;
  const todayCalc = `今日の宿曜 ${tShuku ? tShuku.name + "宿" : "—"}`
    + (tRel ? `(あなたから見て「${tRel}」の日)` : "")
    + ` / 今日のKIN${tMaya.kin}「${tMaya.signature}」`;
  return [
    `【生まれ日診断】${fmtDate(p.y, p.m, p.d)}生まれ`,
    `ライフパスナンバー ${p.lifePath}「${num.key}」`,
    `${KYUSEI[p.honmeisei].name} / ${p.eto.label} / ${WEEKDAY[p.weekday].name}生まれ / ${MOON[p.moonPhase].name}`,
    `西洋占星術 太陽:${signOfKey("sun")} 月:${signOfKey("moon")}${w.asc ? ` ASC:${ZODIAC[w.asc.sign].name}` : ""}`,
    `四柱推命 ${pill}(日主 ${KAN[fp.dayMaster]})`,
    `宿曜 ${sk && sk.main ? sk.main.name + "宿" : "—"} / マヤ暦 KIN${mv.dreamspell.kin}「${mv.dreamspell.signature}」`,
    ``,
    `${label}の運勢 ${stars(f.overall)}`,
    f.message,
    todayCalc,
    `ラッキーカラー ${L.luck.color}・ナンバー ${L.nums.day}・フード ${L.luck.food}・方位 ${L.dirs.dirs.filter((d) => d.good).map((d) => d.dir).join("・") || "なし"}`,
    ``,
    `https://hakoniwalab.com/birthday-fortune/`,
  ].join("\n");
}

/* ---------- 西洋占星術(出生図) ---------- */

function buildWesternHtml(w) {
  const rows = w.positions.map((p) => {
    const info = PLANET_INFO[p.key];
    const zd = ZODIAC[p.sign];
    const mark = (p.key === "moon" && w.moonUncertain)
      ? ' <span class="chart__flag">この日は星座が変わります</span>' : "";
    return `
      <tr>
        <th><span class="chart__planet">${escapeHtml(info.name)}</span><small>${escapeHtml(info.label)}</small></th>
        <td><b>${escapeHtml(zd.name)}</b> <span class="chart__deg">${p.deg.toFixed(1)}度</span>${mark}
          <span class="chart__read">${escapeHtml(PLANET_SIGN[p.key][p.sign])}</span>
          <span class="chart__memo">${escapeHtml(info.text)}</span></td>
      </tr>`;
  }).join("");

  const ascRow = w.asc ? `
      <tr class="chart__row--asc">
        <th><span class="chart__planet">ASC</span><small>第一印象</small></th>
        <td><b>${escapeHtml(ZODIAC[w.asc.sign].name)}</b> <span class="chart__deg">${w.asc.deg.toFixed(1)}度</span>
          <span class="chart__memo">${escapeHtml(ASC_TEXT)}</span></td>
      </tr>
      <tr class="chart__row--asc">
        <th><span class="chart__planet">MC</span><small>社会での顔</small></th>
        <td><b>${escapeHtml(ZODIAC[w.mc.sign].name)}</b> <span class="chart__deg">${w.mc.deg.toFixed(1)}度</span>
          <span class="chart__memo">天頂の星座。仕事や、人から見られたい姿を表すとされます。</span></td>
      </tr>` : "";

  const total = w.positions.length;
  const bars = (arr, defs, max) => defs.map((def, i) => `
      <div class="bar">
        <span class="bar__name">${escapeHtml(def.name)}</span>
        <span class="bar__track"><span class="bar__fill" style="width:${Math.round(arr[i] / max * 100)}%"></span></span>
        <span class="bar__n">${arr[i]}</span>
        <span class="bar__memo">${escapeHtml(def.key || def.text)}</span>
      </div>`).join("");

  const strongest = ELEMENT4[w.elements.indexOf(Math.max(...w.elements))];
  const quality = QUALITY3[w.qualities.indexOf(Math.max(...w.qualities))];

  const notice = w.hasTime
    ? (w.asc ? "" : '<p class="item__note">生まれた場所も選ぶと、アセンダント(第一印象の星座)とMCが出せます。</p>')
    : '<p class="item__note item__note--warn">※ 生まれた時刻が未入力のため、<b>正午で計算</b>しています。月は1日で約13度動くので、月星座は隣になることがあります。アセンダントは出せません。</p>';

  return `
    <p class="chart__lead">生まれた瞬間に、空のどこに星があったか。よく言う「星座」は太陽の位置だけで、出生図はその一部にすぎません。</p>
    <div class="chart__scroll">
      <table class="chart__table">
        <tbody>${rows}${ascRow}</tbody>
      </table>
    </div>
    ${notice}
    <p class="chart__sub">エレメントの偏り</p>
    <div class="bars">${bars(w.elements, ELEMENT4, total)}</div>
    <p class="item__text">いちばん多いのは<b>${escapeHtml(strongest.name)}</b>(${escapeHtml(strongest.text)})、動き方は<b>${escapeHtml(quality.name)}</b>寄り(${escapeHtml(quality.text)})。</p>
    <p class="chart__sub">3区分(動き方)</p>
    <div class="bars">${bars(w.qualities, QUALITY3, total)}</div>
  `;
}

/* ---------- 四柱推命(命式) ---------- */

function pillarCell(p, label, god) {
  if (!p) {
    return `<td class="pil pil--empty"><span class="pil__label">${escapeHtml(label)}</span><span class="pil__none">—</span>
      <span class="pil__memo">時刻の入力が必要</span></td>`;
  }
  return `<td class="pil">
      <span class="pil__label">${escapeHtml(label)}</span>
      <span class="pil__kan">${escapeHtml(KAN[p.stem])}</span>
      <span class="pil__shi">${escapeHtml(SHI[p.branch])}</span>
      <span class="pil__memo">${escapeHtml(god || "")}</span>
    </td>`;
}

/*
 * 空亡(天中殺)の年がいつ来るか。計算は tenchusatsu.js(天中殺の計算機と同じ関数)。
 * 読み込まれていなければ、計算機へのリンクだけ出す。
 */
function buildKuboTimingHtml(branches) {
  const link = '<a href="tenchusatsu/">天中殺の計算(年・月・日の時期)</a>';
  if (typeof tcsYearPeriods !== "function") return `<p class="item__note">→ ${link}</p>`;
  const now = new Date();
  const today = jdn(now.getFullYear(), now.getMonth() + 1, now.getDate());
  const list = tcsYearPeriods(branches, now.getFullYear() - 1, now.getFullYear() + 13);
  const cur = list.find((p) => tcsIn(p, today));
  const next = list.find((p) => p.start.idx > today);
  const name = SHI[branches[0]] + SHI[branches[1]];
  const when = cur
    ? `いまは年の天中殺の中です(${tcsFmt(cur.start)}〜${tcsFmt(cur.end)})。`
    : `次の年の天中殺は${tcsFmt(next.start)}〜${tcsFmt(next.end)}です。`;
  return `<p class="item__note">算命学では${escapeHtml(name)}天中殺と呼びます。${escapeHtml(when)}月の天中殺・日の天中殺は${link}で出せます。</p>`;
}

function buildSanmeiHtml(fp, hasTime, prefName) {
  const dm = KAN_INFO[fp.dayMaster];
  const total = fp.elements.reduce((a, b) => a + b, 0);
  const bars = fp.elements.map((n, i) => `
      <div class="bar">
        <span class="bar__name">${escapeHtml(GOGYO_INFO[i].name)}</span>
        <span class="bar__track"><span class="bar__fill" style="width:${Math.round(n / total * 100)}%"></span></span>
        <span class="bar__n">${n}</span>
        <span class="bar__memo">${escapeHtml(GOGYO_INFO[i].text)}</span>
      </div>`).join("");

  const missing = fp.elements.map((n, i) => (n === 0 ? GOGYO_INFO[i].name : null)).filter(Boolean);
  const missingText = missing.length
    ? `命式に<b>${escapeHtml(missing.join("・"))}</b>がありません。足りない働きは、意識して外から補うと良いとされます。`
    : "五行が5つともそろっています。かたよりの少ない命式です。";

  const localNote = fp.localShiftMin
    ? `<p class="item__note">※ ${escapeHtml(prefName)}は明石(東経135度)と${Math.abs(fp.localShiftMin)}分${fp.localShiftMin > 0 ? "進んで" : "遅れて"}いるため、その分を補正した地方時で時柱を出しています。</p>`
    : "";

  return `
    <p class="chart__lead">生まれた年・月・日・時を、それぞれ十干十二支の2文字で表したものが命式です。中心は<b>日柱の上の字(日干)</b>で、これがあなた自身を表します。</p>
    <div class="chart__scroll">
      <table class="pillars">
        <tbody><tr>
          ${pillarCell(fp.year, "年柱", fp.tenGods.year)}
          ${pillarCell(fp.month, "月柱", fp.tenGods.month)}
          ${pillarCell(fp.day, "日柱", "自分")}
          ${pillarCell(fp.hour, "時柱", fp.tenGods.hour)}
        </tr></tbody>
      </table>
    </div>
    ${hasTime ? "" : '<p class="item__note item__note--warn">※ 生まれた時刻が未入力のため<b>時柱は出せません</b>。年柱・月柱・日柱は時刻がなくても確定します。</p>'}
    ${localNote}

    <div class="item item--daymaster">
      <p class="item__head"><span class="badge badge--accent">日主</span>${escapeHtml(dm.name)}<small>(${escapeHtml(dm.yomi)}・${escapeHtml(dm.elem)})</small></p>
      <p class="item__key">イメージは「${escapeHtml(dm.image)}」</p>
      <p class="item__text">${escapeHtml(dm.text)}</p>
    </div>

    <div class="fgrid">
      <div class="item">
        <p class="item__head"><span class="badge">月柱の通変星</span>${escapeHtml(fp.tenGods.month)}</p>
        <p class="item__text">${escapeHtml(TENGOD_INFO[fp.tenGods.month])}。月柱は仕事や社会での立ち位置を表すとされ、命式の中でもっとも重く見ます。</p>
      </div>
      <div class="item">
        <p class="item__head"><span class="badge">十二運</span>${escapeHtml(fp.twelveFortune)}</p>
        <p class="item__text">${escapeHtml(TWELVE_INFO[fp.twelveFortune])}。日干から見た日支の勢いで、生まれつきの力の出方を表します。</p>
      </div>
      <div class="item">
        <p class="item__head"><span class="badge">空亡</span>${escapeHtml(SHI[fp.kubo[0]] + SHI[fp.kubo[1]])}</p>
        <p class="item__text">${escapeHtml(KUBO_TEXT)}</p>
        ${buildKuboTimingHtml(fp.kubo)}
      </div>
      <div class="item">
        <p class="item__head"><span class="badge">生まれた節</span>${escapeHtml(fp.sekki.name)}</p>
        <p class="item__text">${escapeHtml(`${fp.sekki.y}年${fp.sekki.m}月${fp.sekki.d}日 ${String(fp.sekki.hh).padStart(2, "0")}:${String(fp.sekki.mi).padStart(2, "0")}`)}に始まった「${escapeHtml(SHI[fp.month.branch])}月」の生まれです。四柱推命の月は暦の月ではなく、この節入りで切り替わります。</p>
      </div>
    </div>

    <p class="chart__sub">五行のバランス</p>
    <div class="bars">${bars}</div>
    <p class="item__text">${missingText}</p>
  `;
}

/* ---------- 宿曜占星術(二十七宿) ---------- */

function buildSukuyoHtml(s) {
  if (!s || !s.main) return '<p class="item__text">この年は旧暦の表を持っていないため、宿曜は出せません。</p>';
  const main = s.main;
  const l = main.lunar;
  const baseName = SHUKU27[SHUKU_MONTH_BASE[l.num - 1]][0];
  const gap = ((main.index - s.moon.index) % 27 + 27) % 27;
  const moonCell = s.agree
    ? `${escapeHtml(s.moon.name)}宿。この日は表と同じでした`
    : `<b>${escapeHtml(s.moon.name)}宿</b>。表より${gap}つ手前にいました`;
  return `
    <p class="chart__lead">生まれた日に、月が二十七の星宿のどこにいたか。インドで生まれ、密教とともに日本へ伝わった占いです。「宿曜経」という経典の名前が、そのまま呼び名になりました。</p>
    <div class="item">
      <p class="item__head">${escapeHtml(main.name)}宿 <small>${escapeHtml(main.yomi)}しゅく ・ 二十七宿の${main.index + 1}番目</small></p>
      <p class="item__text">${escapeHtml(SHUKU27_TEXT[main.name])}</p>
    </div>
    <div class="chart__scroll">
      <table class="chart__table">
        <tbody>
          <tr><th>旧暦の誕生日</th><td>${l.leap ? "閏" : ""}${l.num}月${l.day}日<span class="chart__memo">宿曜は新暦ではなく旧暦で数えます</span></td></tr>
          <tr><th>決まり方</th><td>旧暦${l.num}月の1日は${escapeHtml(baseName)}宿。そこから${l.day - 1}日進めて${escapeHtml(main.name)}宿<span class="chart__memo">満月の日が、その月の名前の由来になった宿に来るよう組まれた表です</span></td></tr>
          <tr><th>実際の月の位置</th><td>${moonCell}<span class="chart__memo">歳差を補正した恒星基準。インドのナクシャトラと同じ測り方です</span></td></tr>
        </tbody>
      </table>
    </div>
    <p class="item__note">本命宿は<b>表の方式</b>で出しています。市販の宿曜暦や、公開されている宿曜カレンダーと同じ方式です。表は千年以上前に組まれた形をそのまま使っているので実際の空とはずれていて、1950年から2030年までの29,220日で調べたところ<b>2つが一致するのは2.9%だけ</b>でした。実際の月は表より2つ手前が34.0%、3つ手前が32.7%です。</p>
  `;
}

/* ---------- マヤ暦 ---------- */

function buildMayaHtml(mv, y, m, d, todayJdn, drift) {
  const ds = mv.dreamspell;
  const cl = mv.classic;
  const next = calendarRoundNext(y, m, d, todayJdn);
  const leapNote = ds.isLeapDay
    ? `<p class="item__note item__note--warn">※ 2月29日はドリームスペルでは<b>数に入れない日</b>です。ここでは翌日と同じ KIN${ds.kin} にしていますが、前日と同じ KIN${ds.leapAlt} とする流儀もあります。</p>`
    : "";
  return `
    <p class="chart__lead">マヤ暦は天文計算をいっさい使いません。日数を数えて割るだけで出ます。日本で「マヤ暦占い」と呼ばれているものと、遺跡の碑文から復元された本来の暦は別物なので、両方を並べました。</p>
    <div class="kin">
      <span class="kin__no">KIN ${ds.kin}</span>
      <span class="kin__sig">${escapeHtml(ds.signature)}</span>
      <span class="kin__label">ドリームスペル(13の月の暦)</span>
    </div>
    <div class="chart__scroll">
      <table class="chart__table">
        <tbody>
          <tr><th>太陽の紋章</th><td><b>${escapeHtml(ds.glyph)}</b><span class="chart__memo">${escapeHtml(MAYA_GLYPH_TEXT[ds.glyph])}</span></td></tr>
          <tr><th>銀河の音</th><td><b>音${ds.toneNo}・${escapeHtml(ds.tone)}</b><span class="chart__memo">${escapeHtml(MAYA_TONE_TEXT[ds.tone])}</span></td></tr>
          <tr><th>色</th><td><b>${escapeHtml(ds.color)}</b><span class="chart__memo">${escapeHtml(MAYA_COLOR_TEXT[ds.color])}</span></td></tr>
          <tr><th>ウェイブスペル</th><td>${escapeHtml(ds.wave.glyph)}(KIN${ds.wave.startKin}から13日間)<span class="chart__memo">13日ごとのまとまり。その最初の日の紋章が、13日間ぜんたいのテーマになります</span></td></tr>
        </tbody>
      </table>
    </div>
    ${leapNote}
    <p class="chart__sub">伝統マヤだと</p>
    <div class="chart__scroll">
      <table class="chart__table">
        <tbody>
          <tr><th>長期暦</th><td><b>${cl.longCount.text}</b><span class="chart__memo">起点からの通算日数を、バクトゥン・カトゥン・トゥン・ウィナル・キンで表したもの。起点から${cl.longCount.days.toLocaleString("ja-JP")}日目です</span></td></tr>
          <tr><th>ツォルキン</th><td><b>${cl.tzolkin.num}${escapeHtml(cl.tzolkin.name)}</b>(260日の${cl.tzolkin.order}番目)<span class="chart__memo">1〜13の数と、20の日名の組み合わせ</span></td></tr>
          <tr><th>ハアブ</th><td><b>${cl.haab.day}${escapeHtml(cl.haab.month)}</b><span class="chart__memo">20日×18か月＋余りの5日で365日</span></td></tr>
          <tr><th>次に同じ日付が巡る日</th><td>${next.y}年${next.m}月${next.d}日<span class="chart__memo">ツォルキンとハアブの組み合わせは52年(18,980日)で一周します</span></td></tr>
        </tbody>
      </table>
    </div>
    <p class="item__note">ドリームスペルは<b>2月29日を数えません</b>。基準の1987年7月26日から今日までにうるう日が${drift}回あったので、途切れずに数え続ける伝統マヤとは<b>${drift}日ぶん離れて</b>います。どちらが正しいという話ではなく、別の暦だと考えるのが正確です。</p>
  `;
}

/* ---------- 世界の暦 ---------- */

function buildWorldHtml(wc, hasTime) {
  const h = wc.hebrew, i = wc.islamic, ind = wc.indian;
  return `
    <p class="chart__lead">同じ一日でも、暦が変われば日付は変わります。ここに出しているのは、すべて計算だけで求められるものです。</p>
    <div class="chart__scroll">
      <table class="chart__table">
        <tbody>
          <tr><th>ユダヤ暦</th><td><b>${h.year}年 ${escapeHtml(h.name)}月 ${h.day}日</b>${h.leapYear ? "(閏月のある年)" : ""}<span class="chart__memo">太陽太陰暦。新年が特定の曜日に来ないよう1〜2日ずらす規則まで含めて、すべて計算で決まります</span></td></tr>
          <tr><th>ヒジュラ暦</th><td><b>${i.year}年 ${escapeHtml(i.name)}月 ${i.day}日</b><span class="chart__memo">純粋な太陰暦で、季節とずれ続けます。ここでは計算式による暦を使っているので、新月を目で見て決める各国の暦とは1〜2日ずれます</span></td></tr>
          <tr><th>ナクシャトラ</th><td><b>${escapeHtml(ind.nakshatra)}</b>(第${ind.nakshatraNo}宿・宿曜の${escapeHtml(ind.nakshatraShuku)}宿)<span class="chart__memo">月がいた星宿。日本の二十七宿のもとになった区分です</span></td></tr>
          <tr><th>ティティ</th><td><b>${escapeHtml(ind.paksha)}の${ind.tithiInPaksha}日目</b><span class="chart__memo">月と太陽の角度を12度ずつ30に区切ったもの。白分は新月から満月へ、黒分は満月から新月へ向かう半月です</span></td></tr>
          <tr><th>インド占星術の星座</th><td>太陽 <b>${escapeHtml(ind.sunRashiJp)}座</b>(${escapeHtml(ind.sunRashi)}) ／ 月 <b>${escapeHtml(ind.moonRashiJp)}座</b>(${escapeHtml(ind.moonRashi)})<span class="chart__memo">恒星を基準にするので、西洋占星術の星座とは1つずれることがほとんどです</span></td></tr>
          <tr><th>ユリウス通日</th><td><b>${wc.jdn.toLocaleString("ja-JP")}</b><span class="chart__memo">紀元前4713年から数えた通し番号。暦を変換するときの共通のものさしで、このページの計算もすべてここを経由しています</span></td></tr>
        </tbody>
      </table>
    </div>
    ${hasTime ? "" : '<p class="item__note">※ ナクシャトラとティティは時刻で変わります。生まれた時刻が未入力のため<b>正午で計算</b>しています。</p>'}
  `;
}

/* ---------- 広告(A8.net) ----------
 * ラッキーショップ: 商品リンクで、本命星と干支のカテゴリへ飛ばす(九星=294+本命星 1〜9、十二支=443+子0〜亥11)
 * blue-rose: 商品リンクが使えないので、広告主のテキスト素材「【blue-rose】」をそのまま使う(素材の文言は変えない)
 * どちらも効果をうたわない。サイトの立場(占いに科学的根拠はない)に合わせて注記を添える
 */
const LUCKY_MAT = "4BCFNI+7DJLUA+1JT6+BW8O2";
const LUCKY_PIXEL = `<img border="0" width="1" height="1" src="https://www16.a8.net/0.gif?a8mat=${LUCKY_MAT}" alt="">`;
const SHI_YOMI = ["ね", "うし", "とら", "う", "たつ", "み", "うま", "ひつじ", "さる", "とり", "いぬ", "い"];
const BLUE_ROSE_LINK = `<a class="result-card__link result-card__link--offer" href="https://px.a8.net/svt/ejp?a8mat=4BCFNI+8PRPUA+5SGG+BX3J6" target="_blank" rel="nofollow sponsored noopener">【blue-rose】<span class="badge badge--pr">PR</span></a><img border="0" width="1" height="1" src="https://www19.a8.net/0.gif?a8mat=4BCFNI+8PRPUA+5SGG+BX3J6" alt="">`;

function luckyLink(categoryId, label) {
  const url = encodeURIComponent(`https://www.lucky-shop.jp/category/${categoryId}/`);
  return `<a class="result-card__link result-card__link--offer" href="https://px.a8.net/svt/ejp?a8mat=${LUCKY_MAT}&amp;a8ejpredirect=${url}" target="_blank" rel="nofollow sponsored noopener">${escapeHtml(label)}<span class="badge badge--pr">PR</span></a>`;
}

/* 守り本尊のペンダント(通常商品)。商品番号は 2303<MAMORI_HONZON の番号>000(2026-10-17 に8つとも確認) */
function luckyItemLink(k, label) {
  const url = encodeURIComponent(`https://www.lucky-shop.jp/item/2303${k}000.html`);
  return `<a class="result-card__link result-card__link--offer" href="https://px.a8.net/svt/ejp?a8mat=${LUCKY_MAT}&amp;a8ejpredirect=${url}" target="_blank" rel="nofollow sponsored noopener">${escapeHtml(label)}<span class="badge badge--pr">PR</span></a>`;
}

function buildOfferHtml(p) {
  const ks = KYUSEI[p.honmeisei];
  const s = p.eto.shiIndex;
  const animal = `${SHI[s]}(${SHI_YOMI[s]})年`;
  const mk = MAMORI_OF_SHI[p.etoRisshun.shiIndex];
  return `
    <div class="item">
      <p class="item__head"><span class="badge">縁起物</span>${escapeHtml(ks.name)}・${escapeHtml(animal)}生まれの方へ</p>
      <p class="item__text">本命星や干支、守り本尊にちなんだ置物や小物を扱うお店があります。自分へのお守りや贈り物として、気持ちの区切りに選ぶ人もいます。</p>
      <div class="offer-links">${luckyLink(294 + p.honmeisei, `${ks.name}の縁起物を見る`)}${luckyLink(443 + s, `${animal}の縁起物を見る`)}${luckyItemLink(mk, `守り本尊(${MAMORI_HONZON[mk].name})のペンダントを見る`)}${LUCKY_PIXEL}</div>
      <p class="item__note">※ 縁起物に科学的な効果はありません。気持ちを整える小物として楽しむものです。</p>
    </div>
    <div class="item">
      <p class="item__head"><span class="badge">相談</span>占い師に直接聞いてみたい方へ</p>
      <p class="item__text">この診断は、生年月日から計算した一般的な読み方です。自分の状況に合わせて話を聞きたいときは、チャットで占い師に相談できるサービスもあります。</p>
      <div class="offer-links">${BLUE_ROSE_LINK}</div>
      <p class="item__note">※ 鑑定は有料です。料金と使い方は、利用する前にサイトで確かめてください。</p>
    </div>`;
}

function render(v) {
  const { y, m, d } = v;
  const hasTime = v.hour !== null && v.hour !== undefined && v.hour !== "";
  const hour = hasTime ? Number(v.hour) : null;
  const minute = hasTime ? Number(v.minute || 0) : 0;
  const hasPref = v.pref !== null && v.pref !== undefined && v.pref !== "";
  const pref = hasPref ? PREFS[Number(v.pref)] : null;
  const place = pref ? { lat: pref[1], lon: pref[2] } : null;

  const today = new Date();
  const p = buildProfile(y, m, d, today, hour, minute);
  const w = westernChart(y, m, d, hour, minute, place);
  const fp = fourPillars(y, m, d, hour, minute, pref ? pref[2] : null);

  // 年運・月運。どちらも立春・節入りで区切るので、今日の節月から年と月を取る
  const ty = today.getFullYear(), tm = today.getMonth() + 1, td = today.getDate();
  const nowSolar = solarMonthOf(ty, tm, td, 12, 0);
  const fYear = nowSolar.yearForPillar;
  const fYearBranch = ((fYear - 4) % 12 + 12) % 12;
  const monthLabel = `${SHI[nowSolar.branch]}月(${nowSolar.sekki.m}/${nowSolar.sekki.d} ${nowSolar.sekki.name}から)`;
  const yf = yearlyFortune(y, m, d, fYear, PERIOD_POOLS);
  const mf = monthlyFortune(y, m, d, fYear, fYearBranch, nowSolar.branch, monthLabel, PERIOD_POOLS);

  const sk = sukuyoOf(y, m, d, hour, minute);
  const mv = mayaOf(y, m, d);
  const L = dailyLuckyOf(p, today);
  const f = dailyFortune(y, m, d, today, DAILY_POOLS, L.palace);
  const flow = dailyFlow(p, sk, fp, today, 7, DAILY_POOLS);
  const wc = worldCalendarsOf(y, m, d, hour, minute);

  if (resultAge) resultAge.innerHTML = buildAgeHtml(p, today); // 公開直後に古いHTMLと組み合わさっても止まらないように
  resultBody.innerHTML = buildProfileHtml(p);
  westernBody.innerHTML = buildWesternHtml(w);
  sanmeiBody.innerHTML = buildSanmeiHtml(fp, hasTime, pref ? pref[0] : "");
  sukuyoBody.innerHTML = buildSukuyoHtml(sk);
  mayaBody.innerHTML = buildMayaHtml(mv, y, m, d, jdn(ty, tm, td), dreamspellDrift(ty, tm, td));
  worldBody.innerHTML = buildWorldHtml(wc, hasTime);
  dailyBody.innerHTML = buildDailyHtml(f, today, L, KYUSEI[p.honmeisei].name, flow, buildDailyCalcHtml(sk, mv, fp, p, today, L));
  flowBody.innerHTML = buildFlowHtml(yf, mf, KYUSEI[p.honmeisei].name, buildHouiHtml(p.honmeisei, fYear));
  yakuBody.innerHTML = buildYakuHtml(y, today);
  offerBody.innerHTML = buildOfferHtml(p);
  shareText = buildShareText(p, f, today, w, fp, sk, mv, L);
  introSection.hidden = true;
  resultSection.hidden = false;
  window.scrollTo({ top: 0, behavior: "smooth" });
}

/* ---------- イベント ---------- */

function currentInput() {
  return {
    y: Number(selYear.value),
    m: Number(selMonth.value),
    d: Number(selDay.value),
    hour: selHour.value === "" ? null : Number(selHour.value),
    minute: Number(selMinute.value || 0),
    pref: selPref.value === "" ? null : Number(selPref.value),
  };
}

form.addEventListener("submit", (e) => {
  e.preventDefault();
  const v = currentInput();
  const { y, m, d } = v;
  if (!isValidDate(y, m, d)) {
    formError.hidden = false;
    formError.textContent = `${y}年${m}月${d}日は存在しない日付です。`;
    return;
  }
  const now = new Date();
  if (new Date(y, m - 1, d) > now) {
    formError.hidden = false;
    formError.textContent = "未来の日付は入力できません。";
    return;
  }
  formError.hidden = true;
  save(v);
  render(v);
});

btnCopy.addEventListener("click", async () => {
  // 共有APIはクリック直後にしか呼べないので、ここで分岐する
  if (navigator.share) {
    try {
      await navigator.share({ text: shareText });
      return;
    } catch (e) {
      if (e && e.name === "AbortError") return; // ユーザーがキャンセル
    }
  }
  try {
    await navigator.clipboard.writeText(shareText);
    btnCopy.textContent = "コピーしました";
    setTimeout(() => { btnCopy.textContent = "結果をシェア・コピー"; }, 2000);
  } catch (err) {
    btnCopy.textContent = "コピーに失敗しました";
  }
});

btnRestart.addEventListener("click", () => {
  clearSaved();
  resultSection.hidden = true;
  introSection.hidden = false;
  window.scrollTo({ top: 0, behavior: "smooth" });
});

/* ---------- 起動 ---------- */

fillSelects();
const saved = loadSaved();
if (saved) {
  selYear.value = String(saved.y);
  selMonth.value = String(saved.m);
  selDay.value = String(saved.d);
  // 時刻・場所は旧バージョンの保存には無いので、あるときだけ戻す
  if (saved.hour !== null && saved.hour !== undefined) {
    selHour.value = String(saved.hour);
    selMinute.value = String(saved.minute || 0);
  }
  if (saved.pref !== null && saved.pref !== undefined) selPref.value = String(saved.pref);
  render(saved);
}

// 結果の目次(2026-12-12)。押した結果の所まで動かす。URL に # を付けないのは、
// 戻るボタンが目次の行き来に使われて、ページから出にくくならないようにするため。
// なめらかに動かさず一気に飛ぶ(マヤ暦までは約14,000px。なめらかだと時間がかかり、途中で指が触れると止まる)
document.querySelector(".result-toc").addEventListener("click", (e) => {
  const a = e.target.closest('a[href^="#"]');
  if (!a) return;
  const el = document.getElementById(a.getAttribute("href").slice(1));
  if (!el) return;
  e.preventDefault();
  el.scrollIntoView({ block: "start" });
});
