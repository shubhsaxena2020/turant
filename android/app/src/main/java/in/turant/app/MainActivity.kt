package `in`.turant.app

import android.Manifest
import android.app.Activity
import android.app.AlertDialog
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.net.Uri
import android.os.Bundle
import android.provider.Telephony
import android.view.Gravity
import android.view.View
import android.webkit.*
import android.widget.*
import org.json.JSONArray
import org.json.JSONObject
import org.json.JSONTokener
import java.util.UUID
import java.util.concurrent.Executors

class MainActivity : Activity() {
    private lateinit var web: WebView
    private lateinit var root: LinearLayout
    private lateinit var shares: IncomingShares
    private val io = Executors.newSingleThreadExecutor()
    private val origin = BuildConfig.ORIGIN
    private val home get() = "$origin/report"
    private var session: String? = null
    private var failed = false
    private var mic: PermissionRequest? = null
    private var picking: ValueCallback<Array<Uri>>? = null
    private var smsPrompt: ((Boolean) -> Unit)? = null
    private val directory by lazy {
        val entries = JSONObject(assets.open("helplines.json").bufferedReader().use { it.readText() }).getJSONArray("entries")
        buildSet {
            for (i in 0 until entries.length()) {
                for (purpose in listOf("fraud", "care")) {
                    val phones = entries.getJSONObject(i).getJSONArray(purpose)
                    for (j in 0 until phones.length()) add(phones.getString(j).replace(" ", ""))
                }
            }
        }
    }
    private val script by lazy { assets.open("bridge.js").bufferedReader().use { it.readText() } }
    private fun trusted(url: String?) = PhoneRules.atOrigin(url, origin)
    private fun active(key: String) = !failed && !isFinishing && !isDestroyed && session == key && trusted(web.url)
    private fun granted(permission: String) = checkSelfPermission(permission) == PackageManager.PERMISSION_GRANTED

