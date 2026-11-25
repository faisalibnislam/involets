package com.airlystudio.involets.ui

import androidx.annotation.DrawableRes
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.input.pointer.PointerEventType
import androidx.compose.ui.input.pointer.isSecondaryPressed
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.material3.PlainTooltip
import androidx.compose.ui.input.key.type
import androidx.compose.ui.input.key.isMetaPressed
import androidx.compose.ui.input.key.isCtrlPressed
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onPreviewKeyEvent
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.DpOffset
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.airlystudio.involets.R

/* The paper controls: what every screen is built from, so the whole app keeps
 * one hand. Material 3 underneath (ripples, hover and focus states, the
 * accessibility it brings), dressed in the product's own fills, pills and
 * faces. */

@Composable
fun Glyph(@DrawableRes id: Int, modifier: Modifier = Modifier, size: Dp = 18.dp, tint: Color = paper.ink, description: String? = null) {
  Icon(painterResource(id), contentDescription = description, modifier = modifier.size(size), tint = tint)
}

/* The desk's drawn app icons: a round tile in the app's own colour with its
   Phosphor duotone glyph, white, or black on the light tiles. */
enum class AppIcon(@DrawableRes val glyph: Int, val tint: AppTint) {
  Overview(R.drawable.app_dashboard, AppTint.Blue),
  Timesheet(R.drawable.app_time, AppTint.Green),
  Projects(R.drawable.app_projects, AppTint.Yellow),
  Clients(R.drawable.app_clients, AppTint.Violet),
  Invoices(R.drawable.app_invoices, AppTint.Teal),
  Reports(R.drawable.app_reports, AppTint.Orange),
  Trash(R.drawable.app_trash, AppTint.Slate),
  Settings(R.drawable.app_settings, AppTint.Slate),
  Account(R.drawable.app_settings, AppTint.Graphite),
  Brand(R.drawable.app_brand, AppTint.Pink),
  Support(R.drawable.app_support, AppTint.Red),
  Store(R.drawable.app_appstore, AppTint.Royal),
  Search(R.drawable.app_search, AppTint.Navy),
  Wallpaper(R.drawable.app_wallpaper, AppTint.Sky),
}

@Composable
fun AppTile(icon: AppIcon, size: Dp = 40.dp, modifier: Modifier = Modifier) {
  Box(modifier.size(size).clip(CircleShape).background(Color(icon.tint.hex)), contentAlignment = Alignment.Center) {
    Icon(painterResource(icon.glyph), null, Modifier.size(size * 0.53f), tint = if (icon.tint.light) Color(0xFF111216) else Color.White)
  }
}

/* A card: white paper, a hairline, 14 round. Clickable when asked, with a
   menu on a long press or a right click. */
@OptIn(ExperimentalFoundationApi::class)
@Composable
fun CardBox(
  modifier: Modifier = Modifier,
  onClick: (() -> Unit)? = null,
  menu: List<MenuItem> = emptyList(),
  color: Color = paper.card,
  border: Color = paper.line,
  shape: Shape = Corner.card,
  padding: PaddingValues = PaddingValues(16.dp),
  content: @Composable ColumnScope.() -> Unit,
) {
  var open by remember { mutableStateOf(false) }
  var at by remember { mutableStateOf(DpOffset.Zero) }
  val density = LocalDensity.current
  Box(modifier) {
    Surface(
      shape = shape,
      color = color,
      border = BorderStroke(1.dp, border),
      modifier = Modifier.fillMaxWidth()
        .then(if (menu.isNotEmpty()) Modifier.rightClick { o -> with(density) { at = DpOffset(o.x.toDp(), o.y.toDp()) }; open = true } else Modifier)
        .clip(shape)
        .then(
          if (onClick != null || menu.isNotEmpty()) Modifier.combinedClickable(
            onClick = { onClick?.invoke() ?: run { open = true } },
            onLongClick = if (menu.isNotEmpty()) ({ at = DpOffset(24.dp, 0.dp); open = true }) else null,
            role = Role.Button,
          ) else Modifier
        ),
    ) {
      Column(Modifier.padding(padding), content = content)
    }
    if (menu.isNotEmpty()) Box(Modifier.padding(start = at.x, top = at.y)) { PaperMenu(open, { open = false }, menu) }
  }
}

