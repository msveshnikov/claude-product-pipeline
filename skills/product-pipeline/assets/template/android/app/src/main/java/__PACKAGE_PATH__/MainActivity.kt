package __PACKAGE__

import android.content.ActivityNotFoundException
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.speech.RecognizerIntent
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts.PickVisualMedia
import androidx.activity.result.contract.ActivityResultContracts.StartActivityForResult
import androidx.activity.result.contract.ActivityResultContracts.TakePicture
import androidx.activity.viewModels
import androidx.compose.foundation.Image
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.ExperimentalTextApi
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontVariation
import androidx.compose.ui.text.font.FontWeight
import androidx.core.content.FileProvider
import androidx.core.content.IntentCompat
import androidx.credentials.CredentialManager
import androidx.credentials.GetCredentialRequest
import androidx.credentials.exceptions.GetCredentialCancellationException
import androidx.lifecycle.lifecycleScope
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential
import __PACKAGE__.data.Billing
import __PACKAGE__.ui.*
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.launch
import java.io.File

@OptIn(ExperimentalTextApi::class)
private fun family(font: Int, vararg weights: Int) = FontFamily(weights.map {
    Font(font, FontWeight(it), variationSettings = FontVariation.Settings(FontVariation.weight(it)))
})

private val FONTS = Fonts(family(R.font.unbounded, 600, 700), family(R.font.onest, 400, 600, 700))

class MainActivity : ComponentActivity() {
    private val model: MainViewModel by viewModels()
    private val strings get() = Strings(model.state.value.language)

    // A fixed file, so the result survives the process being killed while the camera is open.
    private val photo: Uri by lazy {
        val file = File(cacheDir, "photos/shot.jpg").apply { parentFile?.mkdirs() }
        FileProvider.getUriForFile(this, "$packageName.files", file)
    }
    private val camera = registerForActivityResult(TakePicture()) { taken -> if (taken) model.add(photo = photo) }
    private val gallery = registerForActivityResult(PickVisualMedia()) { uri -> uri?.let { model.add(photo = it) } }
    private val speech = registerForActivityResult(StartActivityForResult()) { result ->
        result.data?.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS)?.firstOrNull()?.takeIf { it.isNotBlank() }?.let { model.add(it) }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        // Every screen starts with the dark hero, so the status bar icons are always light.
        enableEdgeToEdge(statusBarStyle = SystemBarStyle.dark(android.graphics.Color.TRANSPARENT))
        super.onCreate(savedInstanceState)
        if (savedInstanceState == null) takeShared(intent)
        setContent {
            val state by model.state.collectAsState()
            BackHandler(state.signedIn && state.screen != Screen.HOME) { model.open(Screen.HOME) }
            AppTheme(state.language, FONTS) {
                ProductApp(state, actions) { modifier -> Image(painterResource(R.drawable.logo), null, modifier) }
            }
        }
    }

    override fun onStart() {
        super.onStart()
        model.resume()
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        takeShared(intent)
    }

    /** "Share" from another app. */
    private fun takeShared(intent: Intent) {
        if (intent.action != Intent.ACTION_SEND || !model.state.value.signedIn) return
        val picture = IntentCompat.getParcelableExtra(intent, Intent.EXTRA_STREAM, Uri::class.java)
        val text = intent.getStringExtra(Intent.EXTRA_TEXT).orEmpty().take(4000)
        // Only addresses of other apps: a "file:" address could point into our own private files.
        if (picture?.scheme == "content" && picture.authority != "$packageName.files") model.add(text, picture) else if (text.isNotBlank()) model.add(text)
    }

    private fun open(url: String) = try {
        startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
    } catch (e: ActivityNotFoundException) {
        model.say(url)
    }

    private fun googleSignIn() {
        val client = model.state.value.config.googleClientId ?: return
        lifecycleScope.launch {
            try {
                val request = GetCredentialRequest.Builder().addCredentialOption(GetSignInWithGoogleOption.Builder(client).build()).build()
                val credential = CredentialManager.create(this@MainActivity).getCredential(this@MainActivity, request).credential
                model.google(GoogleIdTokenCredential.createFrom(credential.data).idToken)
            } catch (e: CancellationException) {
                throw e
            } catch (e: GetCredentialCancellationException) {
                // The user closed the dialog.
            } catch (e: Exception) {
                // Most often: no Android OAuth client for the SHA-1 of the key this build is signed with.
                android.util.Log.w("Google", "Sign-in failed", e)
                model.say(strings.errGoogle)
            }
        }
    }

    private val actions = object : Actions {
        override fun open(screen: Screen) = model.open(screen)
        override fun add(text: String) = model.add(text)
        override fun takePhoto() = try {
            camera.launch(photo)
        } catch (e: ActivityNotFoundException) {
            model.say(strings.errFailed)
        }
        override fun pickPhoto() = gallery.launch(PickVisualMediaRequest(PickVisualMedia.ImageOnly))
        override fun speak() = try {
            speech.launch(
                Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
                    .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                    .putExtra(RecognizerIntent.EXTRA_LANGUAGE, model.state.value.language)
                    .putExtra(RecognizerIntent.EXTRA_PROMPT, strings.smartHint)
            )
        } catch (e: ActivityNotFoundException) {
            model.say(strings.errFailed)
        }
        override fun toggle(item: Item) = model.save(item.copy(done = !item.done))
        override fun save(item: Item) = model.save(item)
        override fun delete(item: Item) = model.delete(item)
        override fun login(email: String, password: String) = model.login(email, password)
        override fun signup(name: String, email: String, password: String) = model.signup(name, email, password)
        override fun google() = googleSignIn()
        override fun forgot(email: String) = model.forgot(email)
        override fun setLanguage(code: String) = model.setLanguage(code)
        override fun feedback(message: String) = model.feedback(message)
        override fun logout() = model.logout()
        override fun deleteAccount() = model.deleteAccount()
        override fun subscribe(offer: Offer) = model.subscribe(this@MainActivity, offer)
        override fun manageSubscription() = open("https://play.google.com/store/account/subscriptions?sku=${Billing.PRODUCT}&package=$packageName")
        override fun openPage(page: String) = open("${BuildConfig.API_URL}/$page")
        override fun messageShown() { model.messageShown() }
        override fun draftTaken() { model.draftTaken() }
    }
}