    override fun onCreate(state: Bundle?) {
        super.onCreate(state)
        window.statusBarColor = Color.rgb(26, 26, 26)
        root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(Color.rgb(26, 26, 26))
            setOnApplyWindowInsetsListener { v, insets ->
                v.setPadding(insets.systemWindowInsetLeft, insets.systemWindowInsetTop, insets.systemWindowInsetRight, insets.systemWindowInsetBottom)
                insets.consumeSystemWindowInsets()
            }
        }
        window.decorView.systemUiVisibility = View.SYSTEM_UI_FLAG_LAYOUT_STABLE or View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN or View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
        setContentView(root)
        shares = IncomingShares(contentResolver)
        WebView.setWebContentsDebuggingEnabled(BuildConfig.BUILD_TYPE == "proof")
        web = WebView(this)
        root.addView(web, LinearLayout.LayoutParams(-1, -1))
        with(web.settings) {
            javaScriptEnabled = true
            domStorageEnabled = true
            allowFileAccess = false
            allowContentAccess = false
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            mediaPlaybackRequiresUserGesture = false
            @Suppress("DEPRECATION") databaseEnabled = true
        }
        // Android exposes @JavascriptInterface transports in all frames. The unguessable
        // per-document capability is delivered to the trusted main frame only.
        web.addJavascriptInterface(Transport(), "TurantTransport")
        web.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                val uri = request.url
                if (trusted(uri.toString())) return false
                if (request.isForMainFrame && trusted(view.url)) {
                    val intent = when (uri.scheme) {
                        "https", "http" -> Intent(Intent.ACTION_VIEW, uri).addCategory(Intent.CATEGORY_BROWSABLE)
                        "mailto" -> Intent(Intent.ACTION_SENDTO, uri)
                        "sms", "smsto" -> Intent(Intent.ACTION_SENDTO, uri)
                        "tel" -> PhoneRules.dialNumber(uri.schemeSpecificPart, directory)?.let { Intent(Intent.ACTION_DIAL, Uri.fromParts("tel", it, null)) }
                        "intent" -> runCatching { Intent.parseUri(uri.toString(), Intent.URI_INTENT_SCHEME) }.getOrNull()?.let {
                            it.addCategory(Intent.CATEGORY_BROWSABLE); it.component = null; it.selector = null; it
                        }
                        else -> null
                    }
                    if (intent != null) {
                        // tel: only opens the dial pad (ACTION_DIAL, never CALL_PHONE), so launch it directly.
                        if (request.hasGesture() || uri.scheme == "tel") launch(intent)
                        else AlertDialog.Builder(this@MainActivity).setMessage("Open " + (uri.host ?: uri.scheme) + " in another app?")
                            .setNegativeButton("Cancel", null).setPositiveButton("Open") { _, _ -> launch(intent) }.show()
                    }
                }
                return true
            }
            override fun onPageStarted(view: WebView, url: String, icon: android.graphics.Bitmap?) {
                invalidatePage()
                if (!trusted(url)) { view.stopLoading(); offline() }
            }
            override fun onPageFinished(view: WebView, url: String) {
                if (failed || !trusted(url) || url != view.url || session != null) return
                val key = UUID.randomUUID().toString()
                session = key
                view.evaluateJavascript(script.replace("TOKEN_PLACEHOLDER", JSONObject.quote(key))
                    .replace("ORIGIN_PLACEHOLDER", JSONObject.quote(origin)), null)
            }
            override fun onReceivedError(view: WebView, request: WebResourceRequest, error: WebResourceError) {
                if (request.isForMainFrame) offline()
            }
            override fun onReceivedHttpError(view: WebView, request: WebResourceRequest, response: WebResourceResponse) {
                if (request.isForMainFrame && response.statusCode >= 400) offline()
            }
        }
        web.webChromeClient = object : WebChromeClient() {
            override fun onShowFileChooser(view: WebView, callback: ValueCallback<Array<Uri>>, params: FileChooserParams): Boolean {
                if (!trusted(view.url) || failed || picking != null) { callback.onReceiveValue(null); return true }
                picking = callback
                try {
                    startActivityForResult(Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                        .setType("*/*").putExtra(Intent.EXTRA_MIME_TYPES, arrayOf("image/png", "image/jpeg", "text/csv", "text/plain")), 3)
                } catch (_: android.content.ActivityNotFoundException) { picking = null; callback.onReceiveValue(null) }
                return true
            }
            override fun onPermissionRequest(request: PermissionRequest) {
                if (failed || !trusted(web.url) || !trusted(request.origin.toString()) || PermissionRequest.RESOURCE_AUDIO_CAPTURE !in request.resources || mic != null) {
                    request.deny(); return
                }
                if (granted(Manifest.permission.RECORD_AUDIO)) request.grant(arrayOf(PermissionRequest.RESOURCE_AUDIO_CAPTURE))
                else { mic = request; requestPermissions(arrayOf(Manifest.permission.RECORD_AUDIO), 1) }
            }
            override fun onPermissionRequestCanceled(request: PermissionRequest) { if (mic == request) mic = null }
        }
        receive(intent)
        web.loadUrl(home)
    }

    private fun invalidatePage() {
        session = null
        picking?.onReceiveValue(null)
        picking = null
        mic?.deny()
        mic = null
    }

    private fun offline() {
        if (failed) return
        failed = true
        invalidatePage()
        web.visibility = View.GONE
        val panel = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL; gravity = Gravity.CENTER
            setPadding(48, 32, 48, 32)
            setBackgroundColor(Color.rgb(255, 255, 235))
        }
        panel.addView(TextView(this).apply { text = "Turant can’t connect"; textSize = 26f; gravity = Gravity.CENTER })
        panel.addView(TextView(this).apply { text = "Check your connection and try again. You can still open the dialer to report financial fraud."; textSize = 17f; setPadding(0, 18, 0, 28) })
        panel.addView(Button(this).apply { text = "Retry"; setOnClickListener {
            root.removeView(panel); failed = false; web.visibility = View.VISIBLE; web.loadUrl(home)
        } })
        panel.addView(Button(this).apply { text = "Open dialer for 1930"; setOnClickListener { dial("1930") } })
        root.addView(panel, LinearLayout.LayoutParams(-1, -1))
    }

    private fun launch(intent: Intent): Boolean = try { startActivity(intent); true }
        catch (_: android.content.ActivityNotFoundException) { toast("No app is available for this action."); false }
    private fun dial(value: String): Boolean {
        val digits = PhoneRules.dialNumber(value, directory) ?: return false
        return launch(Intent(Intent.ACTION_DIAL, Uri.fromParts("tel", digits, null)))
    }
    private fun toast(message: String) = Toast.makeText(this, message, Toast.LENGTH_LONG).show()
    override fun onNewIntent(intent: Intent) { super.onNewIntent(intent); receive(intent) }
    private fun receive(intent: Intent) {
        if (intent.action != Intent.ACTION_SEND) return
        if (runCatching { shares.accept(intent) }.getOrDefault(false)) {
            toast("Open Review payment evidence to import your shared item.")
            if (session != null && trusted(web.url)) web.evaluateJavascript("window.dispatchEvent(new Event('turant-share'))", null)
        } else toast("Share a payment alert or one PNG or JPEG receipt up to 1.5 MB.")
    }

    private fun readInbox(days: Int): JSONObject {
        val now = System.currentTimeMillis()
        val since = now - days * 86_400_000L
        val result = JSONArray()
        val uri = Telephony.Sms.Inbox.CONTENT_URI
        val cursor = contentResolver.query(uri, arrayOf("address", "body", "date"), "date >= ? AND date <= ?", arrayOf(since.toString(), now.toString()), "date DESC")
            ?: error("Inbox unavailable")
        cursor.use {
            while (result.length() < 20 && it.moveToNext()) {
                val from = it.getString(0) ?: continue
                val body = it.getString(1) ?: continue
                if (PhoneRules.debitAlert(from, body)) result.put(JSONObject().put("sender", from).put("body", body).put("receivedAt", it.getLong(2)))
            }
        }
        return JSONObject().put("status", "ok").put("messages", result)
    }

    private fun smsPermission(done: (Boolean) -> Unit) {
        if (granted(Manifest.permission.READ_SMS)) { done(true); return }
        if (smsPrompt != null) { done(false); return }
        smsPrompt = done
        AlertDialog.Builder(this).setTitle("Find your debit SMS?")
            .setMessage("Turant checks recent inbox messages on this phone for bank debit alerts. Only the alert you pick enters evidence review. You can also paste an alert yourself.")
            .setNegativeButton("Use paste") { _, _ -> finishSms(false) }
            .setOnCancelListener { finishSms(false) }
            .setPositiveButton("Continue") { _, _ -> requestPermissions(arrayOf(Manifest.permission.READ_SMS), 2) }.show()
    }
    private fun finishSms(ok: Boolean) { val fn = smsPrompt; smsPrompt = null; fn?.invoke(ok) }

    @Deprecated("Activity file picker result") override fun onActivityResult(code: Int, result: Int, data: Intent?) {
        super.onActivityResult(code, result, data)
        if (code == 3) {
            val uri = data?.data?.takeIf { result == RESULT_OK && it.scheme == "content" && trusted(web.url) && !failed }
            picking?.onReceiveValue(uri?.let { arrayOf(it) })
            picking = null
        }
    }
    override fun onRequestPermissionsResult(code: Int, permissions: Array<String>, results: IntArray) {
        super.onRequestPermissionsResult(code, permissions, results)
        if (code == 1) {
            val request = mic
            mic = null
            if (request != null && !failed && trusted(web.url) && trusted(request.origin.toString()) && granted(Manifest.permission.RECORD_AUDIO))
                request.grant(arrayOf(PermissionRequest.RESOURCE_AUDIO_CAPTURE))
            else request?.deny()
        }
        if (code == 2) finishSms(granted(Manifest.permission.READ_SMS))
    }

    inner class Transport {
        @JavascriptInterface fun request(key: String, id: Int, method: String, payload: String) {
            runOnUiThread {
                if (!active(key) || payload.length > 128_002) return@runOnUiThread
                fun reply(value: Any? = null, error: String? = null) {
                    if (!active(key)) return
                    val args = JSONArray().put(key).put(id).put(value ?: JSONObject.NULL).put(error ?: JSONObject.NULL)
                    web.evaluateJavascript("if (location.origin === " + JSONObject.quote(origin) + ") window.TurantAndroidReply?.(...$args)", null)
                }
                try {
                    val arg = JSONTokener(payload).nextValue()
                    when (method) {
                        "appInfo" -> reply(JSONObject().put("version", 1).put("appVersion", BuildConfig.VERSION_NAME)
                            .put("capabilities", JSONArray(listOf("sms", "dial", "shareText", "receiveShare"))))
                        "dial" -> reply(dial(arg as String))
                        "shareText" -> {
                            val value = arg as String
                            reply(value.isNotBlank() && value.length <= 64000 && launch(Intent.createChooser(
                                Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, value), "Share document")))
                        }
                        "findBankSms" -> smsPermission { ok ->
                            if (!active(key)) return@smsPermission
                            if (!ok) reply(JSONObject().put("status", "denied"))
                            else io.execute {
                                val value = runCatching { readInbox(((arg as? Number)?.toInt() ?: 3).coerceIn(1, 30)) }
                                runOnUiThread { reply(value.getOrNull() ?: JSONObject().put("status", "unavailable")) }
                            }
                        }
                        "peekShare" -> reply(shares.peek())
                        "readShare" -> {
                            val read = shares.reader(arg as String)
                            if (read == null) reply() else io.execute {
                                val value = runCatching(read)
                                runOnUiThread { reply(value.getOrNull(), if (value.isFailure) "Could not read this item." else null) }
                            }
                        }
                        "dismissShare" -> { shares.dismiss(arg as String); reply(true) }
                        else -> reply(error = "Unsupported action")
                    }
                } catch (_: Exception) { reply(error = "Could not complete this action.") }
            }
        }
    }
    @Deprecated("Activity back navigation") override fun onBackPressed() {
        if (!failed && web.canGoBack()) web.goBack() else super.onBackPressed()
    }
    override fun onDestroy() {
        invalidatePage(); io.shutdownNow(); root.removeAllViews(); web.destroy()
        super.onDestroy()
    }
}
