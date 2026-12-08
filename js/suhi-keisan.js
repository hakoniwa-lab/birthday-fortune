/*
 * 数秘術の計算方法の記事(guide/suhi-keisan/)用の計算部品。DOM非依存。
 * 記事の数字を出す tools/koyomi-articles/gen_suhi_keisan.js も、このファイルをそのまま読む。
 *
 * - ライフパスナンバーの3通りの計算(途中の式つき)
 *     site: 年・月・日を別々に足す。途中で11・22・33が出たら残す(fortune.js の lifePathNumber と同じ)
 *     all : 生年月日の数字を全部一度に足す
 *     each: 年・月・日をそれぞれ1桁まで落としてから足す(途中の11・22は残さない。最後の11・22は残す)
 * - かな → ローマ字(3通り)と、名前の数(ピタゴラス式の文字表 a=1 … i=9, j=1 …)
 *     passport: 外務省のヘボン式(旅券)。ん は B・M・P の前で m、っち は tch、のばす音の お・う は書かない(名前の末尾の お は書く)
 *     hepburn : 2025年の内閣告示「ローマ字のつづり方」で、のばす音を符号なしで書く書き方(仮名どおりに母音を並べる。ん は常に n、っ は常に子音を重ねる)
 *     kunrei  : 昭和29年の告示の第1表(訓令式)。si・ti・tu・hu・zi・sya…。のばす音は hepburn と同じく仮名どおりに数える
 */

/* ---------- 数を足す ---------- */

function skDigitSum(n) {
  return String(n).split("").reduce(function (a, c) { return a + Number(c); }, 0);
}

/* 1桁になるまで足し、途中の数を全部返す。keep に入っている数が出たら止める */
function skReduceSteps(n, keep) {
  var steps = [n];
  var x = n;
  while (x > 9 && keep.indexOf(x) < 0) { x = skDigitSum(x); steps.push(x); }
  return steps;
}

var SK_MASTER = [11, 22, 33];

function skLast(a) { return a[a.length - 1]; }

/* 9で割った余りで決まる1桁(0なら9) */
function skRoot(n) { return n === 0 ? 0 : ((n - 1) % 9) + 1; }

/*
 * ライフパスナンバー3通り。戻り値 { n: 数, parts: [{label, steps}], total: 合計の途中式 }
 */
function skLifePath(y, m, d, method) {
  var parts, sum;
  if (method === "all") {
    var digits = (String(y) + String(m) + String(d)).split("").map(Number);
    sum = digits.reduce(function (a, b) { return a + b; }, 0);
    var st = skReduceSteps(sum, SK_MASTER);
    return { n: skLast(st), digits: digits, total: st };
  }
  var keep = method === "each" ? [] : SK_MASTER;
  parts = [y, m, d].map(function (v) { return skReduceSteps(v, keep); });
  sum = parts.reduce(function (a, p) { return a + skLast(p); }, 0);
  var t = skReduceSteps(sum, SK_MASTER);
  return { n: skLast(t), parts: parts, total: t };
}

/* ---------- 名前の数 ---------- */

/* a=1 … i=9、j=1 … r=9、s=1 … z=8 */
function skLetterValue(ch) {
  var c = ch.toLowerCase().charCodeAt(0) - 97;
  return c >= 0 && c < 26 ? (c % 9) + 1 : 0;
}

function skNameNumber(romaji) {
  var letters = romaji.toLowerCase().replace(/[^a-z]/g, "").split("");
  var sum = letters.reduce(function (a, ch) { return a + skLetterValue(ch); }, 0);
  var st = sum > 0 ? skReduceSteps(sum, SK_MASTER) : [0];
  return { sum: sum, n: skLast(st), steps: st, letters: letters };
}

