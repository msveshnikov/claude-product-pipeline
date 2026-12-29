package __PACKAGE__

import __PACKAGE__.data.errorCode
import __PACKAGE__.data.parseItems
import __PACKAGE__.data.parseUser
import __PACKAGE__.ui.LANGUAGES
import __PACKAGE__.ui.Strings
import __PACKAGE__.ui.fill
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertNull
import org.junit.Test

class ApiTest {
    @Test fun `reads what the server sends`() {
        val items = parseItems("""[{"id":"1","title":"Dentist","note":"X-ray","emoji":"🦷","tags":["health"],"done":true,"createdAt":"2026-01-01T00:00:00Z"},{"id":"2","title":"Milk","note":null}]""")
        assertEquals("🦷", items[0].emoji)
        assertEquals(listOf("health"), items[0].tags)
        assertEquals("", items[1].note)
        val user = parseUser(JSONObject("""{"id":"u","email":"a@b.c","name":"","language":"en","access":{"plan":"trial","limit":30,"left":29,"trialDays":7,"source":null}}"""))
        assertEquals(29, user.access.left)
        assertNull(user.access.source)
    }

    @Test fun `understands errors`() {
        assertEquals("BAD_LOGIN", errorCode("""{"error":"x","code":"BAD_LOGIN"}"""))
        assertEquals("FAILED", errorCode("<html>502</html>"))
        for (language in LANGUAGES.keys) assertNotEquals(Strings(language).errFailed, Strings(language).error("BAD_LOGIN"))
    }

    @Test fun `fills texts`() = assertEquals("Smart entries left today: 3", Strings("en").left.fill("n" to 3))
}
