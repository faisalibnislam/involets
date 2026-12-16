package com.airlystudio.involets.screens

import android.content.Intent
import android.provider.Settings
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import com.airlystudio.involets.shell.rememberWorkScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import com.airlystudio.involets.R
import com.airlystudio.involets.data.Money
import com.airlystudio.involets.data.obj
import com.airlystudio.involets.data.str
import com.airlystudio.involets.live.Live
import com.airlystudio.involets.shell.LocalApp
import com.airlystudio.involets.shell.Page
import com.airlystudio.involets.shell.Screen
import com.airlystudio.involets.ui.Banner
import com.airlystudio.involets.ui.Saved
import com.airlystudio.involets.ui.SaveShortcut
import com.airlystudio.involets.ui.CardBox
import com.airlystudio.involets.ui.Glyph
import com.airlystudio.involets.ui.ListRow
import com.airlystudio.involets.ui.Note
import com.airlystudio.involets.ui.PaperField
import com.airlystudio.involets.ui.PillButton
import com.airlystudio.involets.ui.PillStyle
import com.airlystudio.involets.ui.SwitchRow
import com.airlystudio.involets.ui.Type
import com.airlystudio.involets.ui.paper
import kotlinx.coroutines.launch

/* Settings, as on the desk, following the space: in a company's space its
 * company, invoicing and payment are the company's, edited by its owner and
 * admins and read-only for members; in your own space they are yours. Brand,
 * people and the rest stay on the desk, a tap away. */
private data class Section(val id: String, val title: String, val sub: String, val icon: Int)

@Composable
fun SettingsScreen() {
  val app = LocalApp.current
  val desk = app.desk
  val p = paper
  val open = (app.nav.page as? Screen.SettingsPage)?.page
  val sections = listOf(
    Section("company", if (desk.inCompany) "Company" else "Your business", "Name, address and details on every invoice", R.drawable.ic_building_2),
    Section("invoicing", "Invoicing", "Numbers, terms, tax and currency", R.drawable.ic_receipt_text),
    Section("payment", "Payment", "How clients are told to pay", R.drawable.ic_wallet),
    Section("notifications", "Notifications", "Recurring invoices, the running timer", R.drawable.ic_bell),
    Section("wallpaper", "Wallpaper", "Behind Overview, shared with your desk", R.drawable.ic_image),
  )
  Page("Settings", subtitle = desk.team?.name ?: "Personal") {
    item {
      CardBox(padding = PaddingValues(6.dp)) {
        sections.forEachIndexed { i, s ->
          if (i > 0) HorizontalDivider(color = p.line)
          ListRow(s.title, sub = s.sub, selected = s.id == open, leading = { Glyph(s.icon, tint = p.muted) },
            trailing = { Glyph(R.drawable.ic_chevron_right, size = 16.dp, tint = p.faint) },
            onClick = { app.nav.push(Screen.SettingsPage(s.id)) })
        }
      }
    }
    item {
      CardBox(padding = PaddingValues(6.dp)) {
        Text("On the desk", style = Type.section, color = p.ink, modifier = Modifier.padding(10.dp))
        for ((label, path) in listOf("Brand and invoice design" to "/app?app=brand", "Companies and people" to "/app?app=settings&tab=companies",
          "Time tracking and devices" to "/app?app=settings&tab=time", "Plan" to "/app?app=settings&tab=plan")) {
          ListRow(label, leading = { Glyph(R.drawable.ic_external_link, tint = p.muted) }, onClick = { app.openDesk(path) })
        }
      }
    }
  }
}

