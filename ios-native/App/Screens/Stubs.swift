import SwiftUI
struct ProjectsSplit: View { var body: some View { Text("Projects") } }
struct ClientsSplit: View { var body: some View { Text("Clients") } }
struct InvoicesSplit: View { var body: some View { Text("Invoices") } }
struct ProjectDetail: View { var id: String; var body: some View { Text(id) } }
struct ClientDetail: View { var id: String; var body: some View { Text(id) } }
struct InvoiceDetail: View { var id: String; var body: some View { Text(id) } }
struct ReportsView: View { var body: some View { Text("Reports") } }
struct TrashView: View { var body: some View { Text("Trash") } }
struct SettingsView: View { var asSheet = false; var body: some View { Text("Settings") } }
struct SearchView: View { var body: some View { Text("Search") } }
struct NewInvoiceSheet: View { var projectID: String?; var body: some View { Text("New") } }
