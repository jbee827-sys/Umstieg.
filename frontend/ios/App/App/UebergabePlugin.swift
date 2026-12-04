import Capacitor
import Foundation
import UIKit

/// Reicht einen geteilten Text an die Web-App weiter (Plan App Store, Paket 7).
///
/// Aufgerufen von frontend/src/plattform/uebergabe.ts beim Start und jedes
/// Mal, wenn die App wieder sichtbar wird. Registriert in ViewController.swift.
@objc(UebergabePlugin)
public class UebergabePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "UebergabePlugin"
    public let jsName = "Uebergabe"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "hole", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "zustand", returnType: CAPPluginReturnPromise)
    ]

    /// Zweiter Ausloeser neben `visibilitychange` der WebView (04.12.2026):
    /// Nach dem Teilen aus dem DB Navigator meldete die Erweiterung „An
    /// Umstieg uebergeben“, die App zeigte bei der Rueckkehr aber nichts.
    /// Wird die App aktiv und wartet ein Text, sagt das Plugin der Seite
    /// Bescheid (`geteilt`); abgeholt wird weiter ueber `hole`.
    @objc override public func load() {
        NotificationCenter.default.addObserver(
            self,
            selector: #selector(aktivGeworden),
            name: UIApplication.didBecomeActiveNotification,
            object: nil
        )
    }

    deinit {
        NotificationCenter.default.removeObserver(self)
    }

    @objc private func aktivGeworden() {
        guard UebergabeSpeicher.wartet else { return }
        // retainUntilConsumed: Kommt das Ereignis, bevor die Seite zuhoert
        // (Kaltstart), wird es nachgereicht, sobald sie es tut.
        notifyListeners("geteilt", data: [:], retainUntilConsumed: true)
    }

    @objc func hole(_ call: CAPPluginCall) {
        if let text = UebergabeSpeicher.nimm() {
            call.resolve(["text": text])
        } else {
            call.resolve([:])
        }
    }

    /// Diagnose (16.11.2026): der Stand des gemeinsamen Speichers, ohne ihn
    /// zu veraendern - angezeigt unter „Einstellungen“.
    @objc func zustand(_ call: CAPPluginCall) {
        call.resolve(UebergabeSpeicher.zustand())
    }
}
