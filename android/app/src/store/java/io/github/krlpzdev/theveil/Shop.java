package io.github.krlpzdev.theveil;

import android.content.Context;
import android.content.SharedPreferences;
import android.net.ConnectivityManager;
import android.net.NetworkCapabilities;
import com.android.billingclient.api.AcknowledgePurchaseParams;
import com.android.billingclient.api.BillingClient;
import com.android.billingclient.api.BillingClient.BillingResponseCode;
import com.android.billingclient.api.BillingClient.ProductType;
import com.android.billingclient.api.BillingClientStateListener;
import com.android.billingclient.api.BillingFlowParams;
import com.android.billingclient.api.BillingResult;
import com.android.billingclient.api.PendingPurchasesParams;
import com.android.billingclient.api.ProductDetails;
import com.android.billingclient.api.Purchase;
import com.android.billingclient.api.QueryProductDetailsParams;
import com.android.billingclient.api.QueryPurchasesParams;
import java.text.NumberFormat;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Currency;
import java.util.List;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * The whole game, sold once by Google Play (src/game/shop.js says what it opens). What Google has answered last is kept on the phone: whoever has bought it plays without a network too.
 * It is only taken away when Google says so and the phone is really on the network: an answer out of an empty cache is not one.
 * Everything here happens on the main thread.
 */
final class Shop {
    interface Tells { void says(String json); }
    static final boolean ONLINE = true;
    /** The name of what is sold, as it has to be written in the Play Console. */
    private static final String WHOLE = "full_game", KEY = "whole";

    private final Veil at;
    private final Tells page;
    private final SharedPreferences kept;
    private final BillingClient google;
    private final List<Runnable> later = new ArrayList<>();
    private ProductDetails sold;
    private ProductDetails.OneTimePurchaseOfferDetails offer;
    private boolean joining;

    Shop(Veil at, Tells page) {
        this.at = at; this.page = page; kept = at.getSharedPreferences("shop", Context.MODE_PRIVATE);
        google = BillingClient.newBuilder(at).setListener((r, l) -> main(() -> bought(r, l)))
            .enablePendingPurchases(PendingPurchasesParams.newBuilder().enableOneTimeProducts().build()).enableAutoServiceReconnection().build();
    }

    boolean owns() { return kept.getBoolean(KEY, false); }

    /** What it costs. */
    void shops() { joined(() -> price(null), null); }

    /** What he owns, each time the game comes back to the front: he may have paid somewhere else meanwhile, or been given his money back. */
    void looks() { joined(() -> { asks(null); if (sold == null) price(null); }, null); }

    void restores() { joined(() -> asks("none"), "lost"); }

    void buys() { joined(() -> { if (sold == null) price(this::pays); else pays(); }, "lost"); }

    void ends() { google.endConnection(); }

    private void main(Runnable r) { at.runOnUiThread(() -> { if (!at.isDestroyed()) r.run(); }); }

    /** lost: what the page is told when Google cannot be reached, if it waits for something. */
    private void joined(Runnable then, String lost) {
        if (google.isReady()) { then.run(); return; }
        later.add(() -> { if (google.isReady()) then.run(); else if (lost != null) tells(lost); });
        if (joining) return;
        joining = true;
        google.startConnection(new BillingClientStateListener() {
            @Override public void onBillingSetupFinished(BillingResult r) { main(Shop.this::settles); }
            @Override public void onBillingServiceDisconnected() { main(Shop.this::settles); }
        });
    }

    private void settles() { joining = false; List<Runnable> all = new ArrayList<>(later); later.clear(); for (Runnable r : all) r.run(); }

    private void price(Runnable then) {
        QueryProductDetailsParams.Product p = QueryProductDetailsParams.Product.newBuilder().setProductId(WHOLE).setProductType(ProductType.INAPP).build();
        google.queryProductDetailsAsync(QueryProductDetailsParams.newBuilder().setProductList(Collections.singletonList(p)).build(), (r, l) -> main(() -> {
            List<ProductDetails> all = l.getProductDetailsList();
            if (r.getResponseCode() == BillingResponseCode.OK && !all.isEmpty()) { sold = all.get(0); offer = best(sold); tells(null); }
            if (then != null) { if (sold != null && offer != null) then.run(); else tells("lost"); }
        }));
    }