/* A right click (a mouse's secondary button, a two-finger tap on a trackpad). */
fun Modifier.rightClick(onClick: (Offset) -> Unit): Modifier = pointerInput(Unit) {
  awaitPointerEventScope {
    while (true) {
      val e = awaitPointerEvent()
      if (e.type == PointerEventType.Press && e.buttons.isSecondaryPressed) {
        e.changes.forEach { it.consume() }
        onClick(e.changes.first().position)
      }
    }
  }
}

data class MenuItem(val label: String, @DrawableRes val icon: Int? = null, val danger: Boolean = false, val checked: Boolean = false, val enabled: Boolean = true, val action: () -> Unit)

@Composable
fun PaperMenu(open: Boolean, onDismiss: () -> Unit, items: List<MenuItem>) {
  DropdownMenu(expanded = open, onDismissRequest = onDismiss, shape = Corner.card, containerColor = paper.raised,
    border = BorderStroke(1.dp, paper.line)) {
    for (m in items) {
      if (m.label == "-") { HorizontalDivider(color = paper.line, modifier = Modifier.padding(vertical = 4.dp)); continue }
      DropdownMenuItem(
        text = { Text(m.label, style = Type.body, color = if (m.danger) paper.redInk else paper.ink) },
        leadingIcon = m.icon?.let { { Glyph(it, size = 17.dp, tint = if (m.danger) paper.redInk else paper.ink) } },
        trailingIcon = if (m.checked) ({ Glyph(R.drawable.ic_check, size = 16.dp) }) else null,
        enabled = m.enabled,
        onClick = { onDismiss(); m.action() },
      )
    }
  }
}

val MenuLine = MenuItem("-") {}

/* A short name over a control that is only a glyph, shown on hover, on a long
   press and when the keyboard reaches it: the same words as its description,
   which it never replaces. */
@OptIn(androidx.compose.material3.ExperimentalMaterial3Api::class)
@Composable
fun Tip(text: String, content: @Composable () -> Unit) {
  val p = paper
  androidx.compose.material3.TooltipBox(
    positionProvider = androidx.compose.material3.TooltipDefaults.rememberTooltipPositionProvider(
      positioning = androidx.compose.material3.TooltipAnchorPosition.Above),
    tooltip = { PlainTooltip(containerColor = p.primary, contentColor = p.onPrimary) { Text(text, style = Type.micro) } },
    state = androidx.compose.material3.rememberTooltipState(),
  ) { content() }
}

/* "⋯": the same list a long press or a right click opens. */
@Composable
fun MoreButton(items: List<MenuItem>, description: String = "More") {
  var open by remember { mutableStateOf(false) }
  Box {
    Tip(if (description == "More") "More actions" else description) {
      IconButton(onClick = { open = true }, modifier = Modifier.semantics { contentDescription = description }) {
        Glyph(R.drawable.ic_ellipsis, size = 20.dp)
      }
    }
    PaperMenu(open, { open = false }, items)
  }
}

enum class PillStyle { Primary, Secondary, Danger, Quiet }