@Composable
fun SettingsPageScreen(page: String) {
  val app = LocalApp.current
  val desk = app.desk
  val p = paper
  val context = LocalContext.current
  val scope = rememberWorkScope()
  val canEdit = desk.canEditBusiness && !desk.readOnly
  var b by rememberSaveable(desk.business, page, stateSaver = Saved.business(desk)) { mutableStateOf(desk.business) }
  val changed = b != desk.business
  val title = when (page) { "company" -> if (desk.inCompany) "Company" else "Your business"; "invoicing" -> "Invoicing"; "payment" -> "Payment"
    "notifications" -> "Notifications"; else -> "Wallpaper" }
  fun save() { desk.saveBusiness(b); app.say("Saved") }

  /* Ctrl+S from anywhere on the page, the Save in its head scrolled away or not */
  SaveShortcut(if (changed && canEdit) ({ save() }) else null)
  Page(title, back = true, actions = { if (changed && canEdit) PillButton("Save", { save() }, style = PillStyle.Primary) }) {
    if (!canEdit && page in setOf("company", "invoicing", "payment")) item {
      Banner(if (desk.readOnly) com.airlystudio.involets.data.DeskStore.READ_ONLY else "Only the company's owner and admins can change these settings. You can still read them here.", icon = R.drawable.ic_lock, tone = p.sunk)
    }
    when (page) {
      "company" -> item {
        CardBox {
          Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
            PaperField(b.name, { b = b.copy(name = it) }, if (desk.inCompany) "Company name" else "Business name", enabled = canEdit)
            if (!desk.inCompany) {
              PaperField(b.contactName, { b = b.copy(contactName = it) }, "Contact person", enabled = canEdit)
              PaperField(b.contactTitle, { b = b.copy(contactTitle = it) }, "Designation", enabled = canEdit)
            }
            PaperField(b.address, { b = b.copy(address = it) }, "Address", singleLine = false, minLines = 3, enabled = canEdit)
            PaperField(b.email, { b = b.copy(email = it) }, "Email", keyboard = KeyboardType.Email, enabled = canEdit)
            PaperField(b.phone, { b = b.copy(phone = it) }, "Phone", keyboard = KeyboardType.Phone, enabled = canEdit)
            PaperField(b.website ?: "", { b = b.copy(website = it.ifBlank { null }) }, "Website", keyboard = KeyboardType.Uri, enabled = canEdit)
            PaperField(b.taxId ?: "", { b = b.copy(taxId = it.ifBlank { null }) }, "Tax ID", enabled = canEdit)
            PaperField(b.regNumber ?: "", { b = b.copy(regNumber = it.ifBlank { null }) }, "Registration number", enabled = canEdit)
          }
        }
      }
      "invoicing" -> item {
        CardBox {
          Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
              PaperField(b.invoicePrefix, { b = b.copy(invoicePrefix = it) }, "Number prefix", Modifier.weight(1f), enabled = canEdit)
              PaperField(b.invoiceNext.toInt().toString(), { b = b.copy(invoiceNext = (it.filter(Char::isDigit).toIntOrNull() ?: 1).toDouble()) },
                "Next number", Modifier.weight(1f), keyboard = KeyboardType.Number, enabled = canEdit)
            }
            Text("The next invoice is ${desk.nextNumber()}. That's this number or one past the highest used, whichever is higher.", style = Type.support, color = p.muted)
            PaperField(b.paymentTerms, { b = b.copy(paymentTerms = it) }, "Payment terms", placeholder = "14 days", enabled = canEdit)
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
              PaperField(b.taxLabel, { b = b.copy(taxLabel = it) }, "Tax name", Modifier.weight(1f), placeholder = "VAT", enabled = canEdit)
              PaperField(if (b.taxRate == 0.0) "" else Money.plain(b.taxRate), { b = b.copy(taxRate = Money.parse(it)) }, "Rate %", Modifier.weight(1f),
                keyboard = KeyboardType.Decimal, enabled = canEdit)
            }
            if (canEdit) CurrencyField(b.code) { code -> b = b.copy(currencyCode = code, currency = Money.symbol(code)) }
            else Text("Currency: ${b.code}", style = Type.body, color = p.ink)
            PaperField(b.footer, { b = b.copy(footer = it) }, "Footer on every invoice", singleLine = false, minLines = 2, enabled = canEdit)
          }
        }
      }
      "payment" -> {
        item {
          CardBox {
            PaperField(b.payment, { b = b.copy(payment = it) }, "Payment instructions", singleLine = false, minLines = 3,
              placeholder = "Bank transfer within 14 days to…", enabled = canEdit)
            Text("Printed on every invoice under How to pay.", style = Type.support, color = p.muted, modifier = Modifier.padding(top = 6.dp))
          }
        }
        item {
          CardBox(padding = PaddingValues(6.dp)) {
            Text("Saved payment methods", style = Type.section, color = p.ink, modifier = Modifier.padding(10.dp))
            val methods = desk.payMethods
            if (methods.isEmpty()) Text("None yet. Add bank details, PayPal or a payment link on the desk, and new invoices include them.",
              style = Type.body, color = p.muted, modifier = Modifier.padding(10.dp))
            methods.forEachIndexed { i, m ->
              val o = m.obj
              if (i > 0) HorizontalDivider(color = p.line)
              ListRow(o?.str("label")?.ifEmpty { null } ?: o?.str("kind")?.ifEmpty { null } ?: "Payment method",
                sub = listOf(o?.str("details") ?: "", o?.str("account") ?: "", o?.str("email") ?: "").firstOrNull { it.isNotEmpty() },
                leading = { Glyph(R.drawable.ic_wallet, tint = p.muted) },
                trailing = { if (canEdit) PillButton("Remove", { desk.savePayMethods(methods.filterIndexed { k, _ -> k != i }); app.say("Removed") }, style = PillStyle.Quiet) })
            }
            PillButton("Add on the desk", { app.openDesk("/app?app=settings&tab=payment") }, style = PillStyle.Quiet, icon = R.drawable.ic_external_link,
              modifier = Modifier.padding(6.dp))
          }
        }
      }
      "notifications" -> item {
        var error by rememberSaveable { mutableStateOf<String?>(null) }
        CardBox {
          SwitchRow("Email me when a recurring invoice is drafted", desk.mailRecurring, { on -> scope.launch { error = desk.setMailRecurring(on) } },
            sub = "We send it to your account's address. The desk and this device show a notice too.")
          Note(error)
          HorizontalDivider(color = p.line, modifier = Modifier.padding(vertical = 8.dp))
          Text("On this device", style = Type.item, color = p.ink)
          Text(if (Live.canNotify(context)) "The running timer shows in your notifications with Stop. We tell you once about each new recurring draft."
            else "Notifications are off for Involets, so the running timer and recurring drafts only show inside the app.",
            style = Type.support, color = p.muted, modifier = Modifier.padding(vertical = 6.dp))
          PillButton("Notification settings", {
            context.startActivity(Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, context.packageName)
              .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
          }, icon = R.drawable.ic_bell_ring)
        }
      }
      else -> item { WallpaperCard() }
    }
    if (changed && canEdit) item {
      Row(verticalAlignment = Alignment.CenterVertically) {
        PillButton("Save", { save() }, style = PillStyle.Primary)
        Spacer(Modifier.padding(6.dp))
        PillButton("Discard", { b = desk.business }, style = PillStyle.Quiet)
      }
    }
  }
}

