package com.airlystudio.involets.preview

import androidx.compose.runtime.Composable
import com.airlystudio.involets.model.SessionModel
import com.airlystudio.involets.shell.Screen
import com.android.tools.screenshot.PreviewTest

/* The shell at each form factor, on the seeded account. Recorded with
   ./gradlew updateDebugScreenshotTest, checked with validateDebugScreenshotTest. */

@PreviewTest
@FormFactorPreviews
@Composable
fun OverviewPreview() {
  InvoletsPreview(rememberPreviewApp())
}

@PreviewTest
@FormFactorPreviews
@Composable
fun ProjectsPreview() {
  InvoletsPreview(rememberPreviewApp { nav.open(Screen.Top.Projects) })
}

/* A project open: beside its list where the window has room, over it on a phone */
@PreviewTest
@FormFactorPreviews
@Composable
fun ProjectOpenPreview() {
  InvoletsPreview(rememberPreviewApp { nav.push(Screen.Project("p1"), Screen.Top.Projects) })
}

@PreviewTest
@FormFactorPreviews
@Composable
fun ClientsPreview() {
  InvoletsPreview(rememberPreviewApp { nav.open(Screen.Top.Clients) })
}

@PreviewTest
@FormFactorPreviews
@Composable
fun InvoicesPreview() {
  InvoletsPreview(rememberPreviewApp { nav.open(Screen.Top.Invoices) })
}

@PreviewTest
@FormFactorPreviews
@Composable
fun SignInPreview() {
  InvoletsPreview(rememberPreviewApp(SessionModel.Phase.SignedOut))
}
