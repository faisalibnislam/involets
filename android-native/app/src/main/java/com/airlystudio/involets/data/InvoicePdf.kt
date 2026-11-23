package com.airlystudio.involets.data

import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Typeface
import android.graphics.pdf.PdfDocument
import android.text.Layout
import android.text.StaticLayout
import android.text.TextPaint
import androidx.core.content.res.ResourcesCompat
import com.airlystudio.involets.R
import java.io.File

/* An invoice as a PDF, drawn on the phone (android.graphics.pdf), after the
 * desk's sheet: the business at the head, the invoice's number and dates,
 * who it bills, the lines, the sums, how to pay, and the footer. Set in Inter
 * Tight and Inter; the brand's primary colour marks the title and the rule.
 * A4, in points. Shared from the invoice's page through the system's sheet.
 *
 * Not yet the brand's own faces (Recoleta and the rest, which the desk and
 * the iPhone fetch): README, "Not done yet". */
object InvoicePdf {
  private const val W = 595
  private const val H = 842
  private const val M = 48f

  fun write(context: Context, desk: DeskStore, inv: InvoiceRow): File {
    val doc = PdfDocument()
    val tight = ResourcesCompat.getFont(context, R.font.inter_tight_medium) ?: Typeface.DEFAULT_BOLD
    val sans = ResourcesCompat.getFont(context, R.font.inter_regular) ?: Typeface.DEFAULT
    val medium = ResourcesCompat.getFont(context, R.font.inter_medium) ?: Typeface.DEFAULT_BOLD
    val brand = desk.brand
    val accent = runCatching { Color.parseColor(brand.str("primary", "#4F5CB2")) }.getOrDefault(Color.parseColor("#4F5CB2"))
    val ink = Color.BLACK
    val muted = Color.parseColor("#55606A")
    fun paint(face: Typeface, size: Float, color: Int = ink) = TextPaint(Paint.ANTI_ALIAS_FLAG).apply { typeface = face; textSize = size; this.color = color }

    var page = doc.startPage(PdfDocument.PageInfo.Builder(W, H, 1).create())
    var c: Canvas = page.canvas
    var y = M
    var pageNo = 1

    fun text(s: String, x: Float, top: Float, p: TextPaint, width: Float = W - M - x, align: Layout.Alignment = Layout.Alignment.ALIGN_NORMAL): Float {
      if (s.isEmpty()) return 0f
      val l = StaticLayout.Builder.obtain(s, 0, s.length, p, width.toInt().coerceAtLeast(10)).setAlignment(align).build()
      c.save(); c.translate(x, top); l.draw(c); c.restore()
      return l.height.toFloat()
    }
    fun newPageIfNeeded(need: Float) {
      if (y + need < H - M - 30) return
      doc.finishPage(page)
      pageNo++
      page = doc.startPage(PdfDocument.PageInfo.Builder(W, H, pageNo).create())
      c = page.canvas
      y = M
    }

    val b = desk.business
    /* the head: who is billing, and the invoice */
    val left = listOf(b.name, b.address, b.email, b.phone, b.website ?: "", b.taxId?.let { "Tax ID $it" } ?: "", b.regNumber?.let { "Registration $it" } ?: "")
      .filter { it.isNotBlank() }
    var ly = y
    ly += text(left.firstOrNull() ?: "", M, ly, paint(tight, 15f))
    ly += 4
    ly += text(left.drop(1).joinToString("\n"), M, ly, paint(sans, 9.5f, muted), 250f)
    var ry = y
    ry += text("Invoice", W / 2f, ry, paint(tight, 26f, accent), W / 2f - M, Layout.Alignment.ALIGN_OPPOSITE)
    ry += 6
    val status = desk.status(inv)
    val facts = buildList {
      add(inv.id)
      inv.issued?.let { add("Issued " + Clock.long(it)) }
      inv.due?.let { add("Due " + Clock.long(it)) }
      if (status == "paid") add("Paid")
    }
    ry += text(facts.joinToString("\n"), W / 2f, ry, paint(sans, 10f, ink), W / 2f - M, Layout.Alignment.ALIGN_OPPOSITE)
    y = maxOf(ly, ry) + 20
    c.drawRect(M, y, W - M, y + 1.5f, Paint().apply { color = accent })
    y += 18

    /* who it bills, and (in a company) who to ask */
    val cl = desk.client(inv.clientId)
    text("BILL TO", M, y, paint(medium, 8f, muted))
    inv.contact?.let { text("CONTACT", W / 2f, y, paint(medium, 8f, muted)) }
    y += 13
    val to = listOfNotNull(cl?.name, cl?.contact, cl?.address, cl?.email, cl?.phone, cl?.website).filter { it.isNotBlank() }.joinToString("\n")
    val h1 = text(to.ifEmpty { "No client" }, M, y, paint(sans, 10f), W / 2f - M - 12)
    val h2 = inv.contact?.let { k -> text(listOf(k.name, k.title, k.email, k.phone).filter { it.isNotBlank() }.joinToString("\n"), W / 2f, y, paint(sans, 10f), W / 2f - M) } ?: 0f
    y += maxOf(h1, h2) + 10
    text("Project: " + inv.project, M, y, paint(sans, 10f, muted))
    y += 26

    /* the lines */
    val colQty = W - M - 200f
    val colRate = W - M - 130f
    fun head() {
      c.drawRect(M, y, W - M, y + 22, Paint().apply { color = Color.parseColor("#F2F4F5") })
      text("Description", M + 8, y + 6, paint(medium, 9f))
      text("Hours", colQty, y + 6, paint(medium, 9f), 60f, Layout.Alignment.ALIGN_OPPOSITE)
      text("Rate", colRate, y + 6, paint(medium, 9f), 60f, Layout.Alignment.ALIGN_OPPOSITE)
      text("Amount", W - M - 70, y + 6, paint(medium, 9f), 62f, Layout.Alignment.ALIGN_OPPOSITE)
      y += 28
    }
    head()
    val code = inv.currency
    for (l in inv.lineItems) {
      val descP = paint(sans, 10f)
      val d = StaticLayout.Builder.obtain(l.description, 0, l.description.length, descP, (colQty - M - 20).toInt()).build()
      val need = d.height + (if (l.detail.isNotEmpty()) 14f else 0f) + 12
      if (y + need > H - M - 30) { newPageIfNeeded(H.toFloat()); head() }
      var hy = text(l.description, M + 8, y, descP, colQty - M - 20)
      if (l.detail.isNotEmpty()) hy += text(l.detail, M + 8, y + hy, paint(sans, 8.5f, muted), colQty - M - 20)
      l.quantity?.let { text(it, colQty, y, paint(sans, 10f), 60f, Layout.Alignment.ALIGN_OPPOSITE) }
      l.rate?.let { text(Money.text(it, code), colRate, y, paint(sans, 10f), 60f, Layout.Alignment.ALIGN_OPPOSITE) }
      text(Money.text(l.amount, code), W - M - 90, y, paint(sans, 10f), 82f, Layout.Alignment.ALIGN_OPPOSITE)
      y += hy + 10
      c.drawRect(M, y - 4, W - M, y - 3.5f, Paint().apply { color = Color.parseColor("#DDE1E3") })
    }

    /* the sums */
    newPageIfNeeded(90f)
    y += 8
    fun sum(label: String, value: String, strong: Boolean = false) {
      val p = if (strong) paint(tight, 13f) else paint(sans, 10f)
      text(label, W - M - 220, y, p, 120f)
      text(value, W - M - 100, y, p, 100f, Layout.Alignment.ALIGN_OPPOSITE)
      y += if (strong) 22 else 16
    }
    sum("Subtotal", Money.text(inv.subtotal, code))
    if (inv.tax > 0) sum(b.taxLabel + " " + Money.plain(b.taxRate) + "%", Money.text(inv.tax, code))
    sum("Total", Money.text(inv.total, code), strong = true)
    y += 16

    /* notes and how to pay */
    inv.notes?.let { n ->
      newPageIfNeeded(60f)
      text("NOTES", M, y, paint(medium, 8f, muted)); y += 13
      y += text(n, M, y, paint(sans, 10f)) + 14
    }
    val pay = buildList {
      if (b.payment.isNotBlank()) add(b.payment)
      for (m in inv.pay.arr ?: emptyList()) {
        val o = m.obj ?: continue
        val label = o.strOrNull("label") ?: o.strOrNull("name") ?: o.strOrNull("kind") ?: continue
        val detail = listOfNotNull(o.strOrNull("details"), o.strOrNull("detail"), o.strOrNull("account"), o.strOrNull("iban"), o.strOrNull("email"), o.strOrNull("url"))
          .filter { it.isNotBlank() }.joinToString(" · ")
        add(if (detail.isEmpty()) label else "$label: $detail")
      }
    }
    if (pay.isNotEmpty()) {
      newPageIfNeeded(60f)
      text("HOW TO PAY", M, y, paint(medium, 8f, muted)); y += 13
      y += text(pay.joinToString("\n"), M, y, paint(sans, 10f)) + 14
    }
    if (b.footer.isNotBlank()) text(b.footer, M, H - M - 10, paint(sans, 8.5f, muted), W - 2 * M, Layout.Alignment.ALIGN_CENTER)

    doc.finishPage(page)
    val dir = File(context.cacheDir, "invoices").apply { mkdirs() }
    val file = File(dir, inv.id.replace(Regex("[^A-Za-z0-9._-]"), "_") + ".pdf")
    file.outputStream().use { doc.writeTo(it) }
    doc.close()
    return file
  }
}
