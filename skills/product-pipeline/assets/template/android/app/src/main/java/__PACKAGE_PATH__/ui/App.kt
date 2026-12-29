package __PACKAGE__.ui

import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutVertically
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.delay

@Composable
fun ProductApp(state: UiState, actions: Actions, logo: @Composable (Modifier) -> Unit) = Box(Modifier.fillMaxSize().background(LocalTokens.current.background)) {
    AnimatedContent(if (state.signedIn) state.screen else null, transitionSpec = { (fadeIn() + slideInVertically { it / 12 }) togetherWith fadeOut() }) { screen ->
        when (screen) {
            null -> AuthScreen(state, actions, logo)
            Screen.HOME -> HomeScreen(state, actions)
            Screen.ACCOUNT -> AccountScreen(state, actions)
            Screen.PREMIUM -> PremiumScreen(state, actions)
        }
    }
    // Keeps the last text while it slides away.
    var last by remember { mutableStateOf("") }
    LaunchedEffect(state.message) {
        last = state.message ?: return@LaunchedEffect
        delay(4500)
        actions.messageShown()
    }
    AnimatedVisibility(state.message != null, Modifier.align(Alignment.TopCenter).statusBarsPadding().padding(16.dp), enter = slideInVertically { -it * 2 }, exit = slideOutVertically { -it * 2 }) {
        Surface(shape = MaterialTheme.shapes.medium, color = LocalTokens.current.text, contentColor = LocalTokens.current.background, shadowElevation = 8.dp) {
            Text(state.message ?: last, Modifier.padding(20.dp, 14.dp), style = MaterialTheme.typography.bodyLarge)
        }
    }
}

@Composable
fun AuthScreen(state: UiState, actions: Actions, logo: @Composable (Modifier) -> Unit) = Column(Modifier.fillMaxSize().imePadding().verticalScroll(rememberScrollState())) {
    val s = LocalStrings.current
    var create by rememberSaveable { mutableStateOf(true) }
    var name by rememberSaveable { mutableStateOf("") }
    var email by rememberSaveable { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    val go = { if (create) actions.signup(name.trim(), email.trim(), password) else actions.login(email.trim(), password) }
    Hero {
        logo(Modifier.padding(top = 12.dp).size(76.dp))
        Text(s.tagline, color = OnHero, style = MaterialTheme.typography.displaySmall)
        Text(s.pitch, color = OnHero.copy(alpha = 0.9f), style = MaterialTheme.typography.bodyLarge)
    }
    Column(Modifier.padding(20.dp).navigationBarsPadding(), Arrangement.spacedBy(12.dp), Alignment.CenterHorizontally) {
        if (state.config.googleClientId != null) {
            OutlinedButton(actions::google, Modifier.fillMaxWidth().heightIn(min = 56.dp), !state.working) { Text(s.google, style = MaterialTheme.typography.labelLarge) }
            Text(s.or, color = LocalTokens.current.muted)
        }
        if (create) Field(name, { name = it }, s.name)
        Field(email, { email = it }, s.email, keyboard = KeyboardType.Email)
        Field(password, { password = it }, s.password, keyboard = KeyboardType.Password, done = go)
        BigButton(if (create) s.signUp else s.signIn, enabled = !state.working && email.isNotBlank() && password.isNotEmpty(), onClick = go)
        if (!create && state.config.mail) TextLink(s.forgot) { actions.forgot(email.trim()) }
        TextLink(if (create) s.toSignIn else s.toSignUp) { create = !create }
        Row {
            TextLink(s.privacy, color = LocalTokens.current.muted) { actions.openPage("privacy") }
            TextLink(s.terms, color = LocalTokens.current.muted) { actions.openPage("terms") }
        }
    }
}

@Composable
fun AccountScreen(state: UiState, actions: Actions) = Column(Modifier.fillMaxSize().imePadding().verticalScroll(rememberScrollState())) {
    val s = LocalStrings.current
    val user = state.user
    var message by rememberSaveable { mutableStateOf("") }
    var deleting by remember { mutableStateOf(false) }
    Hero {
        TopLine(s.account) { actions.open(Screen.HOME) }
        if (user != null) Text(user.email, color = OnHero.copy(alpha = 0.9f), style = MaterialTheme.typography.bodyLarge)
    }
    Column(Modifier.padding(16.dp).navigationBarsPadding(), Arrangement.spacedBy(12.dp)) {
        if (user != null) Surface({ actions.open(Screen.PREMIUM) }, shape = MaterialTheme.shapes.large, color = LocalTokens.current.primarySoft, contentColor = LocalTokens.current.onPrimarySoft) {
            Row(Modifier.fillMaxWidth().padding(18.dp), Arrangement.spacedBy(14.dp), Alignment.CenterVertically) {
                Emoji("💎", color = LocalTokens.current.card)
                Column {
                    Text(planName(user.access), style = MaterialTheme.typography.titleMedium)
                    if (state.config.ai) Text(s.left.fill("n" to user.access.left), style = MaterialTheme.typography.bodyMedium)
                }
            }
        }
        Panel {
            Text(s.language, style = MaterialTheme.typography.titleMedium)
            @OptIn(ExperimentalLayoutApi::class)
            FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                for ((code, name) in LANGUAGES) FilterChip(code == state.language, { actions.setLanguage(code) }, { Text(name) })
            }
        }
        Panel {
            Field(message, { message = it }, s.feedback, lines = 3)
            BigButton(s.send, enabled = message.isNotBlank()) { actions.feedback(message.trim()); message = "" }
        }
        Column(Modifier.fillMaxWidth(), horizontalAlignment = Alignment.CenterHorizontally) {
            TextLink(s.signOut, onClick = actions::logout)
            TextLink(s.deleteAccount, color = MaterialTheme.colorScheme.error) { deleting = true }
            Row {
                TextLink(s.privacy, color = LocalTokens.current.muted) { actions.openPage("privacy") }
                TextLink(s.terms, color = LocalTokens.current.muted) { actions.openPage("terms") }
            }
        }
    }
    if (deleting) AlertDialog(
        { deleting = false },
        confirmButton = { TextLink(s.delete, color = MaterialTheme.colorScheme.error) { deleting = false; actions.deleteAccount() } },
        dismissButton = { TextLink(s.cancel) { deleting = false } },
        title = { Text(s.deleteAccount) }, text = { Text(s.deleteAccountText) },
    )
}

