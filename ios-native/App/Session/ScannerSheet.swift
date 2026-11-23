import SwiftUI
import VisionKit

/* Connect from the desk: the camera, looking for the QR that Settings → Time
 * tracking shows (involets://connect?code=…). The same link also opens the
 * app from the phone's own Camera, so this is the in-app way to the same
 * place. */
struct ScannerSheet: View {
  var onCode: (String) -> Void
  @Environment(\.dismiss) private var dismiss

  var body: some View {
    NavigationStack {
      VStack(spacing: 20) {
        if DataScannerViewController.isSupported && DataScannerViewController.isAvailable {
          Scanner(onCode: onCode)
            .clipShape(.rect(cornerRadius: 24, style: .continuous))
            .frame(maxHeight: 420)
        } else {
          ContentUnavailableView {
            Label("The camera is not available", systemImage: "qrcode.viewfinder")
          } description: {
            Text("Open the Camera app and point it at the code instead. It opens Involets and signs you in.")
          }
          .frame(maxHeight: 320)
        }
        VStack(alignment: .leading, spacing: 6) {
          Text("On your desk, open Settings → Time tracking and choose Connect a phone.")
          Text("The code works once, for five minutes.").foregroundStyle(.secondary)
        }
        .font(.subheadline)
        .frame(maxWidth: .infinity, alignment: .leading)
        Spacer()
      }
      .padding()
      .navigationTitle("Connect from your desk")
      .navigationBarTitleDisplayMode(.inline)
      .toolbar {
        ToolbarItem(placement: .cancellationAction) {
          Button("Cancel", systemImage: "xmark", role: .cancel) { dismiss() }
        }
      }
    }
  }
}

private struct Scanner: UIViewControllerRepresentable {
  var onCode: (String) -> Void

  func makeUIViewController(context: Context) -> DataScannerViewController {
    let vc = DataScannerViewController(recognizedDataTypes: [.barcode(symbologies: [.qr])], qualityLevel: .balanced,
                                       isHighFrameRateTrackingEnabled: false, isHighlightingEnabled: true)
    vc.delegate = context.coordinator
    try? vc.startScanning()
    return vc
  }

  func updateUIViewController(_ vc: DataScannerViewController, context: Context) {}

  func makeCoordinator() -> Coordinator { Coordinator(onCode: onCode) }

  final class Coordinator: NSObject, DataScannerViewControllerDelegate {
    var onCode: (String) -> Void
    private var done = false
    init(onCode: @escaping (String) -> Void) { self.onCode = onCode }

    func dataScanner(_ scanner: DataScannerViewController, didAdd items: [RecognizedItem], allItems: [RecognizedItem]) {
      for item in items {
        guard !done, case .barcode(let code) = item, let text = code.payloadStringValue,
              let url = URL(string: text), url.scheme == "involets", url.host == "connect",
              let value = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems?.first(where: { $0.name == "code" })?.value
        else { continue }
        done = true
        scanner.stopScanning()
        onCode(value)
      }
    }
  }
}