@Composable
fun PillButton(
  text: String,
  onClick: () -> Unit,
  modifier: Modifier = Modifier,
  @DrawableRes icon: Int? = null,
  style: PillStyle = PillStyle.Secondary,
  enabled: Boolean = true,
  busy: Boolean = false,
  saveKey: Boolean = false,
) {
  val p = paper
  /* the Save of a form answers Ctrl+S while it can be pressed */
  if (saveKey) SaveShortcut(if (enabled && !busy) onClick else null)
  val inner: @Composable RowScope.() -> Unit = {
    if (busy) CircularProgressIndicator(Modifier.size(16.dp), strokeWidth = 2.dp, color = if (style == PillStyle.Primary) p.onPrimary else p.ink)
    else icon?.let { Glyph(it, size = 17.dp, tint = when (style) { PillStyle.Primary -> p.onPrimary; PillStyle.Danger -> Color.White; else -> p.ink }) }
    if (busy || icon != null) Spacer(Modifier.width(8.dp))
    Text(text, style = Type.item.copy(fontSize = 14.sp), maxLines = 1, overflow = TextOverflow.Ellipsis)
  }
  val pad = PaddingValues(horizontal = 18.dp, vertical = 10.dp)
  when (style) {
    PillStyle.Primary -> Button(onClick, modifier.heightIn(min = 44.dp), enabled = enabled && !busy, shape = Corner.pill, contentPadding = pad,
      colors = ButtonDefaults.buttonColors(containerColor = p.primary, contentColor = p.onPrimary), content = inner)
    PillStyle.Danger -> Button(onClick, modifier.heightIn(min = 44.dp), enabled = enabled && !busy, shape = Corner.pill, contentPadding = pad,
      colors = ButtonDefaults.buttonColors(containerColor = p.red, contentColor = Color.White), content = inner)
    PillStyle.Secondary -> OutlinedButton(onClick, modifier.heightIn(min = 44.dp), enabled = enabled && !busy, shape = Corner.pill, contentPadding = pad,
      border = BorderStroke(1.dp, p.line), colors = ButtonDefaults.outlinedButtonColors(containerColor = p.card, contentColor = p.ink), content = inner)
    PillStyle.Quiet -> TextButton(onClick, modifier.heightIn(min = 44.dp), enabled = enabled && !busy, shape = Corner.pill, contentPadding = pad,
      colors = ButtonDefaults.textButtonColors(contentColor = p.ink), content = inner)
  }
}


/* Ctrl+S: the Save of the form on top (a dialog's over its page's). The
   activity asks it for the page; a dialog or a sheet, which has its own
   window, asks it through `saveKeys()` on its content. */
object SaveKey {
  private val stack = mutableListOf<Pair<Any, () -> Boolean>>()
  fun push(token: Any, action: () -> Boolean) { stack += token to action }
  fun remove(token: Any) { stack.removeAll { it.first === token } }
  fun fire(): Boolean = stack.lastOrNull()?.second?.invoke() ?: false
}

/* Ctrl+S runs `onSave` (null while it cannot) for as long as this stays
   composed. A dialog's Save calls it through `PillButton(saveKey = true)`; a
   page calls it from its own body, because its Save sits in the Page's head,
   a lazy item that leaves composition once it scrolls out of sight. */
@Composable
fun SaveShortcut(onSave: (() -> Unit)?) {
  val current by androidx.compose.runtime.rememberUpdatedState(onSave)
  androidx.compose.runtime.DisposableEffect(Unit) {
    val token = Any()
    SaveKey.push(token) { current?.let { it(); true } ?: false }
    onDispose { SaveKey.remove(token) }
  }
}

fun Modifier.saveKeys(): Modifier = onPreviewKeyEvent { e ->
  if (e.type == androidx.compose.ui.input.key.KeyEventType.KeyDown && e.key == androidx.compose.ui.input.key.Key.S &&
    (e.isCtrlPressed || e.isMetaPressed) && e.nativeKeyEvent.repeatCount == 0) SaveKey.fire() else false
}

/* A small round button with a glyph, for a bar. */
@Composable
fun RoundButton(@DrawableRes icon: Int, description: String, onClick: () -> Unit, modifier: Modifier = Modifier, filled: Boolean = false) {
  val p = paper
  Tip(description) { IconButton(onClick = onClick, modifier = modifier.semantics { contentDescription = description }) {
    Box(Modifier.size(40.dp).clip(CircleShape).background(if (filled) p.primary else p.card).border(1.dp, if (filled) p.primary else p.line, CircleShape),
      contentAlignment = Alignment.Center) {
      Glyph(icon, size = 18.dp, tint = if (filled) p.onPrimary else p.ink)
    }
  } }
}

