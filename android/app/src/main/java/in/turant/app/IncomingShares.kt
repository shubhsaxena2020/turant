package `in`.turant.app

import android.content.ContentResolver
import android.content.Intent
import android.net.Uri
import android.util.Base64
import org.json.JSONObject
import java.util.UUID

// Only explicitly shared items live here. The page asks for the front item after a tap.
class IncomingShares(private val resolver: ContentResolver) {
    private data class Item(val id: String, val text: String?, val image: Uri?, val mime: String)
    private val queue = ArrayDeque<Item>()

    @Suppress("DEPRECATION")
    fun accept(intent: Intent): Boolean {
        if (intent.action != Intent.ACTION_SEND || queue.size >= 8) return false
        val mime = intent.type ?: return false
        val id = UUID.randomUUID().toString()
        if (mime == "text/plain") {
            val text = intent.getCharSequenceExtra(Intent.EXTRA_TEXT)?.toString() ?: return false
            if (text.isBlank() || text.length > 64000) return false
            queue.add(Item(id, text, null, mime))
        } else {
            val uri = intent.getParcelableExtra<Uri>(Intent.EXTRA_STREAM) ?: intent.clipData?.takeIf { it.itemCount == 1 }?.getItemAt(0)?.uri ?: return false
            if (!mime.startsWith("image/") || uri.scheme != "content" ||
                intent.flags and Intent.FLAG_GRANT_READ_URI_PERMISSION == 0) return false
            queue.add(Item(id, null, uri, mime))
        }
        return true
    }

    fun peek(): JSONObject? = queue.firstOrNull()?.let { JSONObject().put("id", it.id).put("type", it.mime) }

    fun reader(id: String): (() -> JSONObject?)? {
        val item = queue.firstOrNull()?.takeIf { it.id == id } ?: return null
        return { read(item) }
    }

    private fun read(item: Item): JSONObject? {
        if (item.text != null) return JSONObject().put("text", item.text)
        val bytes = resolver.openInputStream(item.image!!)?.use { stream ->
            val data = java.io.ByteArrayOutputStream()
            val buffer = ByteArray(8192)
            while (true) {
                val count = stream.read(buffer)
                if (count < 0) break
                require(data.size() + count <= 1_500_000)
                data.write(buffer, 0, count)
            }
            data.toByteArray()
        } ?: return null
        fun startsWith(vararg signature: Int) = bytes.size >= signature.size &&
            signature.indices.all { (bytes[it].toInt() and 255) == signature[it] }
        val mime = when {
            startsWith(255, 216, 255) -> "image/jpeg"
            startsWith(137, 80, 78, 71, 13, 10, 26, 10) -> "image/png"
            else -> error("Unsupported receipt image")
        }
        return JSONObject().put("base64", Base64.encodeToString(bytes, Base64.NO_WRAP)).put("mime", mime)
    }

    fun dismiss(id: String) {
        if (queue.firstOrNull()?.id == id) queue.removeFirst()
    }
}
