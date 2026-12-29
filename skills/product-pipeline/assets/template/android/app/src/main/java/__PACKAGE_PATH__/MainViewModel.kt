package __PACKAGE__

import android.app.Activity
import android.app.Application
import android.content.Context
import android.graphics.Bitmap
import android.graphics.ImageDecoder
import android.net.Uri
import android.util.Base64
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.android.billingclient.api.Purchase
import __PACKAGE__.data.Api
import __PACKAGE__.data.ApiException
import __PACKAGE__.data.Billing
import __PACKAGE__.data.parseItems
import __PACKAGE__.ui.*
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.ByteArrayOutputStream
import java.util.Locale

class MainViewModel(private val app: Application) : AndroidViewModel(app) {
    private val prefs = app.getSharedPreferences("app", Context.MODE_PRIVATE)
    private val api = Api(BuildConfig.API_URL).apply { token = prefs.getString("token", null) }
    private val billing = Billing(app, ::purchased)
    private val flow = MutableStateFlow(
        UiState(
            language = prefs.getString("language", null) ?: Locale.getDefault().language.takeIf { it in LANGUAGES } ?: "en",
            signedIn = api.token != null,
            items = prefs.getString("items", null)?.let { runCatching { parseItems(it) }.getOrNull() },
        )
    )
    val state = flow.asStateFlow()
    private val s get() = Strings(flow.value.language)

    fun say(text: String) = flow.update { it.copy(message = text) }

    /** Runs a request and tells the user when it fails. "quiet" is for refreshes nobody asked for. */
    private fun run(quiet: Boolean = false, failed: (ApiException) -> Unit = {}, work: suspend CoroutineScope.() -> Unit) = viewModelScope.launch {
        try {
            work()
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            val error = e as? ApiException ?: ApiException("FAILED")
            failed(error)
            if (error.code == "SIGNED_OUT" && flow.value.signedIn) logout()
            else if (!quiet) say(s.error(error.code).fill("full" to flow.value.config.fullLimit))
            if (error.code == "FREE_LIMIT") open(Screen.PREMIUM)
        }
    }

    /** Every time the app comes to the front: the site may have changed things meanwhile. */
    fun resume() {
        run(quiet = true) { val config = api.config(); flow.update { it.copy(config = config) } }
        if (flow.value.signedIn) refresh()
    }

    private fun refresh() {
        run(quiet = flow.value.items != null) {
            val text = api.items()
            val items = parseItems(text)
            prefs.edit().putString("items", text).apply()
            flow.update { it.copy(items = items) }
        }
        refreshUser()
    }

    private fun refreshUser() = run(quiet = true) {
        val user = api.me()
        flow.update { it.copy(user = user) }
        // A purchase whose confirmation was lost, or a new phone with the same Google account
        if (user.access.plan != "premium") billing.owned().filter { it.purchaseState == Purchase.PurchaseState.PURCHASED }.forEach { confirm(it) }
    }

    fun open(screen: Screen) {
        flow.update { it.copy(screen = screen) }
        if (screen == Screen.PREMIUM && flow.value.offers.isEmpty()) run(quiet = true) { val offers = billing.offers(); flow.update { it.copy(offers = offers) } }
    }

    fun add(text: String = "", photo: Uri? = null) {
        if (flow.value.working) return
        flow.update { it.copy(working = true, screen = Screen.HOME) }
        run(failed = { flow.update { it.copy(working = false, draft = text.ifBlank { null }) } }) {
            val item = if (flow.value.config.ai) api.addSmart(text, photo?.let { encode(it) }) else api.add(text)
            flow.update { it.copy(working = false, items = listOf(item) + it.items.orEmpty(), fresh = item.id) }
            refreshUser()
        }
    }

    /** At most 1600 px and always JPEG: a photo of 10 MB becomes 300 KB. */
    private suspend fun encode(uri: Uri): String = withContext(Dispatchers.IO) {
        val bitmap = ImageDecoder.decodeBitmap(ImageDecoder.createSource(app.contentResolver, uri)) { decoder, info, _ ->
            val scale = 1600f / maxOf(info.size.width, info.size.height)
            if (scale < 1) decoder.setTargetSize(maxOf(1, (info.size.width * scale).toInt()), maxOf(1, (info.size.height * scale).toInt()))
            decoder.allocator = ImageDecoder.ALLOCATOR_SOFTWARE
        }
        val bytes = ByteArrayOutputStream().also { bitmap.compress(Bitmap.CompressFormat.JPEG, 85, it) }.toByteArray()
        "data:image/jpeg;base64," + Base64.encodeToString(bytes, Base64.NO_WRAP)
    }

    private fun replace(item: Item) = flow.update { state -> state.copy(items = state.items?.map { if (it.id == item.id) item else it }) }

    /** On the screen at once, back again if the server disagrees. */
    fun save(item: Item) {
        val old = flow.value.items?.find { it.id == item.id } ?: return
        replace(item)
        run(failed = { replace(old) }) { replace(api.save(item)) }
    }

    fun delete(item: Item) {
        val old = flow.value.items
        flow.update { state -> state.copy(items = state.items?.filter { it.id != item.id }) }
        run(failed = { flow.update { it.copy(items = old) } }) { api.delete(item.id) }
    }

    private fun signIn(work: suspend () -> Api.Session) {
        if (flow.value.working) return
        flow.update { it.copy(working = true) }
        run(failed = { flow.update { it.copy(working = false) } }) {
            val session = work()
            api.token = session.token
            prefs.edit().putString("token", session.token).putString("language", session.language).apply()
            flow.update { it.copy(working = false, signedIn = true, user = session.user, language = session.language, screen = Screen.HOME) }
            refresh()
        }
    }
    fun signup(name: String, email: String, password: String) = signIn { api.signup(name, email, password, flow.value.language) }
    fun login(email: String, password: String) = signIn { api.login(email, password) }
    fun google(credential: String) = signIn { api.google(credential, flow.value.language) }
    fun forgot(email: String) { run { api.forgot(email); say(s.resetSent) } }

    fun logout() {
        api.token = null
        prefs.edit().remove("token").remove("items").apply()
        flow.update { UiState(language = it.language, config = it.config) }
    }
    fun deleteAccount() { run { api.deleteAccount(); logout() } }
    fun feedback(message: String) { run { api.feedback(message); say(s.feedbackSent) } }
    fun setLanguage(code: String) {
        prefs.edit().putString("language", code).apply()
        flow.update { it.copy(language = code) }
        run(quiet = true) { api.setLanguage(code) }
    }
    fun messageShown() = flow.update { it.copy(message = null) }
    fun draftTaken() = flow.update { it.copy(draft = null) }

    fun subscribe(activity: Activity, offer: Offer) {
        val user = flow.value.user ?: return
        if (!billing.buy(activity, offer, user.id)) say(s.noPayments)
    }

    private fun purchased(result: Billing.Result) {
        when (result) {
            is Billing.Result.Bought -> run {
                result.purchases.filter { it.purchaseState == Purchase.PurchaseState.PURCHASED }.forEach { confirm(it) }
                val user = api.me()
                flow.update { it.copy(user = user) }
            }
            Billing.Result.Cancelled -> {}
            Billing.Result.Failed -> say(s.noPayments)
        }
    }

    private suspend fun confirm(purchase: Purchase) {
        api.googlePurchase(purchase.purchaseToken)
        billing.acknowledge(purchase)
        val user = api.me()
        flow.update { it.copy(user = user) }
    }

    override fun onCleared() = billing.close()
}