@Composable
fun Eyebrow(text: String, modifier: Modifier = Modifier, color: Color = paper.muted) {
  Text(text.uppercase(), style = Type.eyebrow, color = color, modifier = modifier)
}

@Composable
fun SectionTitle(text: String, modifier: Modifier = Modifier, trailing: @Composable RowScope.() -> Unit = {}) {
  Row(modifier.fillMaxWidth().padding(top = 8.dp, bottom = 8.dp), verticalAlignment = Alignment.CenterVertically) {
    Text(text, style = Type.section, color = paper.ink, modifier = Modifier.weight(1f).semantics { heading() })
    trailing()
  }
}

/* A figure on a card: the number large, what it is small. */
@Composable
fun Figure(label: String, value: String, modifier: Modifier = Modifier, sub: String? = null, dot: Color? = null, onClick: (() -> Unit)? = null) {
  CardBox(modifier, onClick = onClick) {
    Row(verticalAlignment = Alignment.CenterVertically) {
      dot?.let { Dot(it); Spacer(Modifier.width(6.dp)) }
      Text(label, style = Type.support, color = paper.muted, maxLines = 1, overflow = TextOverflow.Ellipsis)
    }
    Spacer(Modifier.size(6.dp))
    Text(value, style = Type.figureM, color = paper.ink, maxLines = 1)
    sub?.let { Text(it, style = Type.support, color = paper.muted, maxLines = 2) }
  }
}

@Composable
fun Dot(color: Color, size: Dp = 8.dp) {
  Box(Modifier.size(size).clip(CircleShape).background(color))
}

/* An invoice's status as a badge: the colour is the fill, the word is black. */
@Composable
fun StatusBadge(status: String) {
  val p = paper
  val (fill, word, ink) = when (status) {
    "paid" -> Triple(p.greenSoft, "Paid", p.ink)
    "sent" -> Triple(p.blueSoft, "Sent", p.ink)
    "overdue" -> Triple(p.redSoft, "Overdue", p.redInk)
    "void" -> Triple(p.sunk, "Void", p.muted)
    else -> Triple(p.sunk, "Draft", p.ink)
  }
  Text(word.uppercase(), style = Type.eyebrow, color = ink,
    modifier = Modifier.clip(Corner.pill).background(fill).padding(horizontal = 9.dp, vertical = 4.dp))
}

/* A word in a pill, for billing states and roles. */
@Composable
fun Tag(text: String, fill: Color = paper.sunk, ink: Color = paper.ink) {
  Text(text, style = Type.micro, color = ink, maxLines = 1,
    modifier = Modifier.clip(Corner.pill).background(fill).padding(horizontal = 9.dp, vertical = 3.dp))
}

/* A strip of news at the head of a screen: overdue money, a read-only company,
   something that did not save. */
@Composable
fun Banner(text: String, @DrawableRes icon: Int = R.drawable.ic_circle_alert, tone: Color = paper.yellowSoft, ink: Color = paper.ink,
           action: String? = null, onAction: (() -> Unit)? = null, onClose: (() -> Unit)? = null) {
  Row(Modifier.fillMaxWidth().clip(Corner.card).background(tone).padding(start = 14.dp, end = 6.dp, top = 6.dp, bottom = 6.dp),
    verticalAlignment = Alignment.CenterVertically) {
    Glyph(icon, size = 17.dp, tint = ink)
    Spacer(Modifier.width(10.dp))
    Text(text, style = Type.body, color = ink, modifier = Modifier.weight(1f).padding(vertical = 8.dp))
    if (action != null && onAction != null) TextButton(onAction) { Text(action, style = Type.item, color = ink) }
    if (onClose != null) Tip("Dismiss") { IconButton(onClose) { Glyph(R.drawable.ic_x, size = 16.dp, tint = ink, description = "Dismiss") } }
  }
}

