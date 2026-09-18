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

  var CDN = 'https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.min.js';
  var FONTKIT = 'https://cdn.jsdelivr.net/npm/@pdf-lib/fontkit@1.1.1/dist/fontkit.umd.min.js';
  var DS = '/_ds/involet-design-system-8d248931-c2e9-49d0-b437-b8acca6e310d/assets/fonts/';

  /* Points. A4 is the default because the desk's own Page size control is. */
  var SIZES = { A4: [595.28, 841.89], Letter: [612, 792] };
  var M = 52;                       /* the margin the sheet is drawn inside */

  var INK = [0.07, 0.06, 0.05];     /* --warm-950 */
  var QUIET = [0.46, 0.43, 0.39];   /* --warm-600 */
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
   * and the exported PDF ignored them: Recoleta and Helvetica, whatever the
   * desk was showing. A client receiving the document saw a different company
   * from the one on screen.
   *
   * Google serves each family as woff2, which @pdf-lib/fontkit reads and
   * embeds like any other face — so the files the browser already renders with
   * are the files that go in. No new dependency, and the subset pdf-lib writes
   * keeps a branded invoice within a few tens of kilobytes.
   *
   * One catch worth naming: css2 returns a separate @font-face per unicode
   * subset, and pdf-lib embeds ONE file — so picking the wrong block silently
   * costs the glyphs it does not carry. The block to take is `latin`, whose
   * range is U+0000-00FF plus the punctuation and currency an invoice actually
   * uses; every accent in a European address lives inside it.
   */
  var GOOGLE = 'https://fonts.googleapis.com/css2?family=';
  var faces = {};

  function googleFont(family, weight) {
    var key = family + ':' + weight;
    if (faces[key]) return faces[key];
    faces[key] = (async function () {
      var css = await (await fetch(GOOGLE + encodeURIComponent(family).replace(/%20/g, '+') + ':wght@' + weight + '&display=swap')).text();
      var blocks = css.split('@font-face').slice(1);
      var latin = blocks.filter(function (b) { return /U\+0000-00FF/.test(b); })[0] || blocks[blocks.length - 1];
      var url = latin && (latin.match(/url\((https:[^)\s]+)\)/) || [])[1];
      if (!url) throw new Error('no face for ' + key);
      return await bytes(url);
    })().catch(function (e) {
      /* A face that will not arrive is not a reason to fail an export, and
         retrying it on the next one is not worth the wait either — but it is
         a reason to SAY so. Falling back silently is how a branded invoice
         goes out in the wrong face with nothing anywhere to explain it. */
      if (window.console) console.warn('Involets: could not embed ' + key + ', falling back —', (e && e.message) || e);
      return null;
    });
    return faces[key];
  }

  /* Weights are asked for in order and the first that arrives wins: not every
     family on the list has a 600. */
  async function embedGoogle(doc, family, weights) {
    if (!family) return null;
    for (var i = 0; i < weights.length; i += 1) {
      var data = await googleFont(family, weights[i]);
      if (!data) continue;
      /* NOT subset. pdf-lib's subsetter hangs — not throws, hangs — inside
         doc.save() on some variable fonts, and several families on the brand
         list are variable; Bricolage Grotesque wedged the export solid.
         Nothing is lost by skipping it: what Google served is already cut down
         to the latin range, so these faces arrive at about 20 KB and go in
         whole. The document is a few tens of kilobytes either way. */
      try { return await doc.embedFont(data); } catch (e) { /* try the next weight */ }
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
      serif = await embedGoogle(doc, headFamily, [400]);
      serifBold = await embedGoogle(doc, headFamily, [600, 700, 500, 400]);
    }
    /* An export that works in a plainer face beats one that fails. */
    if (!serif) serif = await doc.embedFont(PDFLib.StandardFonts.TimesRoman);
    if (!serifBold) serifBold = await doc.embedFont(PDFLib.StandardFonts.TimesRomanBold);

    /* Public Sans is the product's own sans and is on Google Fonts, so the
       body text is finally set in it too — it used to be Helvetica only
       because nothing here could fetch a webfont. */
    var sans = await embedGoogle(doc, bodyFamily, [400]);
    var sansBold = await embedGoogle(doc, bodyFamily, [600, 700, 500, 400]);
    if (!sans) sans = await doc.embedFont(PDFLib.StandardFonts.Helvetica);
    if (!sansBold) sansBold = await doc.embedFont(PDFLib.StandardFonts.HelveticaBold);

    var size = SIZES[o.pageSize] || SIZES.A4;
    var page = doc.addPage(size);
    var W = size[0], H = size[1];
    var y = H - M;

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
    var who = [biz.contactName, biz.contactTitle].filter(Boolean).join(' \u00b7 ');
    if (who) { text(who, M, y - 11, sans, 9.5); y -= 13; }

    [biz.email, biz.phone].filter(Boolean).forEach(function (l) {
      text(l, M, y - 11, sans, 9, QUIET); y -= 12;
    });
    String(biz.address || '').split('\n').filter(Boolean).forEach(function (l) {
      text(l, M, y - 11, sans, 9, QUIET); y -= 12;
    });
    right(String(inv.id || ''), W - M, y + 6, sansBold, 10, QUIET);

    y -= 16;
    rule(y);
    y -= 22;

    /* ---- the four facts ---- */
    var cols = [M, M + 150, M + 280, M + 395];
    var labels = ['BILLED TO', 'ISSUED', 'DUE', 'CURRENCY'];
    var values = [
      client.name || inv.client || '',
      o.issued || inv.issued || '',
      o.due || inv.due || '',
      inv.currency || 'USD',
    ];
    labels.forEach(function (l, i) { text(l, cols[i], y, sans, 7.5, QUIET); });
    y -= 14;
    values.forEach(function (v, i) { text(v, cols[i], y, sansBold, 10.5); });

    /* the client's own address sits under their name */
    var addr = String(client.address || '').split('\n').filter(Boolean);
    var ay = y - 13;
    addr.slice(0, 3).forEach(function (l) { text(l, M, ay, sans, 9, QUIET); ay -= 11; });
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
    var descW = colHours - M - 24;

    text('DESCRIPTION', M, y, sans, 7.5, QUIET);
    right('HOURS', colHours, y, sans, 7.5, QUIET);
    right('RATE', colRate, y, sans, 7.5, QUIET);
    right('AMOUNT', colAmount, y, sans, 7.5, QUIET);
    y -= 8;
    rule(y); y -= 18;

    (inv.lines || []).forEach(function (l) {
      wrap(sans, 10, l.description || '', descW).forEach(function (ln, i) {
        text(ln, M, y, i === 0 ? sansBold : sans, 10);
        if (i > 0) y -= 12;
      });
      if (l.quantity != null) right(String(l.quantity), colHours, y, sans, 10, QUIET);
      if (l.rate != null) right(money(l.rate, symbol), colRate, y, sans, 10, QUIET);
      right(money(l.amount, symbol), colAmount, y, sans, 10);
      y -= 13;
      if (l.detail) { text(l.detail, M, y, sans, 8.5, QUIET); y -= 12; }
      if (l.note) {
        wrap(sans, 8.5, l.note, descW).forEach(function (ln) { text(ln, M, y, sans, 8.5, QUIET); y -= 11; });
      }
      y -= 6;
    });

    y -= 4; rule(y); y -= 18;

    /* ---- totals ---- */
    function total(label, amount, strong) {
      /* 120pt for the figure, not 110: TOTAL is set 15pt in the heading face,
         and a six-figure sum in a wide grotesque runs straight through a label
         sized for Helvetica. */
      right(label, colAmount - 120, y, strong ? sansBold : sans, strong ? 10 : 9.5, strong ? INK : QUIET);
      right(money(amount, symbol), colAmount, y, strong ? serifBold : sans, strong ? 15 : 10);
      y -= strong ? 22 : 16;
    }
    total('Subtotal', inv.subtotal);
    if (Number(inv.tax)) total((biz.taxLabel || 'Tax') + ' ' + (biz.taxRate || 0) + '%', inv.tax);
    total('TOTAL', inv.total, true);

    if (inv.status === 'paid') {
      right('PAID' + (inv.paidOn ? ' · ' + inv.paidOn : ''), W - M, y, sansBold, 10, [0.29, 0.45, 0.31]);
      y -= 20;
    }

    /* ---- notes ----
       Above payment, the way the sheet on screen orders it: what the invoice
       is for reads before how to settle it. Absent when empty, so an invoice
       without notes keeps the space. */
    var notes = String(inv.notes || o.notes || '').trim();
    if (notes) {
      y -= 10; rule(y); y -= 18;
      text('NOTES', M, y, sans, 7.5, QUIET); y -= 15;
      notes.split('\n').forEach(function (para) {
        if (!para.trim()) { y -= 6; return; }
        wrap(sans, 9, para, W - M * 2).forEach(function (ln) { text(ln, M, y, sans, 9, QUIET); y -= 11; });
      });
      y -= 4;
    }

    /* ---- payment ---- */
    var pay = (o.payMethods && o.payMethods.length) ? o.payMethods : null;
    var payText = biz.payment || '';
    if (pay || payText) {
      y -= 10; rule(y); y -= 18;
      text('PAYMENT', M, y, sans, 7.5, QUIET); y -= 15;
      if (pay) {
        pay.forEach(function (p) {
          var line = p.type === 'bank'
            ? ['Bank transfer', p.bank, p.holder, p.iban, p.swift].filter(Boolean).join(' · ')
            : [p.type, p.link].filter(Boolean).join(' · ');
          wrap(sans, 9, line, W - M * 2).forEach(function (ln) { text(ln, M, y, sans, 9, QUIET); y -= 11; });
          if (p.extra) { wrap(sans, 9, p.extra, W - M * 2).forEach(function (ln) { text(ln, M, y, sans, 9, QUIET); y -= 11; }); }
          y -= 4;
        });
      } else {
        payText.split('\n').filter(Boolean).forEach(function (l) { text(l, M, y, sans, 9, QUIET); y -= 11; });
      }
    }

    /* ---- footer ---- */
    if (biz.footer) {
      wrap(serif, 10, biz.footer, W - M * 2).forEach(function (ln, i) {
        text(ln, M, M + 24 - i * 13, serif, 10, QUIET);
      });
    }

    return new Blob([await doc.save()], { type: 'application/pdf' });
  };

  window.IVPDF.download = async function (inv, opts) {
    var blob = await window.IVPDF.build(inv, opts);
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = (inv.id || 'invoice') + '.pdf';
    document.body.appendChild(a);
    a.click();
    a.remove();
    /* Revoked late: Safari has not finished with the URL when click returns. */
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
    return blob.size;
  };
})();
