package com.airlystudio.involets.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.airlystudio.involets.R
import com.airlystudio.involets.data.DeskStore
import com.airlystudio.involets.data.ProjectRow
import com.airlystudio.involets.data.Tint
import com.airlystudio.involets.shell.LocalApp
import com.airlystudio.involets.ui.CardBox
import com.airlystudio.involets.ui.Corner
import com.airlystudio.involets.ui.Glyph
import com.airlystudio.involets.ui.MenuItem
import com.airlystudio.involets.ui.MenuLine
import com.airlystudio.involets.ui.PaperMenu
import com.airlystudio.involets.ui.PillButton
import com.airlystudio.involets.ui.Tag
import com.airlystudio.involets.ui.Type
import com.airlystudio.involets.ui.paper

/* Whose work, in a company's space: one choice for Projects, Clients,
   Invoices and Reports (IVTEAM.MemberPicker), kept per company on this
   device. Outside a company, or alone in one, nothing. */
@Composable
fun MemberPicker() {
  val desk = LocalApp.current.desk
  if (!desk.inCompany || desk.people.size < 2) return
  val p = paper
  var open by remember { mutableStateOf(false) }
  Box {
    Row(
      Modifier.clip(Corner.pill).background(p.card).border(1.dp, p.line, Corner.pill).clickable { open = true }
        .heightIn(min = 40.dp).padding(horizontal = 14.dp).semantics { contentDescription = "Whose work: " + desk.memberName },
      verticalAlignment = Alignment.CenterVertically,
    ) {
      Glyph(R.drawable.ic_users, size = 16.dp)
      Spacer(Modifier.width(6.dp))
      Text(desk.memberName, style = Type.body, color = p.ink, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.widthIn(max = 160.dp))
      Spacer(Modifier.width(4.dp))
      Glyph(R.drawable.ic_chevron_down, size = 14.dp, tint = p.muted)
    }
    PaperMenu(open, { open = false }, listOf(MenuItem("All members", R.drawable.ic_users, checked = desk.member == "*") { desk.setMember("*") }, MenuLine) +
      desk.people.map { person ->
        MenuItem(if (person.id == desk.me?.id) person.name + " (you)" else person.name, checked = desk.member == person.id) { desk.setMember(person.id) }
      })
  }
}

/* Nothing for the member picked: say so, and offer everybody's. */
@Composable
fun MemberEmpty(what: String) {
  val desk = LocalApp.current.desk
  val p = paper
  val you = desk.member == desk.me?.id
  CardBox {
    Column(Modifier.fillMaxWidth().padding(vertical = 12.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(8.dp)) {
      Text("Nothing here for " + (if (you) "you" else desk.person(desk.member)?.name ?: "this member"), style = Type.item, color = p.ink)
      Text("These are the $what " + (if (you) "you own" else "they own") + " or have tracked time on.", style = Type.body, color = p.muted)
      PillButton("Show all members", { desk.setMember("*") })
    }
  }
}

/* A project's folder colour: its paper as the card's fill, its edge as the line. */
fun tintPaper(id: String?): Color = Color(Tint.of(id).paper)
fun tintEdge(id: String?): Color = Color(Tint.of(id).edge)

@Composable
fun BillingTag(desk: DeskStore, pr: ProjectRow) {
  val p = paper
  when (val b = desk.billing(pr)) {
    DeskStore.Billing.Billed -> Tag(b.label, p.greenSoft)
    DeskStore.Billing.Partial, DeskStore.Billing.Unbilled -> Tag(b.label, p.yellowSoft)
    DeskStore.Billing.Recurring -> Tag(b.label, p.blueSoft)
  }
}

fun modelLabel(model: String) = when (model) { "fixed" -> "Fixed price"; "recurring" -> "Recurring"; else -> "Hourly" }

/* Two or four across, as the pane they are in allows (a list beside a page
   is narrower than the window). `wide` is kept for the callers' sake. */
@Composable
@Suppress("UNUSED_PARAMETER")
fun FigureGrid(wide: Boolean, cells: List<@Composable (Modifier) -> Unit>) {
  androidx.compose.foundation.layout.BoxWithConstraints {
  val per = if (maxWidth >= 620.dp) minOf(4, cells.size) else 2
  Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
    for (row in cells.chunked(per)) {
      Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        for (c in row) c(Modifier.weight(1f))
        repeat(per - row.size) { Spacer(Modifier.weight(1f)) }
      }
    }
  }
  }
}
