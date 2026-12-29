package __PACKAGE__.ui

// Everything in this folder is free of Android classes, so ":preview:shots" can draw the screens on a computer.

data class Item(
    val id: String,
    val title: String,
    val note: String = "",
    val emoji: String = "✨",
    val tags: List<String> = emptyList(),
    val done: Boolean = false,
)

data class Access(val plan: String = "free", val left: Int = 0, val limit: Int = 0, val trialDays: Int = 0, val source: String? = null)

data class User(val id: String, val email: String, val name: String, val access: Access)

/** What the server can do right now (/api/config and /api/billing/plans). */
data class Config(val googleClientId: String? = null, val ai: Boolean = false, val mail: Boolean = false, val fullLimit: Int = 0, val freeLimit: Int = 0)

data class Offer(val id: String, val price: String, val perMonth: String? = null)

enum class Screen { HOME, ACCOUNT, PREMIUM }

data class UiState(
    val language: String = "en",
    val signedIn: Boolean = false,
    val screen: Screen = Screen.HOME,
    val config: Config = Config(),
    val user: User? = null,
    /** null until the first answer or the copy from the last visit */
    val items: List<Item>? = null,
    val working: Boolean = false,
    /** The entry that has just been made: it gets a little celebration */
    val fresh: String? = null,
    /** Text that could not be sent comes back into the field */
    val draft: String? = null,
    val offers: List<Offer> = emptyList(),
    val message: String? = null,
)

/** Empty bodies: the preview needs no real ones. */
interface Actions {
    fun open(screen: Screen) {}
    fun add(text: String) {}
    fun takePhoto() {}
    fun pickPhoto() {}
    fun speak() {}
    fun toggle(item: Item) {}
    fun save(item: Item) {}
    fun delete(item: Item) {}
    fun login(email: String, password: String) {}
    fun signup(name: String, email: String, password: String) {}
    fun google() {}
    fun forgot(email: String) {}
    fun setLanguage(code: String) {}
    fun feedback(message: String) {}
    fun logout() {}
    fun deleteAccount() {}
    fun subscribe(offer: Offer) {}
    fun manageSubscription() {}
    fun openPage(page: String) {}
    fun messageShown() {}
    fun draftTaken() {}
}
