package com.rewardrail.reactnative

import android.util.Log
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.ReadableMap
import com.facebook.react.bridge.UiThreadUtil
import com.facebook.react.bridge.WritableMap
import com.facebook.react.modules.core.DeviceEventManagerModule
import com.rewardrail.offerwall.OfferwallConfig
import com.rewardrail.offerwall.OfferwallListener
import com.rewardrail.offerwall.Rewardrail
import com.rewardrail.offerwall.RewardrailError
import com.rewardrail.offerwall.UserLink

/**
 * The React Native side of the Rewardrail Android SDK. A classic bridge module: it also runs under the New
 * Architecture through React Native's interop layer. Every call goes straight to [Rewardrail]; the offerwall's
 * listener calls become one JS event, [EVENT], whose "type" says which callback it is.
 */
class RNRewardrailOfferwallModule(reactContext: ReactApplicationContext) : ReactContextBaseJavaModule(reactContext) {

  /** Consent given before init (setAdvertisingIdConsent is lost by the SDK while it has no config). */
  @Volatile private var adConsent: Boolean? = null

  override fun getName(): String = NAME

  override fun getConstants(): Map<String, Any> = mapOf("sdkVersion" to Rewardrail.VERSION)

  @ReactMethod
  fun initialize(placementKey: String, options: ReadableMap, promise: Promise) {
    try {
      val builder = OfferwallConfig.Builder(reactApplicationContext, placementKey)
      if (options.hasKey("endpoint")) options.getString("endpoint")?.let { builder.endpoint(it) }
      if (options.hasKey("fullscreen")) builder.fullscreen(options.getBoolean("fullscreen"))
      if (options.hasKey("loaderBackgroundColor")) {
        // processColor gives an ARGB int (signed on Android); toLong().toInt() keeps the bits either way
        builder.loaderBackgroundColor(options.getDouble("loaderBackgroundColor").toLong().toInt())
      }
      if (options.hasKey("loaderLogo")) options.getString("loaderLogo")?.let { name ->
        val res = drawable(name)
        if (res != 0) builder.loaderLogo(res) else Log.w(TAG, "loaderLogo \"$name\" is not a drawable in this app: no logo.")
      }
      if (options.hasKey("advertisingIdConsent")) adConsent = options.getBoolean("advertisingIdConsent")
      adConsent?.let { builder.advertisingIdConsent(it) }
      Rewardrail.init(builder.build())
      promise.resolve(null)
    } catch (e: IllegalArgumentException) {
      promise.reject("INVALID_CONFIG", clean(e.message, "The offerwall config is not valid."), e)
    } catch (e: Exception) {
      promise.reject("UNKNOWN", e.message ?: e.javaClass.simpleName, e)
    }
  }

  @ReactMethod
  fun isInitialized(promise: Promise) {
    promise.resolve(Rewardrail.isInitialized())
  }

  /** The timestamp arrives as a JS number (a double): Unix seconds fit exactly. */
  @ReactMethod
  fun setUser(userId: String, timestamp: Double, signature: String, promise: Promise) {
    try {
      Rewardrail.setUser(UserLink(userId, timestamp.toLong(), signature))
      promise.resolve(null)
    } catch (e: IllegalArgumentException) {
      promise.reject("INVALID_USER_LINK", clean(e.message, "The user link is not valid."), e)
    }
  }

  @ReactMethod
  fun showOfferwall() {
    UiThreadUtil.runOnUiThread {
      val activity = reactApplicationContext.currentActivity
      if (activity == null || activity.isFinishing) {
        emit(failed("NO_SCREEN", "There is no screen to open the offerwall over: the app is not in the foreground."))
        return@runOnUiThread
      }
      Rewardrail.showOfferwall(activity, listener)
    }
  }

  @ReactMethod
  fun setAdvertisingIdConsent(granted: Boolean) {
    adConsent = granted
    Rewardrail.setAdvertisingIdConsent(granted)
  }

  // NativeEventEmitter calls these; events are sent whether or not JS listens, so there is nothing to count.
  @ReactMethod
  fun addListener(@Suppress("UNUSED_PARAMETER") eventName: String) {}

  @ReactMethod
  fun removeListeners(@Suppress("UNUSED_PARAMETER") count: Double) {}

  private val listener = object : OfferwallListener {
    override fun onOfferwallShowed() = emit(event("showed"))

    override fun onOfferStarted(offerId: String) = emit(event("offerStarted").apply { putString("offerId", offerId) })

    override fun onOfferwallClosed() = emit(event("closed"))

    override fun onFailed(error: RewardrailError) = emit(failed(error.code.name, error.message))
  }

  private fun event(type: String): WritableMap = Arguments.createMap().apply { putString("type", type) }

  private fun failed(code: String, message: String): WritableMap =
    event("failed").apply {
      putString("code", code)
      putString("message", message)
    }

  private fun emit(body: WritableMap) {
    val context = reactApplicationContext
    if (!context.hasActiveReactInstance()) return   // JS is reloading: nobody to tell
    context.getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java).emit(EVENT, body)
  }

  private fun drawable(name: String): Int {
    val context = reactApplicationContext
    val res = context.resources
    return res.getIdentifier(name, "drawable", context.packageName).takeIf { it != 0 }
      ?: res.getIdentifier(name, "mipmap", context.packageName)
  }

  private fun clean(message: String?, fallback: String): String = message?.removePrefix("Rewardrail: ") ?: fallback

  companion object {
    const val NAME = "RNRewardrailOfferwall"
    const val EVENT = "RewardrailOfferwallEvent"
    private const val TAG = "RewardrailRN"
  }
}
