package `in`.turant.app

import java.net.URI

object PhoneRules {
    private fun Uri_decode(v: String) = try { java.net.URLDecoder.decode(v.replace("+", "%2B"), "UTF-8") } catch (_: Exception) { v }
    fun atOrigin(url: String?, origin: String): Boolean = try {
        val uri = URI(url ?: "")
        val expected = URI(origin)
        fun port(u: URI) = if (u.port != -1) u.port else if (u.scheme == "https") 443 else 80
        uri.userInfo == null && uri.scheme == expected.scheme && expected.host.equals(uri.host, true) && port(uri) == port(expected)
    } catch (_: Exception) { false }

    private val sender = Regex("(?i)^(?:[a-z]{2}-)?(?:HDFCBK|HDFCBN|SBIUPI|SBIPSG|SBIINB|SBICRD|ICICIB|ICICIT|AXISBK|AXISUP|KOTAKB|KOTAKM|PNBSMS|PNBUPI|BOBTXN|CANBNK|UNIONB|IDFCFB|YESBNK)(?:-[a-z])?$")
    private val debit = Regex("(?i)\\b(debited|spent|sent|withdrawn|paid|transferred|debited by|dr)\\b")
    private val money = Regex("(?i)(?:₹|\\bINR|\\bRs\\.?)\\s*[0-9०-९]")
    private val privateOrUnrelated = Regex("(?i)\\b(otp|one[ -]time|pin|cvv|password|will be|scheduled|declined|failed|credited|refunded)\\b")
    fun debitAlert(from: String, body: String) = sender.matches(from) && debit.containsMatchIn(body) &&
        money.containsMatchIn(body) && !privateOrUnrelated.containsMatchIn(body)

    fun dialNumber(value: String, directory: Set<String>): String? {
        val v = Uri_decode(value)
        if (!Regex("[0-9 +-]{3,24}").matches(v)) return null
        val digits = v.replace(" ", "").replace("-", "").removePrefix("+91")
        return digits.takeIf { it == "1930" || it in directory }
    }
}
