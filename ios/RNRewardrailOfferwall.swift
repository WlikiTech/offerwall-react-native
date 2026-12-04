import Foundation
import React
import RewardrailOfferwall
import UIKit

/// The React Native side of the Rewardrail iOS SDK. A classic bridge module: it also runs under the New Architecture
/// through React Native's interop layer. Every call goes straight to `Rewardrail`; the offerwall's delegate calls
/// become one JS event, `RewardrailOfferwallEvent`, whose "type" says which callback it is.
///
/// Error codes are the SDK's `RewardrailError.Code` raw values (e.g. "badSignature"); the JS side maps them to
/// BAD_SIGNATURE, the same codes as Android.
@objc(RNRewardrailOfferwall)
final class RNRewardrailOfferwall: RCTEventEmitter {
  private static let eventName = "RewardrailOfferwallEvent"

  /// The SDK holds its delegate weakly, so the module keeps the current one alive.
  private var wallDelegate: WallDelegate?
  private var hasListeners = false

  override static func requiresMainQueueSetup() -> Bool { false }

  /// The SDK is called from the main thread only.
  override var methodQueue: DispatchQueue { .main }

  override func supportedEvents() -> [String] { [Self.eventName] }
  override func startObserving() { hasListeners = true }
  override func stopObserving() { hasListeners = false }

  override func constantsToExport() -> [AnyHashable: Any] { ["sdkVersion": Rewardrail.version] }

  @objc(initialize:options:resolver:rejecter:)
  func initialize(
    _ placementKey: String,
    options: NSDictionary,
    resolver resolve: @escaping RCTPromiseResolveBlock,
    rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    let endpoint = (options["endpoint"] as? String).flatMap { $0.isEmpty ? nil : $0 } ?? Rewardrail.defaultEndpoint
    var config = OfferwallConfig(placementKey: placementKey, endpoint: endpoint)
    config.fullscreen = (options["fullscreen"] as? Bool) ?? false
    if let argb = (options["loaderBackgroundColor"] as? NSNumber)?.uint32Value {
      // processColor gives 0xAARRGGBB
      config.loaderBackgroundColor = UIColor(
        red: CGFloat((argb >> 16) & 0xFF) / 255,
        green: CGFloat((argb >> 8) & 0xFF) / 255,
        blue: CGFloat(argb & 0xFF) / 255,
        alpha: CGFloat((argb >> 24) & 0xFF) / 255
      )
    }
    if let name = options["loaderLogo"] as? String, !name.isEmpty {
      if let logo = UIImage(named: name) {
        config.loaderLogo = logo
      } else {
        NSLog("[Rewardrail] loaderLogo \"%@\" is not an image in this app's asset catalog: no logo.", name)
      }
    }
    // advertisingIdConsent is Android only: on iOS the app passes the IDFA with setAdvertisingId.
    do {
      try Rewardrail.initialize(config)
      resolve(nil)
    } catch {
      Self.reject(reject, error, fallback: "invalidConfig")
    }
  }

  @objc(isInitialized:rejecter:)
  func isInitialized(_ resolve: @escaping RCTPromiseResolveBlock, rejecter reject: @escaping RCTPromiseRejectBlock) {
    resolve(Rewardrail.isInitialized)
  }

  /// The timestamp arrives as a JS number (a double): Unix seconds fit exactly.
  @objc(setUser:timestamp:signature:resolver:rejecter:)
  func setUser(
    _ userId: String,
    timestamp: Double,
    signature: String,
    resolver resolve: @escaping RCTPromiseResolveBlock,
    rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    do {
      Rewardrail.setUser(try UserLink(userId: userId, timestamp: Int64(timestamp), signature: signature))
      resolve(nil)
    } catch {
      Self.reject(reject, error, fallback: "invalidUserLink")
    }
  }

  @objc(setAdvertisingId:resolver:rejecter:)
  func setAdvertisingId(
    _ idfa: String?,
    resolver resolve: @escaping RCTPromiseResolveBlock,
    rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    guard let text = idfa, !text.isEmpty else {
      Rewardrail.setAdvertisingId(nil)
      resolve(nil)
      return
    }
    guard let uuid = UUID(uuidString: text) else {
      reject("INVALID_ARGUMENT", "The advertising id must be a UUID string.", nil)
      return
    }
    Rewardrail.setAdvertisingId(uuid)
    resolve(nil)
  }

  @objc func showOfferwall() {
    let delegate = WallDelegate { [weak self] body in self?.emit(body) }
    guard let presenter = Self.topViewController() else {
      emit(["type": "failed", "code": "NO_SCREEN", "message": "There is no screen to open the offerwall over: the app is not in the foreground."])
      return
    }
    wallDelegate = delegate
    Rewardrail.showOfferwall(from: presenter, delegate: delegate)
  }

  private func emit(_ body: [String: Any]) {
    guard hasListeners else { return }   // JS listens before it opens the offerwall
    sendEvent(withName: Self.eventName, body: body)
  }

  private static func reject(_ reject: RCTPromiseRejectBlock, _ error: Error, fallback: String) {
    if let e = error as? RewardrailError {
      reject(e.code.rawValue, e.message, nil)
    } else {
      reject(fallback, error.localizedDescription, error)
    }
  }

  /// The view controller on top of the app's key window (React Native's own, or whatever it presented).
  private static func topViewController() -> UIViewController? {
    let windows = UIApplication.shared.connectedScenes
      .compactMap { $0 as? UIWindowScene }
      .filter { $0.activationState == .foregroundActive || $0.activationState == .foregroundInactive }
      .flatMap { $0.windows }
    let window = windows.first { $0.isKeyWindow } ?? windows.first
    var top = window?.rootViewController
    while let presented = top?.presentedViewController, !presented.isBeingDismissed {
      top = presented
    }
    return top
  }
}

/// Forwards the SDK's delegate calls (main thread) as event bodies.
private final class WallDelegate: OfferwallDelegate {
  private let send: ([String: Any]) -> Void

  init(send: @escaping ([String: Any]) -> Void) {
    self.send = send
  }

  func offerwallDidShow() { send(["type": "showed"]) }
  func offerwallDidStartOffer(_ offerId: String) { send(["type": "offerStarted", "offerId": offerId]) }
  func offerwallDidClose() { send(["type": "closed"]) }
  func offerwallDidFail(_ error: RewardrailError) {
    send(["type": "failed", "code": error.code.rawValue, "message": error.message])
  }
}
