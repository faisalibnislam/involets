package com.airlystudio.involets.preview

import androidx.compose.ui.tooling.preview.Devices
import androidx.compose.ui.tooling.preview.Preview

/* The four shapes the app is laid out for: a phone (bottom bar, one pane), a
   foldable opened (a rail, one pane), a tablet in landscape (a rail, list
   beside page) and a desktop window (the drawer, list beside page). */
@Preview(name = "Phone", group = "Form factors", device = Devices.PHONE, showBackground = true)
@Preview(name = "Foldable", group = "Form factors", device = Devices.FOLDABLE, showBackground = true)
@Preview(name = "Tablet", group = "Form factors", device = Devices.TABLET, showBackground = true)
@Preview(name = "Desktop", group = "Form factors", device = Devices.DESKTOP, showBackground = true)
annotation class FormFactorPreviews