@Composable
fun PaperField(
  value: String,
  onChange: (String) -> Unit,
  label: String,
  modifier: Modifier = Modifier,
  placeholder: String? = null,
  singleLine: Boolean = true,
  minLines: Int = 1,
  keyboard: KeyboardType = KeyboardType.Text,
  prefix: String? = null,
  enabled: Boolean = true,
  error: String? = null,
  @DrawableRes leading: Int? = null,
  trailing: (@Composable () -> Unit)? = null,
) {
  val p = paper
  OutlinedTextField(
    value = value, onValueChange = onChange, modifier = modifier.fillMaxWidth(), enabled = enabled,
    label = { Text(label) }, placeholder = placeholder?.let { { Text(it, color = p.faint) } },
    singleLine = singleLine, minLines = minLines, textStyle = Type.body.copy(color = p.ink),
    keyboardOptions = KeyboardOptions(keyboardType = keyboard),
    prefix = prefix?.let { { Text(it, style = Type.body, color = p.muted) } },
    leadingIcon = leading?.let { { Glyph(it, size = 17.dp, tint = p.muted) } }, trailingIcon = trailing,
    isError = error != null, supportingText = error?.let { { Text(it, color = p.redInk) } },
    shape = if (singleLine) Corner.pill else Corner.card,
    colors = OutlinedTextFieldDefaults.colors(
      focusedBorderColor = p.ink, unfocusedBorderColor = p.line, focusedLabelColor = p.ink, unfocusedLabelColor = p.muted,
      cursorColor = p.ink, focusedContainerColor = p.card, unfocusedContainerColor = p.card, disabledContainerColor = p.sunk,
      disabledBorderColor = p.line, disabledTextColor = p.muted,
    ),
  )
}

@Composable
fun SwitchRow(title: String, checked: Boolean, onChange: (Boolean) -> Unit, sub: String? = null, enabled: Boolean = true) {
  val p = paper
  Row(Modifier.fillMaxWidth().heightIn(min = 52.dp), verticalAlignment = Alignment.CenterVertically) {
    Column(Modifier.weight(1f)) {
      Text(title, style = Type.body, color = p.ink)
      sub?.let { Text(it, style = Type.support, color = p.muted) }
    }
    Switch(checked, onChange, enabled = enabled, colors = SwitchDefaults.colors(
      checkedTrackColor = p.primary, checkedThumbColor = p.onPrimary, uncheckedTrackColor = p.sunk, uncheckedBorderColor = p.line,
      uncheckedThumbColor = p.muted))
  }
}

/* A row inside a card: a title, a line under it, something on the right. */
@OptIn(ExperimentalFoundationApi::class)
@Composable
fun ListRow(
  title: String,
  modifier: Modifier = Modifier,
  sub: String? = null,
  selected: Boolean = false,
  onClick: (() -> Unit)? = null,
  menu: List<MenuItem> = emptyList(),
  leading: (@Composable () -> Unit)? = null,
  trailing: (@Composable RowScope.() -> Unit)? = null,
  titleStyle: TextStyle = Type.item,
) {
  val p = paper
  var open by remember { mutableStateOf(false) }
  var at by remember { mutableStateOf(DpOffset.Zero) }
  val density = LocalDensity.current
  Box(modifier) {
    Row(
      Modifier.fillMaxWidth().clip(Corner.inner)
        .background(if (selected) p.blueSoft else Color.Transparent)
        .then(if (menu.isNotEmpty()) Modifier.rightClick { o -> with(density) { at = DpOffset(o.x.toDp(), o.y.toDp()) }; open = true } else Modifier)
        .then(if (onClick != null || menu.isNotEmpty()) Modifier.combinedClickable(
          onClick = { onClick?.invoke() ?: run { open = true } },
          onLongClick = if (menu.isNotEmpty()) ({ at = DpOffset(48.dp, 8.dp); open = true }) else null,
        ) else Modifier)
        .heightIn(min = 56.dp)
        .padding(horizontal = 12.dp, vertical = 10.dp),
      verticalAlignment = Alignment.CenterVertically,
    ) {
      leading?.let { it(); Spacer(Modifier.width(12.dp)) }
      Column(Modifier.weight(1f)) {
        Text(title, style = titleStyle, color = p.ink, maxLines = 1, overflow = TextOverflow.Ellipsis)
        sub?.takeIf { it.isNotEmpty() }?.let { Text(it, style = Type.support, color = p.muted, maxLines = 2, overflow = TextOverflow.Ellipsis) }
      }
      trailing?.let { Spacer(Modifier.width(8.dp)); Row(verticalAlignment = Alignment.CenterVertically, content = it) }
    }
    if (menu.isNotEmpty()) Box(Modifier.padding(start = at.x, top = at.y)) { PaperMenu(open, { open = false }, menu) }
  }
}