/* 清音・濁音・半濁音。[ヘボン式, 訓令式] */
var SK_KANA = {
  "あ": "a", "い": "i", "う": "u", "え": "e", "お": "o",
  "か": "ka", "き": "ki", "く": "ku", "け": "ke", "こ": "ko",
  "が": "ga", "ぎ": "gi", "ぐ": "gu", "げ": "ge", "ご": "go",
  "さ": "sa", "し": ["shi", "si"], "す": "su", "せ": "se", "そ": "so",
  "ざ": "za", "じ": ["ji", "zi"], "ず": "zu", "ぜ": "ze", "ぞ": "zo",
  "た": "ta", "ち": ["chi", "ti"], "つ": ["tsu", "tu"], "て": "te", "と": "to",
  "だ": "da", "ぢ": ["ji", "zi"], "づ": "zu", "で": "de", "ど": "do",
  "な": "na", "に": "ni", "ぬ": "nu", "ね": "ne", "の": "no",
  "は": "ha", "ひ": "hi", "ふ": ["fu", "hu"], "へ": "he", "ほ": "ho",
  "ば": "ba", "び": "bi", "ぶ": "bu", "べ": "be", "ぼ": "bo",
  "ぱ": "pa", "ぴ": "pi", "ぷ": "pu", "ぺ": "pe", "ぽ": "po",
  "ま": "ma", "み": "mi", "む": "mu", "め": "me", "も": "mo",
  "や": "ya", "ゆ": "yu", "よ": "yo",
  "ら": "ra", "り": "ri", "る": "ru", "れ": "re", "ろ": "ro",
  "わ": "wa", "ゐ": "i", "ゑ": "e", "を": "o", "ゔ": "vu",
  "ぁ": "a", "ぃ": "i", "ぅ": "u", "ぇ": "e", "ぉ": "o", "ゎ": "wa"
};
var SK_SMALL_Y = { "ゃ": "a", "ゅ": "u", "ょ": "o" };

function skKata2Hira(s) {
  return s.replace(/[ァ-ヶ]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0x60); });
}

/* 1つの名前(姓または名)をかなの音節に分ける。読めない字があれば null */
function skSyllables(word, style) {
  var k = style === "kunrei" ? 1 : 0;
  var out = [];
  for (var i = 0; i < word.length; i++) {
    var c = word[i];
    if (c === "っ" || c === "ん" || c === "ー") { out.push({ kana: c, r: c }); continue; }
    var v = SK_KANA[c];
    if (v === undefined) return null;
    var r = typeof v === "string" ? v : v[k];
    var nx = word[i + 1];
    if (nx && SK_SMALL_Y[nx] && /i$/.test(r) && r.length > 1) {
      var vow = SK_SMALL_Y[nx];
      if (k === 0 && /^(shi|chi|ji)$/.test(r)) r = r.slice(0, -1) + vow;   // sha cha ja
      else r = r.slice(0, -1) + "y" + vow;                                   // kya sya tya zya
      out.push({ kana: c + nx, r: r }); i++;
      continue;
    }
    out.push({ kana: c, r: r });
  }
  return out;
}

/* 1つの名前をローマ字に。style = passport | hepburn | kunrei */
function skWordRomaji(word, style) {
  var syl = skSyllables(word, style);
  if (!syl) return null;
  var s = "";
  for (var i = 0; i < syl.length; i++) {
    var x = syl[i], next = syl[i + 1];
    var nr = next && next.r !== "っ" && next.r !== "ん" && next.r !== "ー" ? next.r : "";
    if (x.r === "っ") {
      if (!nr || /^[aiueo]/.test(nr)) continue;
      s += style === "passport" && /^ch/.test(nr) ? "t" : nr[0];
      continue;
    }
    if (x.r === "ん") {
      s += style === "passport" && /^[bmp]/.test(nr) ? "m" : "n";
      continue;
    }
    var prevVowel = s.slice(-1);
    if (x.r === "ー") {
      if (style !== "passport" && /[aiueo]/.test(prevVowel)) s += prevVowel;
      continue;
    }
    if (style === "passport" && /[ou]/.test(x.r) && x.r.length === 1) {
      var isLast = i === syl.length - 1;
      if (x.r === "o" && prevVowel === "o" && !isLast) continue;          // おお → o(末尾の お は書く)
      if (x.r === "u" && (prevVowel === "o" || prevVowel === "u")) continue; // おう・うう → o・u
    }
    s += x.r;
  }
  return s;
}

/*
 * 名前(かな)→ 3通りのローマ字と数。区切りは空白・中黒。
 * 戻り値 { ok, words: [かな], rows: [{style, romaji: [語], num: skNameNumber}] }
 */
var SK_STYLES = ["passport", "hepburn", "kunrei"];

function skNameAll(text) {
  var words = skKata2Hira(String(text).trim()).split(/[\s　・･]+/).filter(Boolean);
  if (!words.length) return { ok: false, reason: "empty" };
  var rows = [];
  for (var si = 0; si < SK_STYLES.length; si++) {
    var st = SK_STYLES[si];
    var rs = [];
    for (var w = 0; w < words.length; w++) {
      var r = skWordRomaji(words[w], st);
      if (r === null) return { ok: false, reason: "kana", word: words[w] };
      rs.push(r);
    }
    rows.push({ style: st, romaji: rs, num: skNameNumber(rs.join("")) });
  }
  return { ok: true, words: words, rows: rows };
}