@Composable
private fun planName(access: Access) = LocalStrings.current.let {
    when (access.plan) {
        "premium" -> it.planPremium
        "trial" -> it.trialLeft.fill("n" to access.trialDays)
        else -> it.planFree
    }
}

@Composable
fun PremiumScreen(state: UiState, actions: Actions) = Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState())) {
    val s = LocalStrings.current
    val access = state.user?.access ?: Access()
    var chosen by rememberSaveable { mutableStateOf("yearly") }
    Hero {
        TopLine(s.planPremium) { actions.open(Screen.HOME) }
        Text("💎", style = MaterialTheme.typography.displaySmall)
        Text(s.premiumTitle, color = OnHero, style = MaterialTheme.typography.displaySmall)
        Text(s.premiumText.fill("full" to state.config.fullLimit, "free" to state.config.freeLimit), color = OnHero.copy(alpha = 0.92f), style = MaterialTheme.typography.bodyLarge)
    }
    Column(Modifier.padding(20.dp).navigationBarsPadding(), Arrangement.spacedBy(14.dp), Alignment.CenterHorizontally) {
        if (access.plan != "free") Text(planName(access), style = MaterialTheme.typography.titleMedium)
        when {
            access.plan == "premium" -> if (access.source == "google") BigButton(s.manage, onClick = actions::manageSubscription)
            state.offers.isEmpty() -> Text(s.noPayments, color = LocalTokens.current.muted)
            else -> {
                Row(Modifier.fillMaxWidth().height(IntrinsicSize.Min), Arrangement.spacedBy(12.dp)) {
                    for (offer in state.offers.sortedByDescending { it.id }) {
                        val on = offer.id == chosen
                        Surface(
                            { chosen = offer.id }, Modifier.weight(1f).fillMaxHeight(), shape = MaterialTheme.shapes.large,
                            color = if (on) LocalTokens.current.primarySoft else LocalTokens.current.card, contentColor = if (on) LocalTokens.current.onPrimarySoft else LocalTokens.current.text,
                            border = androidx.compose.foundation.BorderStroke(2.dp, if (on) LocalTokens.current.primary else LocalTokens.current.line),
                        ) {
                            Column(Modifier.padding(16.dp), Arrangement.spacedBy(4.dp), Alignment.CenterHorizontally) {
                                Text(if (offer.id == "yearly") s.yearly else s.monthly, style = MaterialTheme.typography.bodyMedium)
                                Text(offer.price, style = MaterialTheme.typography.titleLarge, textAlign = TextAlign.Center)
                                offer.perMonth?.let { Text(s.perMonth.fill("price" to it), style = MaterialTheme.typography.bodySmall, textAlign = TextAlign.Center) }
                            }
                        }
                    }
                }
                BigButton(s.subscribe) { (state.offers.find { it.id == chosen } ?: state.offers.first()).let(actions::subscribe) }
                Text(s.renews, color = LocalTokens.current.muted, style = MaterialTheme.typography.bodySmall, textAlign = TextAlign.Center)
            }
        }
    }
}