@Composable
fun EmptyState(@DrawableRes icon: Int, title: String, text: String, action: String? = null, onAction: (() -> Unit)? = null) {
  val p = paper
  Column(Modifier.fillMaxWidth().padding(vertical = 40.dp, horizontal = 24.dp), horizontalAlignment = Alignment.CenterHorizontally,
    verticalArrangement = Arrangement.spacedBy(8.dp)) {
    Box(Modifier.size(56.dp).clip(CircleShape).background(p.sunk), contentAlignment = Alignment.Center) { Glyph(icon, size = 24.dp, tint = p.muted) }
    Text(title, style = Type.section, color = p.ink)
    Text(text, style = Type.body, color = p.muted, textAlign = androidx.compose.ui.text.style.TextAlign.Center)
    if (action != null && onAction != null) { Spacer(Modifier.size(4.dp)); PillButton(action, onAction, style = PillStyle.Primary, icon = R.drawable.ic_plus) }
  }
}

@Composable
fun Loading(modifier: Modifier = Modifier) {
  Box(modifier.fillMaxWidth().padding(48.dp), contentAlignment = Alignment.Center) {
    CircularProgressIndicator(color = paper.ink, strokeWidth = 2.5.dp, modifier = Modifier.size(28.dp))
  }
}

/* The question before anything that cannot be undone without the trash. */
@Composable
fun ConfirmDialog(
  title: String,
  text: String,
  confirm: String,
  onConfirm: () -> Unit,
  onDismiss: () -> Unit,
  danger: Boolean = true,
) {
  val p = paper
  AlertDialog(
    onDismissRequest = onDismiss,
    shape = Corner.sheet,
    containerColor = p.card,
    title = { Text(title, style = Type.section, color = p.ink) },
    text = { Text(text, style = Type.body, color = p.muted) },
    confirmButton = { PillButton(confirm, { onDismiss(); onConfirm() }, style = if (danger) PillStyle.Danger else PillStyle.Primary) },
    dismissButton = { PillButton("Cancel", onDismiss, style = PillStyle.Quiet) },
  )
}

/* Choices in a row of pills: a filter, a period, a model. */
@Composable
fun <T> ChipRow(options: List<Pair<T, String>>, selected: T, onSelect: (T) -> Unit, modifier: Modifier = Modifier) {
  val p = paper
  androidx.compose.foundation.lazy.LazyRow(modifier, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
    items(options.size) { i ->
      val (value, label) = options[i]
      val on = value == selected
      androidx.compose.material3.FilterChip(
        selected = on, onClick = { onSelect(value) }, shape = Corner.pill,
        label = { Text(label, style = Type.body) },
        colors = androidx.compose.material3.FilterChipDefaults.filterChipColors(
          containerColor = p.card, labelColor = p.ink, selectedContainerColor = p.primary, selectedLabelColor = p.onPrimary),
        border = androidx.compose.material3.FilterChipDefaults.filterChipBorder(enabled = true, selected = on, borderColor = p.line, selectedBorderColor = p.primary),
      )
    }
  }
}

/* Something appearing below a field (an error, a note), animated in. */
@Composable
fun Note(text: String?, color: Color = paper.redInk) {
  AnimatedVisibility(text != null) { Text(text ?: "", style = Type.support, color = color, modifier = Modifier.padding(top = 6.dp)) }
}
