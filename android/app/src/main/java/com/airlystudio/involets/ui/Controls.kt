package com.airlystudio.involets.ui

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.unit.dp

enum class PillStyle { Primary, Secondary, Ghost, Danger }

/* Every control is a pill: the black primary with its icon and label
   centred, the white secondary with a grey outline, a ghost for the quiet
   acts, and coral words for what ends something. */
@Composable
fun PillButton(
  title: String,
  modifier: Modifier = Modifier,
  icon: Int? = null,
  style: PillStyle = PillStyle.Primary,
  full: Boolean = false,
  busy: Boolean = false,
  enabled: Boolean = true,
  onClick: () -> Unit,
) {
  val press = remember { MutableInteractionSource() }
  val pressed by press.collectIsPressedAsState()
  val ink = when (style) {
    PillStyle.Primary -> Paper.raised
    PillStyle.Danger -> Paper.coral
    else -> Paper.title
  }
  val fill = when (style) {
    PillStyle.Primary -> Paper.title
    PillStyle.Secondary -> Paper.raised
    else -> Color.Transparent
  }
  Row(
    modifier
      .then(if (full) Modifier.fillMaxWidth() else Modifier)
      .heightIn(min = if (style == PillStyle.Ghost) 40.dp else 46.dp)
      .alpha(if (!enabled) 0.4f else if (pressed) 0.7f else 1f)
      .background(fill, CircleShape)
      .then(if (style == PillStyle.Secondary) Modifier.border(BorderStroke(1.dp, Paper.border), CircleShape) else Modifier)
      .clickable(interactionSource = press, indication = null, enabled = enabled && !busy, role = Role.Button, onClick = onClick)
      .padding(horizontal = if (style == PillStyle.Ghost) 12.dp else 20.dp),
    horizontalArrangement = Arrangement.spacedBy(8.dp, Alignment.CenterHorizontally),
    verticalAlignment = Alignment.CenterVertically,
  ) {
    if (busy) CircularProgressIndicator(Modifier.size(16.dp), color = ink, strokeWidth = 2.dp)
    else if (icon != null) Glyph(icon, 16.dp, ink)
    Text(title, style = sans(15, FontWeight.Medium, ink), maxLines = 1)
  }
}

/* A round button with one icon: the arrows either side of the day. */
@Composable
fun IconButtonPill(icon: Int, label: String, enabled: Boolean = true, onClick: () -> Unit) {
  Box(
    Modifier.size(44.dp).clip(CircleShape).clickable(enabled = enabled, role = Role.Button, onClickLabel = label, onClick = onClick),
    contentAlignment = Alignment.Center,
  ) {
    Glyph(icon, 20.dp, if (enabled) Paper.title else Paper.grey2)
  }
}

/* A pill field with its label above it: the desk's Input on a phone. */
@Composable
fun Field(
  label: String,
  value: String,
  onValueChange: (String) -> Unit,
  placeholder: String = "",
  keyboard: KeyboardType = KeyboardType.Text,
  secure: Boolean = false,
  imeAction: ImeAction = ImeAction.Next,
  onSubmit: (() -> Unit)? = null,
) {
  Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
    Text(label, style = sans(13, FontWeight.Medium))
    BasicTextField(
      value = value,
      onValueChange = onValueChange,
      singleLine = true,
      textStyle = sans(16),
      cursorBrush = SolidColor(Paper.title),
      keyboardOptions = KeyboardOptions(keyboardType = keyboard, imeAction = imeAction, autoCorrectEnabled = keyboard == KeyboardType.Text),
      keyboardActions = KeyboardActions(onAny = { onSubmit?.invoke() ?: defaultKeyboardAction(imeAction) }),
      visualTransformation = if (secure) PasswordVisualTransformation() else VisualTransformation.None,
      modifier = Modifier.fillMaxWidth(),
      decorationBox = { inner ->
        Box(
          Modifier.fillMaxWidth().heightIn(min = 46.dp).background(Paper.sunken, CircleShape).padding(horizontal = 16.dp),
          contentAlignment = Alignment.CenterStart,
        ) {
          if (value.isEmpty() && placeholder.isNotEmpty()) Text(placeholder, style = sans(16, color = Paper.muted))
          inner()
        }
      },
    )
  }
}

/* A notice across the panel, on butter: offline, a trouble, a timer elsewhere. */
@Composable
fun Strip(icon: Int, text: String, onClose: (() -> Unit)? = null) {
  Row(
    Modifier.fillMaxWidth().background(Paper.butter).padding(horizontal = 16.dp, vertical = 10.dp),
    horizontalArrangement = Arrangement.spacedBy(10.dp),
    verticalAlignment = Alignment.CenterVertically,
  ) {
    Glyph(icon, 15.dp)
    Text(text, style = sans(13, color = Paper.title), modifier = Modifier.weight(1f))
    if (onClose != null) {
      Box(Modifier.size(28.dp).clip(CircleShape).clickable(onClickLabel = "Dismiss", onClick = onClose), contentAlignment = Alignment.Center) {
        Glyph(com.airlystudio.involets.R.drawable.ic_x, 14.dp, Paper.secondary)
      }
    }
  }
}
