package com.airlystudio.involets.screens

import androidx.compose.runtime.Composable
import com.airlystudio.involets.shell.Page

@Composable fun InvoicesScreen() = Page("Invoices") {}
@Composable fun InvoiceScreen(id: String) = Page(id, back = true) {}
@Composable fun NewInvoiceScreen(project: String?) = Page("New invoice", back = true) {}
@Composable fun ReportsScreen() = Page("Reports") {}
@Composable fun TrashScreen() = Page("Trash") {}
@Composable fun AccountScreen() = Page("Account") {}
@Composable fun SettingsScreen() = Page("Settings") {}
@Composable fun SettingsPageScreen(page: String) = Page(page, back = true) {}
@Composable fun MoreScreen() = Page("More") {}
