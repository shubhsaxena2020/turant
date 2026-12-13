package `in`.turant.app

import org.junit.Assert.*
import org.junit.Test

class PhoneRulesTest {
    @Test fun debitHeadersAndAmounts() {
        for (id in listOf("XX-HDFCBK", "VM-SBIUPI-S", "AX-ICICIB", "AXISBK", "AD-KOTAKB", "JD-PNBSMS")) {
            assertTrue(id, PhoneRules.debitAlert(id, "Your A/c XX0123 was debited INR 12,345.67 via UPI."))
        }
        for (body in listOf("Credited Rs 12.50", "OTP 123456 to pay Rs 5", "Rs 90 spent. PIN 1234",
            "INR 200 will be debited", "UPI debit failed Rs 5", "Appointment reminder", "You spent time with us")) {
            assertFalse(body, PhoneRules.debitAlert("VM-SBIUPI", body))
        }
        for (id in listOf("+919999999999", "NotHDFCBK", "FRIEND")) {
            assertFalse(PhoneRules.debitAlert(id, "Spent Rs. 1,23,000"))
        }
    }
    @Test fun onlyExactDirectoryNumbersOpen() {
        val directory = setOf("18001600")
        assertEquals("1930", PhoneRules.dialNumber("1930", emptySet()))
        assertEquals("18001600", PhoneRules.dialNumber("1800 1600", directory))
        for (bad in listOf("19300", "1930,1", "*1930#", "+1930", "tel:1930", "999", "1930;2")) {
            assertNull(PhoneRules.dialNumber(bad, directory))
        }
    }
    @Test fun exactOriginOnly() {
        val site = "https://turant-app.vercel.app"
        assertTrue(PhoneRules.atOrigin("$site:443/report", site))
        for (url in listOf(null, "about:blank", "$site.evil/report", "$site@elsewhere.test", "$site:444/report", site.replace("https:", "http:"))) {
            assertFalse(PhoneRules.atOrigin(url, site))
        }
    }
}
