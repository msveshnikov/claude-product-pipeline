package __PACKAGE__.data

import android.app.Activity
import android.content.Context
import com.android.billingclient.api.*
import com.android.billingclient.api.BillingClient.BillingResponseCode
import __PACKAGE__.ui.Offer
import kotlinx.coroutines.suspendCancellableCoroutine
import java.text.NumberFormat
import java.util.Currency
import java.util.Locale
import kotlin.coroutines.resume

/** The subscription in Google Play: product "premium" with the base plans "monthly" and "yearly". */
class Billing(context: Context, private val onPurchase: (Result) -> Unit) {
    sealed interface Result {
        data class Bought(val purchases: List<Purchase>) : Result
        data object Cancelled : Result
        data object Failed : Result
    }

    private var details: ProductDetails? = null
    private val client = BillingClient.newBuilder(context)
        .enablePendingPurchases(PendingPurchasesParams.newBuilder().enableOneTimeProducts().build())
        .enableAutoServiceReconnection()
        .setListener { result, purchases ->
            onPurchase(
                when (result.responseCode) {
                    BillingResponseCode.OK -> Result.Bought(purchases.orEmpty())
                    BillingResponseCode.USER_CANCELED -> Result.Cancelled
                    else -> Result.Failed
                }
            )
        }.build()

    private suspend fun connect(): Boolean = client.isReady || suspendCancellableCoroutine { next ->
        client.startConnection(object : BillingClientStateListener {
            override fun onBillingSetupFinished(result: BillingResult) { if (next.isActive) next.resume(result.responseCode == BillingResponseCode.OK) }
            override fun onBillingServiceDisconnected() { if (next.isActive) next.resume(false) }
        })
    }

    /** Empty when Google Play is missing or does not sell the subscription here. */
    suspend fun offers(): List<Offer> {
        if (!connect()) return emptyList()
        val product = QueryProductDetailsParams.Product.newBuilder().setProductId(PRODUCT).setProductType(BillingClient.ProductType.SUBS).build()
        val found = client.queryProductDetails(QueryProductDetailsParams.newBuilder().setProductList(listOf(product)).build())
        details = found.productDetailsList?.firstOrNull()
        return listOf("monthly", "yearly").mapNotNull { id ->
            // The last phase is the regular price; anything before it would be an introductory offer.
            val price = plan(id)?.pricingPhases?.pricingPhaseList?.lastOrNull() ?: return@mapNotNull null
            Offer(id, price.formattedPrice, if (id == "yearly") money(price.priceAmountMicros / 12, price.priceCurrencyCode) else null)
        }
    }

    private fun plan(id: String) = details?.subscriptionOfferDetails?.firstOrNull { it.basePlanId == id && it.offerId == null }

    private fun money(micros: Long, currency: String) =
        NumberFormat.getCurrencyInstance(Locale.getDefault()).apply { this.currency = Currency.getInstance(currency) }.format(micros / 1e6)

    /** Opens the Google Play payment sheet; the answer comes to [onPurchase]. */
    fun buy(activity: Activity, offer: Offer, userId: String): Boolean {
        val product = details ?: return false
        val token = plan(offer.id)?.offerToken ?: return false
        val params = BillingFlowParams.newBuilder().setObfuscatedAccountId(userId).setProductDetailsParamsList(
            listOf(BillingFlowParams.ProductDetailsParams.newBuilder().setProductDetails(product).setOfferToken(token).build())
        ).build()
        return client.launchBillingFlow(activity, params).responseCode == BillingResponseCode.OK
    }

    /** Active subscriptions of this Google account: after a reinstall, or if the first confirmation was lost. */
    suspend fun owned(): List<Purchase> {
        if (!connect()) return emptyList()
        return client.queryPurchasesAsync(QueryPurchasesParams.newBuilder().setProductType(BillingClient.ProductType.SUBS).build()).purchasesList
    }

    /** Google returns the money after three days without this, so it runs only after the server has accepted the purchase. */
    suspend fun acknowledge(purchase: Purchase) {
        if (!purchase.isAcknowledged && connect()) client.acknowledgePurchase(AcknowledgePurchaseParams.newBuilder().setPurchaseToken(purchase.purchaseToken).build())
    }

    fun close() = client.endConnection()

    companion object {
        const val PRODUCT = "premium"
    }
}
