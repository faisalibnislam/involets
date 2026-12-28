/* window.IVPDF — the invoice, as an actual PDF.
 *
 * Export used to set a state, play an animation and raise a toast reading
 * "INV-0142.pdf saved to your downloads". No file was ever produced. There is
 * no PDF anywhere in the prototype.
 *
 * This draws one with pdf-lib: real vector text, selectable and searchable,
 * a few tens of kilobytes rather than the megabyte a rasterised screenshot
 * costs — and it stays sharp when a client zooms in or prints it.
 *
 * The document is set in the same faces as the desk. Recoleta comes from the
 * design system's own TTFs; everything else — Public Sans by default, or
 * whatever the brand names — is fetched from Google as woff2 and embedded,
 * which @pdf-lib/fontkit reads directly. A face that will not arrive falls
 * back to a standard one rather than failing the export.
 *
 * Loaded on demand. It is ~400 KB of library that most sessions never need.
 */

window.IVPDF = window.IVPDF || {};

(function () {
  if (window.IVPDF.__loaded) return;
  window.IVPDF.__loaded = true;

  var CDN = '/app/vendor/pdf-lib-1.17.1.min.js';
  var FONTKIT = '/app/vendor/fontkit-1.1.1.umd.min.js';
  var DS = '/_ds/involet-design-system-8d248931-c2e9-49d0-b437-b8acca6e310d/assets/fonts/';

  /* Points. A4 is the default because the desk's own Page size control is. */
  var SIZES = { A4: [595.28, 841.89], Letter: [612, 792] };
  var M = 52;                       /* the margin the sheet is drawn inside */

  var INK = [0.07, 0.06, 0.05];     /* --warm-950 */
  var QUIET = [0.46, 0.43, 0.39];   /* --warm-600 */
  /* The two stamps, in the colours the state pills wear on screen. */
  var SETTLED = [0.29, 0.45, 0.31]; /* --ink-sage */
  var GONE = [0.31, 0.36, 0.70];    /* --lav-600, the accent */
  var RULE = [0.91, 0.88, 0.83];    /* --warm-200 */
  var ACCENT = [0.31, 0.36, 0.70];  /* --lav-600 */

  /* '#4F5CB2' -> [0.31, 0.36, 0.70]. Returns null for anything unparseable, so
     a malformed colour falls back rather than painting the band black. */
  function hexRgb(hex) {
    var m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(hex || '').trim());
    if (!m) return null;
    var h = m[1];
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    return [parseInt(h.slice(0, 2), 16) / 255, parseInt(h.slice(2, 4), 16) / 255, parseInt(h.slice(4, 6), 16) / 255];
  }

  function script(src) {
    return new Promise(function (ok, no) {
      var s = document.createElement('script');
      s.src = src; s.async = true;
      s.onload = ok;
      s.onerror = function () { no(new Error('could not load ' + src)); };
      document.head.appendChild(s);
    });
  }

  var ready = null;
  function load() {
    if (!ready) {
      ready = (async function () {
        if (!window.PDFLib) await script(CDN);
        if (!window.fontkit) await script(FONTKIT);
      })();
    }
    return ready;
  }

  async function bytes(url) {
    var r = await fetch(url);
    if (!r.ok) throw new Error(url + ' → ' + r.status);
    return new Uint8Array(await r.arrayBuffer());
  }

  /* A data: URL for an uploaded logo, or nothing. Anything else is somebody
     else's server deciding how long our export takes. */
  function logoBytes(src) {
    if (!src || src.indexOf('data:image/') !== 0) return null;
    var comma = src.indexOf(',');
    var meta = src.slice(5, comma);
    if (meta.indexOf('base64') === -1) return null;
    var bin = atob(src.slice(comma + 1));
    var out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i += 1) out[i] = bin.charCodeAt(i);
    return { data: out, png: meta.indexOf('image/png') === 0 };
  }

  /* ---------- the brand's typefaces, in the document ----------
   *
   * The brand screen lets somebody choose the faces their invoices are set in,
   * and the exported PDF must be set in them too — a client receiving the
   * document should not see a different company from the one on screen.
   *
   * WOFF, NOT WOFF2, AND THE DIFFERENCE IS THE WHOLE BUG.
   *
   * These faces used to come from fonts.googleapis.com, which serves woff2.
   * @pdf-lib/fontkit has no brotli decompressor, so it read a woff2 the way a
   * person reads a sealed envelope: it got the metrics — widths, the cmap,
   * enough to lay text out and report sensible numbers — and nothing at all
   * of the outlines. Every exported invoice went out with its headings intact
   * (Recoleta, embedded from the design system's own TTF below) and every
   * other line drawn as .notdef. Rows of dots where the client's name should
   * be, on the one document this product exists to produce.
   *
   * Fontsource publishes the same Google families as WOFF version 1, which is
   * deflate — and deflate is what fontkit can actually undo. Same glyphs, same
   * latin subset, about 18 KB a face, and the text comes out as text.
   *
   * Static instances per weight, which woff2 from Google was not: a real 600
   * rather than a synthesised one, so the bold on an invoice is the family's
   * own bold.
   */
  var FONTS = 'https://cdn.jsdelivr.net/npm/@fontsource/';
  /* "Source Sans 3" -> "source-sans-3", which is the package AND the file
     stem. Every family the brand screen offers resolves this way. */
  function slug(family) { return String(family || '').toLowerCase().replace(/\s+/g, '-'); }
  var faces = {};

  /* A font pdf-lib can actually write. The signature is the cheapest true
     answer: 00010000 / 'true' / 'ttcf' / 'OTTO' are sfnt, 'wOFF' is deflate
     and fontkit undoes it, 'wOF2' is brotli and fontkit does not — and a
     wOF2 that gets through is not an error anywhere, it is a silent page of
     blank lines. It is named here so it can never come back by accident. */
  function embeddable(data) {
    if (!data || data.length < 4) return false;
    var sig = String.fromCharCode(data[0], data[1], data[2], data[3]);
    return sig !== 'wOF2';
  }

  /* WHICH WEIGHTS THE FAMILY ACTUALLY HAS, asked once and remembered.
     Without this the bold is found by trying 600, then 700, then 500, then
     400 and keeping whatever answers — which for a display face that only
     ships a regular is three 404s in the network log before the right one,
     on every export. The package says so itself in one small file. */
  var metas = {};
  function brandWeights(family) {
    var name = slug(family);
    if (metas[name]) return metas[name];
    metas[name] = (async function () {
      var r = await fetch(FONTS + name + '@5/metadata.json');
      if (!r.ok) throw new Error('no metadata for ' + family);
      var m = await r.json();
      return (m && m.weights) || null;
    })().catch(function () { return null; });
    return metas[name];
  }

  function brandFace(family, weight) {
    var key = family + ':' + weight;
    if (faces[key]) return faces[key];
    var name = slug(family);
    faces[key] = (async function () {
      var data = await bytes(FONTS + name + '@5/files/' + name + '-latin-' + weight + '-normal.woff');
      if (!embeddable(data)) throw new Error('not a font this can embed');
      return data;
    })().catch(function (e) {
      /* A face that will not arrive is not a reason to fail an export, and
         retrying it on the next one is not worth the wait either — but it is
         a reason to SAY so. Falling back silently is how a branded invoice
         goes out in the wrong face with nothing anywhere to explain it. */
      if (window.console) console.warn('Involets: could not embed ' + key + ', falling back:', (e && e.message) || e);
      return null;
    });
    return faces[key];
  }

  /* Weights are asked for in order and the first that arrives wins: not every
     family on the list has a 600. */
  async function embedBrand(doc, family, weights) {
    if (!family) return null;
    /* Preference order, narrowed to what exists. A family with no 600 and no
       700 asks for its 400 once instead of missing three times first. */
    var have = await brandWeights(family);
    var want = weights;
    if (have && have.length) {
      want = weights.filter(function (w) { return have.indexOf(w) !== -1; });
      if (!want.length) want = [have.indexOf(400) !== -1 ? 400 : have[0]];
    }
    for (var i = 0; i < want.length; i += 1) {
      var data = await brandFace(family, want[i]);
      if (!data) continue;
      /* Subset, like the design system's own faces below. It is what turns
         the WOFF into the sfnt a PDF carries, and it keeps a branded invoice
         to a few tens of kilobytes. A face that still will not embed falls
         through to the standard PDF fonts: a document in the wrong face is a
         document somebody can read. */
      try { return await doc.embedFont(data, { subset: true }); } catch (e) { /* try the next weight */ }
    }
    return null;
  }

  function money(n, symbol) {
    var v = Number(n || 0);
    return (symbol || '$') + v.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  /* pdf-lib will not draw a glyph the embedded face does not have, and throws
     rather than dropping it. Anything outside the font's range becomes a
     question mark so one unusual character cannot fail the whole export. */
  function safe(font, text) {
    var s = String(text == null ? '' : text);
    var out = '';
    for (var i = 0; i < s.length; i += 1) {
      var ch = s[i];
      try { font.widthOfTextAtSize(ch, 10); out += ch; }
      catch (e) { out += '?'; }
    }
    return out;
  }

  function wrap(font, size, text, width) {
    var words = String(text || '').split(/\s+/).filter(Boolean);
    var lines = [];
    var line = '';
    words.forEach(function (w) {
      var next = line ? line + ' ' + w : w;
      if (font.widthOfTextAtSize(next, size) <= width) { line = next; return; }
      if (line) lines.push(line);
      /* one word wider than the column, such as a long link, is cut to fit */
      while (font.widthOfTextAtSize(w, size) > width && w.length > 1) {
        var cut = w.length - 1;
        while (cut > 1 && font.widthOfTextAtSize(w.slice(0, cut), size) > width) cut -= 1;
        lines.push(w.slice(0, cut));
        w = w.slice(cut);
      }
      line = w;
    });
    if (line) lines.push(line);
    return lines.length ? lines : [''];
  }

  window.IVPDF.build = async function (inv, opts) {
    await load();
    var PDFLib = window.PDFLib;
    var o = opts || {};
    var IV = window.IV;
    var biz = o.business || (IV && IV.business) || {};
    /* Symmetric with `biz` above: handed in, or read from the store. A caller
       that forgets used to silently get the default face. */
    var brand = o.brand || (IV && IV.brand) || {};
    /* Brand first when the person has set one, the business accent otherwise. */
    var accentHex = (brand.mode === 'custom' && brand.primary) || biz.accent;
    var client = o.client || {};
    /* The invoice's own currency wins: one billed in EUR by somebody who
       works in GBP must not be printed with a pound sign. */
    var code = inv.currency || biz.currencyCode || '';
    var symbol = o.currencySymbol
      || (code && window.IVCUR && window.IVCUR.symbol ? window.IVCUR.symbol(code) : '')
      || biz.currency
      || '$';

    var doc = await PDFLib.PDFDocument.create();
    doc.registerFontkit(window.fontkit);

    /* The faces the desk is drawing in. A brand names them; without one the
       document keeps the product's own pair. Recoleta ships with the design
       system, so it is read from disk rather than fetched. */
    var custom = brand.mode === 'custom';
    var headFamily = (custom && brand.heading) || 'Recoleta';
    var bodyFamily = (custom && brand.body) || 'Public Sans';

    var serif = null, serifBold = null;
    if (headFamily === 'Recoleta') {
      try {
        serif = await doc.embedFont(await bytes(DS + 'Recoleta-Regular.ttf'), { subset: true });
        serifBold = await doc.embedFont(await bytes(DS + 'Recoleta-SemiBold.ttf'), { subset: true });
      } catch (e) { serif = serifBold = null; }
    } else {
      serif = await embedBrand(doc, headFamily, [400]);
      serifBold = await embedBrand(doc, headFamily, [600, 700, 500, 400]);
    }
    /* An export that works in a plainer face beats one that fails. */
    if (!serif) serif = await doc.embedFont(PDFLib.StandardFonts.TimesRoman);
    if (!serifBold) serifBold = await doc.embedFont(PDFLib.StandardFonts.TimesRomanBold);

    /* Public Sans is the product's own sans and is on Google Fonts, so the
       body text is finally set in it too — it used to be Helvetica only
       because nothing here could fetch a webfont. */
    var sans = await embedBrand(doc, bodyFamily, [400]);
    var sansBold = await embedBrand(doc, bodyFamily, [600, 700, 500, 400]);
    if (!sans) sans = await doc.embedFont(PDFLib.StandardFonts.Helvetica);
    if (!sansBold) sansBold = await doc.embedFont(PDFLib.StandardFonts.HelveticaBold);

    /* Money in the invoice's own currency, through the app's one formatter:
       its symbol, its decimals (none for the yen) and its side of the figure.
       A symbol the typeface has no glyph for (a rupee or a taka in a latin
       subset) would print as "?", so then the ISO code stands in for it. */
    var CUR = window.IVCUR;
    /* Asked of the face itself: pdf-lib measures a missing glyph without
       complaint and then draws an empty box, so a width is no answer. The
       standard fonts have no face to ask and throw on what they cannot
       encode, which is the answer for them. */
    function has(font, str) {
      try {
        var face = font.embedder && font.embedder.font;
        for (var i = 0; i < str.length; i += 1) {
          if (face && face.hasGlyphForCodePoint) { if (!face.hasGlyphForCodePoint(str.codePointAt(i))) return false; }
          else font.widthOfTextAtSize(str[i], 10);
        }
        return true;
      } catch (e) { return false; }
    }
    var drawable = has(sans, symbol) && has(serifBold, symbol);
    function cash(n) {
      if (o.currencySymbol || !code || !CUR || !CUR.format) return money(n, drawable ? symbol : (code ? code + ' ' : '$'));
      return drawable ? CUR.format(n, code) : CUR.format(n, code, { codeOnly: true });
    }

    var size = SIZES[o.pageSize] || SIZES.A4;
    var page = doc.addPage(size);
    var W = size[0], H = size[1];
    var y = H - M;
    /* the brand's background, under everything (IV.paperOf keeps it light) */
    var paperHex = IV && IV.paperOf ? IV.paperOf(brand) : null;
    function paint() { if (paperHex && hexRgb(paperHex)) page.drawRectangle({ x: 0, y: 0, width: W, height: H, color: PDFLib.rgb.apply(null, hexRgb(paperHex)) }); }
    paint();
    /* As many pages as it takes. `room` starts the next one when `h` points
       are not left above the foot, where the footer is printed; until
       December 2026 a long invoice ran off its one page, total and all. */
    var foot = biz.footer ? M + 42 : M;
    function room(h, onNew) {
      if (y - h >= foot) return;
      page = doc.addPage(size);
      paint();
      y = H - M;
      text(biz.name || 'Involets', M, y, sans, 9, QUIET);
      right(String(inv.id || ''), W - M, y, sansBold, 9, QUIET);
      y -= 24;
      if (onNew) onNew();
    }

    function text(str, x, yy, font, sz, colour) {
      page.drawText(safe(font, str), {
        x: x, y: yy, size: sz, font: font,
        color: PDFLib.rgb.apply(null, colour || INK),
      });
    }
    function right(str, xRight, yy, font, sz, colour) {
      var s = safe(font, str);
      text(s, xRight - font.widthOfTextAtSize(s, sz), yy, font, sz, colour);
    }
    function rule(yy) {
      page.drawLine({
        start: { x: M, y: yy }, end: { x: W - M, y: yy },
        thickness: 0.75, color: PDFLib.rgb.apply(null, RULE),
      });
    }

    /* The accent band the document carries on screen — and now the same one.
       `brand.accent ? ACCENT : ACCENT` picked the default either way, so a
       brand colour never reached the PDF however it was set. */
    page.drawRectangle({ x: 0, y: H - 6, width: W, height: 6, color: PDFLib.rgb.apply(null, hexRgb(accentHex) || ACCENT) });

    /* ---- header ----
       brand.logo is a MODE ('none' | 'uploaded'); the data URL is logoFile.
       Passing the mode meant logoBytes was handed the string "uploaded" and
       every branded export came out unmarked. */
    var logo = logoBytes((brand.logo === 'uploaded' && brand.logoFile) || brand.logoFile || o.logo);
    if (logo) {
      try {
        var img = logo.png ? await doc.embedPng(logo.data) : await doc.embedJpg(logo.data);
        var h = 34, w = img.width * (h / img.height);
        page.drawImage(img, { x: M, y: y - h, width: Math.min(w, 150), height: h });
        y -= h + 12;
      } catch (e) { /* an unreadable logo is not a reason to fail */ }
    }

    text(biz.name || 'Involets', M, y - 18, serifBold, 17);
    right('Invoice', W - M, y - 20, serif, 24);
    y -= 26;

    /* Who signs for the business, under its name — the PDF has room for its
       own line, so it gets one rather than riding in on the address the way
       the on-screen sheet has to. */
    /* a company invoice names its own contact: who, then how to reach them */
    var ct = inv.contact && inv.contact.id ? inv.contact : null;
    var who = ct ? [ct.name, ct.title].filter(Boolean).join(' \u00b7 ') : [biz.contactName, biz.contactTitle].filter(Boolean).join(' \u00b7 ');
    if (who) { text(who, M, y - 11, sans, 9.5); y -= 13; }
    var reach = ct ? [ct.email, ct.phone].filter(Boolean).join(' \u00b7 ') : '';
    if (reach) { text(reach, M, y - 11, sans, 9, QUIET); y -= 12; }

    [biz.email, biz.phone].filter(Boolean).forEach(function (l) {
      text(l, M, y - 11, sans, 9, QUIET); y -= 12;
    });
    String(biz.address || '').split('\n').filter(Boolean).forEach(function (l) {
      text(l, M, y - 11, sans, 9, QUIET); y -= 12;
    });
    ((IV && IV.letterExtra) ? IV.letterExtra(biz) : []).forEach(function (l) {
      text(l, M, y - 11, sans, 9, QUIET); y -= 12;
    });
    right(String(inv.id || ''), W - M, y + 6, sansBold, 10, QUIET);

    y -= 16;
    rule(y);
    y -= 22;

    /* ---- the four facts ---- */
    /* A date the way the rest of the product writes one. The seed's invoices
       carry "12 Aug" and printed fine; every invoice actually MADE in the
       product carries an ISO date, because that is what IVINV.newMeta()
       mints -- so the document a client received said "ISSUED 2026-09-20".
       Both shapes arrive here, so both are handled, and an unrecognised one
       is printed as it came rather than mangled. */
    var day = function (v) {
      var t = String(v || '');
      if (!/^\d{4}-\d{2}-\d{2}/.test(t)) return t;
      return (IV && IV.shortDate ? IV.shortDate(t) : '') || t;
    };
    var cols = [M, M + 150, M + 280, M + 395];
    var labels = ['BILLED TO', 'ISSUED', 'DUE', 'CURRENCY'];
    var values = [
      client.name || inv.client || '',
      day(o.issued || inv.issued || ''),
      day(o.due || inv.due || ''),
      inv.currency || 'USD',
    ];
    labels.forEach(function (l, i) { text(l, cols[i], y, sans, 7.5, QUIET); });
    y -= 14;
    values.forEach(function (v, i) { text(v, cols[i], y, sansBold, 10.5); });

    /* the client's own address sits under their name */
    var addr = String(client.address || '').split('\n').filter(Boolean).slice(0, 3);
    /* then its phone and website, on one line */
    var reachClient = [client.phone, client.website].filter(Boolean).join(' \u00b7 ');
    if (reachClient) addr.push(reachClient);
    var ay = y - 13;
    addr.forEach(function (l) { text(l, M, ay, sans, 9, QUIET); ay -= 11; });
    y = Math.min(y - 26, ay - 8);

    rule(y); y -= 16;

    /* ---- lines ----
       The three figure columns are measured back from the right edge rather
       than written as offsets from the left. They used to be M+400 and M+460,
       which left 83pt for an amount — enough for Helvetica's narrow digits and
       not for anything else, so the moment the document was set in the brand's
       own face the rate and the amount printed on top of each other. Derived
       widths hold whatever is embedded, and they follow the page: Letter is
       17pt wider than A4 and every column moves with it. */
    var colAmount = W - M;
    var colRate = colAmount - 88;
    var colHours = colRate - 70;
    var descW = colHours - M - 40;

    function heads() {
      text('DESCRIPTION', M, y, sans, 7.5, QUIET);
      right('HOURS', colHours, y, sans, 7.5, QUIET);
      right('RATE', colRate, y, sans, 7.5, QUIET);
      right('AMOUNT', colAmount, y, sans, 7.5, QUIET);
      y -= 8;
      rule(y); y -= 18;
    }
    heads();

    (inv.lines || []).forEach(function (l) {
      /* measured in the bold it opens with, the wider of the two */
      var said = wrap(sansBold, 10, l.description || '', descW);
      var under = l.detail ? wrap(sans, 8.5, l.detail, descW) : [];
      room(Math.min(said.length, 20) * 12 + under.length * 11, heads);
      /* the figures sit beside the first line of the words */
      if (l.quantity != null) right(String(l.quantity), colHours, y, sans, 10, QUIET);
      if (l.rate != null) right(cash(l.rate), colRate, y, sans, 10, QUIET);
      right(cash(l.amount), colAmount, y, sans, 10);
      said.forEach(function (ln, i) {
        if (i) { y -= 12; room(0, heads); }
        text(ln, M, y, i === 0 ? sansBold : sans, 10);
      });
      y -= 13;
      under.forEach(function (ln, i) { text(ln, M, y, sans, 8.5, QUIET); y -= i < under.length - 1 ? 11 : 12; });
      if (l.note) {
        wrap(sans, 8.5, l.note, descW).forEach(function (ln) { room(0, heads); text(ln, M, y, sans, 8.5, QUIET); y -= 11; });
      }
      y -= 6;
    });

    /* the sums stay together, with the line that says it is paid or sent */
    room(96);
    y -= 4; rule(y); y -= 18;

    /* ---- totals ---- */
    function total(label, amount, strong) {
      /* 120pt for the figure, not 110: TOTAL is set 15pt in the heading face,
         and a six-figure sum in a wide grotesque runs straight through a label
         sized for Helvetica. */
      right(label, colAmount - 120, y, strong ? sansBold : sans, strong ? 10 : 9.5, strong ? INK : QUIET);
      right(cash(amount), colAmount, y, strong ? serifBold : sans, strong ? 15 : 10);
      y -= strong ? 22 : 16;
    }
    total('Subtotal', inv.subtotal);
    if (Number(inv.tax)) total((biz.taxLabel || 'Tax') + ' ' + (biz.taxRate || 0) + '%', inv.tax);
    total('TOTAL', inv.total, true);

    /* WHERE THE DOCUMENT STANDS, under the total.
     *
     * One line, whichever applies: a paid invoice says it is settled, and a
     * sent one says the day it went. Both are facts the reader can use — the
     * first because it closes the matter, the second because it is the date
     * everything else is counted from, the due date included, and a client
     * filing the PDF has nothing else to file it by.
     *
     * An overdue invoice is a sent invoice, so it carries the same line: how
     * late it is belongs in the words you send with it, not printed on the
     * document itself.
     *
     * It is a line and not the diagonal stamp the preview draws. That one is
     * a decoration on the screen and has never been exported; a rubber stamp
     * across the middle of a document somebody has to read is a thing to do
     * to a copy, not to the original. */
    if (inv.status === 'paid') {
      right('PAID' + (inv.paidOn ? ' · ' + inv.paidOn : ''), W - M, y, sansBold, 10, SETTLED);
      y -= 20;
    } else if (inv.status === 'sent' || inv.status === 'overdue') {
      right('SENT' + (inv.sentOn ? ' · ' + inv.sentOn : ''), W - M, y, sansBold, 10, GONE);
      y -= 20;
    }

    /* ---- notes ----
       Above payment, the way the sheet on screen orders it: what the invoice
       is for reads before how to settle it. Absent when empty, so an invoice
       without notes keeps the space. */
    var notes = String(inv.notes || o.notes || '').trim();
    if (notes) {
      room(48);
      y -= 10; rule(y); y -= 18;
      text('NOTES', M, y, sans, 7.5, QUIET); y -= 15;
      notes.split('\n').forEach(function (para) {
        if (!para.trim()) { y -= 6; return; }
        wrap(sans, 9, para, W - M * 2).forEach(function (ln) { room(0); text(ln, M, y, sans, 9, QUIET); y -= 11; });
      });
      y -= 4;
    }

    /* ---- payment ----
       What the sheet on screen shows (IVPAY.payOf and rowsOf): the invoice's
       own copy, every detail a client needs to pay. */
    var pay = window.IVPAY.payOf(inv, o.payMethods);
    var payText = biz.payment || '';
    if (pay.length || payText) {
      room(60);
      y -= 10; rule(y); y -= 18;
      text('PAYMENT', M, y, sans, 7.5, QUIET); y -= 15;
      if (pay.length > 1) { text('Please pay using any one of the following.', M, y, sans, 9, QUIET); y -= 15; }
      pay.forEach(function (p) {
        var said = window.IVPAY.rowsOf(p).map(function (r) { return r[0] + ': ' + r[1]; });
        /* as many details to a line as fit, never a label on one line and its
           number on the next, unless it is wider than the page by itself */
        var lines = [];
        var held = '';
        said.forEach(function (d) {
          var next = held ? held + ' \u00b7 ' + d : d;
          if (held && sans.widthOfTextAtSize(next, 9) > W - M * 2) { lines = lines.concat(wrap(sans, 9, held, W - M * 2)); held = d; }
          else held = next;
        });
        if (held) lines = lines.concat(wrap(sans, 9, held, W - M * 2));
        [p.type === 'other' ? p.note : '', p.extra].filter(Boolean).forEach(function (t) {
          String(t).split('\n').forEach(function (para) { lines = lines.concat(wrap(sans, 9, para, W - M * 2)); });
        });
        room(13 + Math.min(lines.length, 12) * 11);
        text(window.IVPAY.titleOf(p) || 'Payment', M, y, sansBold, 9.5); y -= 12;
        lines.forEach(function (ln) { room(0); text(ln, M, y, sans, 9, QUIET); y -= 11; });
        y -= 6;
      });
      if (!pay.length) payText.split('\n').filter(Boolean).forEach(function (l) { room(0); text(l, M, y, sans, 9, QUIET); y -= 11; });
    }

    /* ---- footer ---- */
    if (biz.footer) {
      wrap(serif, 10, biz.footer, W - M * 2).forEach(function (ln, i) {
        text(ln, M, M + 24 - i * 13, serif, 10, QUIET);
      });
    }

    return new Blob([await doc.save()], { type: 'application/pdf' });
  };

  /* The file is called "Project name - Date - Invoice ID.pdf", the date being
     the day it was issued, so a folder of them sorts by project and then by
     date. Characters a file system refuses are left out. */
  window.IVPDF.fileName = function (inv) {
    var issued = String(inv.issued || '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(issued)) {
      var d = issued ? new Date(issued) : null;
      issued = d && !isNaN(d.getTime()) ? d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') : '';
    }
    var name = [inv.project, issued, inv.id || 'invoice']
      .map(function (part) { return String(part || '').replace(/[\/\\:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim(); })
      .filter(Boolean)
      .join(' - ');
    return (name || 'invoice') + '.pdf';
  };

  window.IVPDF.download = async function (inv, opts) {
    var blob = await window.IVPDF.build(inv, opts);
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = window.IVPDF.fileName(inv);
    document.body.appendChild(a);
    a.click();
    a.remove();
    /* Revoked late: Safari has not finished with the URL when click returns. */
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
    return blob.size;
  };
})();