    /** The cheapest he can have today: the one of the first weeks, as long as it lasts. */
    private static ProductDetails.OneTimePurchaseOfferDetails best(ProductDetails d) {
        ProductDetails.OneTimePurchaseOfferDetails least = d.getOneTimePurchaseOfferDetails();
        List<ProductDetails.OneTimePurchaseOfferDetails> all = d.getOneTimePurchaseOfferDetailsList();
        if (all != null) for (ProductDetails.OneTimePurchaseOfferDetails o : all)
            if (o.getRentalDetails() == null && o.getPreorderDetails() == null && (least == null || o.getPriceAmountMicros() < least.getPriceAmountMicros())) least = o;
        return least;
    }

    private void pays() {
        BillingFlowParams.ProductDetailsParams.Builder p = BillingFlowParams.ProductDetailsParams.newBuilder().setProductDetails(sold);
        if (offer.getOfferToken() != null) p.setOfferToken(offer.getOfferToken());
        BillingResult r = google.launchBillingFlow(at, BillingFlowParams.newBuilder().setProductDetailsParamsList(Collections.singletonList(p.build())).build());
        sold = null;          // what Google says of a price only holds for one sale: the next one asks again
        if (r.getResponseCode() == BillingResponseCode.ITEM_ALREADY_OWNED) asks("none");
        else if (r.getResponseCode() != BillingResponseCode.OK) tells("lost");
    }

    private void bought(BillingResult r, List<Purchase> l) {
        int code = r.getResponseCode();
        if (code == BillingResponseCode.OK && l != null) { String how = takes(l); tells(how == null ? "closed" : how); }
        else if (code == BillingResponseCode.ITEM_ALREADY_OWNED) asks("none");
        else tells(code == BillingResponseCode.USER_CANCELED ? "closed" : "lost");
    }

    /** none: what the page is told when this account has bought nothing, if it waits for an answer. */
    private void asks(String none) {
        google.queryPurchasesAsync(QueryPurchasesParams.newBuilder().setProductType(ProductType.INAPP).build(), (r, l) -> main(() -> {
            if (r.getResponseCode() != BillingResponseCode.OK) { if (none != null) tells("lost"); return; }
            String how = takes(l);
            if (!"bought".equals(how) && owns() && online()) kept.edit().putBoolean(KEY, false).apply();
            if (none != null) tells(how == null ? none : how); else tells(null);
        }));
    }

    /** 'bought', 'pending', or null: it is not among them. A purchase that nobody has confirmed within three days is given back by Google, so it is confirmed here, and again the next time if that could not be done. */
    private String takes(List<Purchase> all) {
        String how = null;
        for (Purchase p : all) {
            if (!p.getProducts().contains(WHOLE)) continue;
            if (p.getPurchaseState() == Purchase.PurchaseState.PURCHASED) {
                how = "bought"; kept.edit().putBoolean(KEY, true).apply();
                if (!p.isAcknowledged()) google.acknowledgePurchase(AcknowledgePurchaseParams.newBuilder().setPurchaseToken(p.getPurchaseToken()).build(), r -> { });
            } else if (how == null && p.getPurchaseState() == Purchase.PurchaseState.PENDING) how = "pending";
        }
        return how;
    }

    private boolean online() {
        ConnectivityManager c = at.getSystemService(ConnectivityManager.class);
        NetworkCapabilities n = c == null ? null : c.getNetworkCapabilities(c.getActiveNetwork());
        return n != null && n.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED);
    }

    private void tells(String what) {
        try {
            JSONObject o = new JSONObject().put("has", owns());
            if (offer != null) { o.put("price", offer.getFormattedPrice()); String full = full(offer); o.put("full", full == null ? JSONObject.NULL : full); }
            if (what != null) o.put("what", what);
            page.says(o.toString());
        } catch (JSONException e) { /* there is nothing in it that cannot be written */ }
    }

    /** What it costs when nothing is taken off, written the way the phone writes money. null: nothing is taken off. */
    private static String full(ProductDetails.OneTimePurchaseOfferDetails o) {
        Long f = o.getFullPriceMicros(); if (f == null || f <= o.getPriceAmountMicros()) return null;
        NumberFormat n = NumberFormat.getCurrencyInstance(); n.setCurrency(Currency.getInstance(o.getPriceCurrencyCode())); return n.format(f / 1e6);
    }
}
