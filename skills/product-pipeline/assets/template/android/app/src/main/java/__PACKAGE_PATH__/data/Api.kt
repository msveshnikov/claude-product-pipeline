package __PACKAGE__.data

import __PACKAGE__.ui.Access
import __PACKAGE__.ui.Config
import __PACKAGE__.ui.Item
import __PACKAGE__.ui.User
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONException
import org.json.JSONObject
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL

/** code: the word the server gives for what went wrong, "OFFLINE" when it could not be reached. */
class ApiException(val code: String) : Exception(code)

class Api(private val base: String) {
    @Volatile var token: String? = null

    private suspend fun call(method: String, path: String, body: JSONObject? = null): String = withContext(Dispatchers.IO) {
        try {
            val connection = URL("$base/api$path").openConnection() as HttpURLConnection
            try {
                connection.requestMethod = method
                connection.connectTimeout = 15_000
                connection.readTimeout = 120_000 // AI answers can be slow
                token?.let { connection.setRequestProperty("Authorization", "Bearer $it") }
                if (body != null) {
                    connection.doOutput = true
                    connection.setRequestProperty("Content-Type", "application/json")
                    connection.outputStream.use { it.write(body.toString().toByteArray()) }
                }
                val good = connection.responseCode in 200..299
                val text = (if (good) connection.inputStream else connection.errorStream)?.use { it.readBytes().decodeToString() }.orEmpty()
                if (!good) throw ApiException(errorCode(text))
                text
            } finally {
                connection.disconnect()
            }
        } catch (e: IOException) {
            throw ApiException("OFFLINE")
        }
    }

    private suspend fun json(method: String, path: String, vararg body: Pair<String, Any?>) = try {
        JSONObject(call(method, path, if (method == "GET") null else JSONObject(body.toMap().filterValues { it != null })))
    } catch (e: JSONException) {
        throw ApiException("FAILED") // A login page of a hotel, an error page of a proxy
    }

    class Session(val token: String, val user: User, val language: String)

    private fun session(o: JSONObject) = o.getJSONObject("user").let { Session(o.getString("token"), parseUser(it), it.optString("language", "en")) }

    suspend fun signup(name: String, email: String, password: String, language: String) =
        session(json("POST", "/auth/signup", "name" to name, "email" to email, "password" to password, "language" to language))
    suspend fun login(email: String, password: String) = session(json("POST", "/auth/login", "email" to email, "password" to password))
    suspend fun google(credential: String, language: String) = session(json("POST", "/auth/google", "credential" to credential, "language" to language))
    suspend fun forgot(email: String) { json("POST", "/auth/forgot", "email" to email) }

    suspend fun me() = parseUser(json("GET", "/me"))
    suspend fun setLanguage(language: String) = parseUser(json("PUT", "/me", "language" to language))
    suspend fun deleteAccount() { json("DELETE", "/me") }
    suspend fun feedback(message: String) { json("POST", "/feedback", "message" to message) }

    suspend fun config(): Config {
        val config = json("GET", "/config")
        val plans = json("GET", "/billing/plans")
        return Config(config.text("googleClientId"), config.optBoolean("ai"), config.optBoolean("mail"), plans.optInt("fullLimit"), plans.optInt("freeLimit"))
    }

    /** The answer as it came: it is also kept for the next start without a connection. */
    suspend fun items(): String = call("GET", "/items")
    suspend fun add(title: String) = parseItem(json("POST", "/items", "title" to title))
    suspend fun addSmart(text: String, image: String?) = parseItem(json("POST", "/items/smart", "text" to text, "image" to image))
    suspend fun save(item: Item) = parseItem(json("PUT", "/items/${item.id}", "title" to item.title, "note" to item.note, "done" to item.done))
    suspend fun delete(id: String) { json("DELETE", "/items/$id") }

    suspend fun googlePurchase(token: String) { json("POST", "/billing/google", "token" to token) }
}

private fun JSONObject.text(name: String) = if (isNull(name)) null else optString(name).ifBlank { null }

fun errorCode(text: String): String = try {
    JSONObject(text).optString("code").ifBlank { "FAILED" }
} catch (e: JSONException) {
    "FAILED"
}

fun parseUser(o: JSONObject): User {
    val access = o.getJSONObject("access")
    return User(
        o.getString("id"), o.getString("email"), o.text("name").orEmpty(),
        Access(access.getString("plan"), access.optInt("left"), access.optInt("limit"), access.optInt("trialDays"), access.text("source")),
    )
}

fun parseItem(o: JSONObject): Item {
    val tags = o.optJSONArray("tags") ?: JSONArray()
    return Item(o.getString("id"), o.getString("title"), o.text("note").orEmpty(), o.text("emoji") ?: "✨", List(tags.length()) { tags.getString(it) }, o.optBoolean("done"))
}

fun parseItems(text: String): List<Item> = JSONArray(text).let { list -> List(list.length()) { parseItem(list.getJSONObject(it)) } }
