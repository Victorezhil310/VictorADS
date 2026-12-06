package com.victorezhil.victorads;

import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.util.Log;

import androidx.activity.result.ActivityResult;
import androidx.annotation.NonNull;

import com.android.billingclient.api.AcknowledgePurchaseParams;
import com.android.billingclient.api.BillingClient;
import com.android.billingclient.api.BillingClientStateListener;
import com.android.billingclient.api.BillingFlowParams;
import com.android.billingclient.api.BillingResult;
import com.android.billingclient.api.ProductDetails;
import com.android.billingclient.api.Purchase;
import com.android.billingclient.api.PurchasesUpdatedListener;
import com.android.billingclient.api.QueryProductDetailsParams;
import com.android.billingclient.api.QueryPurchasesParams;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

@CapacitorPlugin(name = "VictorPayments")
public class VictorPaymentsPlugin extends Plugin implements PurchasesUpdatedListener {
    private static final String TAG = "VictorPayments";
    private BillingClient billingClient;
    private PluginCall pendingBillingCall;

    @Override
    public void load() {
        super.load();
        billingClient = BillingClient.newBuilder(getContext())
            .setListener(this)
            .enablePendingPurchases()
            .build();
    }

    private void ensureBillingConnected(Runnable onReady, PluginCall failCall) {
        if (billingClient.isReady()) {
            onReady.run();
            return;
        }
        billingClient.startConnection(new BillingClientStateListener() {
            @Override
            public void onBillingSetupFinished(@NonNull BillingResult billingResult) {
                if (billingResult.getResponseCode() == BillingClient.BillingResponseCode.OK) {
                    onReady.run();
                } else if (failCall != null) {
                    failCall.reject("Google Play Billing unavailable: " + billingResult.getDebugMessage());
                }
            }

            @Override
            public void onBillingServiceDisconnected() {
                Log.w(TAG, "Billing service disconnected");
            }
        });
    }

    private boolean isPackageInstalled(String packageName) {
        try {
            getContext().getPackageManager().getPackageInfo(packageName, 0);
            return true;
        } catch (PackageManager.NameNotFoundException e) {
            return false;
        }
    }

    @PluginMethod
    public void getAvailablePaymentApps(PluginCall call) {
        JSObject res = new JSObject();
        res.put("googlePay", isPackageInstalled("com.google.android.apps.nbu.paisa.user"));
        res.put("phonePe", isPackageInstalled("com.phonepe.app"));
        res.put("paytm", isPackageInstalled("net.one97.paytm"));
        res.put("bhim", isPackageInstalled("in.org.npci.upiapp"));
        res.put("playBillingReady", billingClient != null && billingClient.isReady());
        call.resolve(res);
    }

    @PluginMethod
    public void launchUpiApp(PluginCall call) {
        String app = call.getString("app", "upi");
        String vpa = call.getString("vpa", "");
        String name = call.getString("payeeName", "VictorADS");
        String amount = call.getString("amount", "0");
        String note = call.getString("note", "VictorADS Payment");
        String txnRef = call.getString("txnRef", "VADS" + System.currentTimeMillis());

        if (vpa == null || vpa.trim().isEmpty()) {
            call.reject("Payee VPA is required");
            return;
        }

        Uri.Builder uriBuilder = new Uri.Builder()
            .scheme("upi")
            .authority("pay")
            .appendQueryParameter("pa", vpa)
            .appendQueryParameter("pn", name)
            .appendQueryParameter("tr", txnRef)
            .appendQueryParameter("tn", note)
            .appendQueryParameter("am", amount)
            .appendQueryParameter("cu", "INR");

        Intent intent = new Intent(Intent.ACTION_VIEW, uriBuilder.build());
        if ("google_pay".equals(app)) {
            intent.setPackage("com.google.android.apps.nbu.paisa.user");
        } else if ("phonepe".equals(app)) {
            intent.setPackage("com.phonepe.app");
        } else if ("paytm".equals(app)) {
            intent.setPackage("net.one97.paytm");
        }

        if (intent.resolveActivity(getContext().getPackageManager()) == null) {
            // Fall back to generic UPI chooser if the targeted app is not installed
            intent = new Intent(Intent.ACTION_VIEW, uriBuilder.build());
            if (intent.resolveActivity(getContext().getPackageManager()) == null) {
                call.reject("No UPI payment app found on this device.");
                return;
            }
        }

        startActivityForResult(call, intent, "handleUpiResult");
    }

    @ActivityCallback
    private void handleUpiResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        Intent data = result.getData();
        String response = data != null ? data.getStringExtra("response") : "";
        JSObject res = new JSObject();
        res.put("resultCode", result.getResultCode());
        res.put("rawResponse", response != null ? response : "");
        res.put("canceled", result.getResultCode() == Activity.RESULT_CANCELED);
        call.resolve(res);
    }

    @PluginMethod
    public void launchSubscriptionBilling(PluginCall call) {
        String productId = call.getString("productId", "");
        String offerToken = call.getString("offerToken", "");
        if (productId == null || productId.isEmpty()) {
            call.reject("Google Play productId is required");
            return;
        }

        Activity activity = getActivity();
        if (activity == null) {
            call.reject("Activity unavailable");
            return;
        }

        ensureBillingConnected(() -> {
            List<QueryProductDetailsParams.Product> productList = Collections.singletonList(
                QueryProductDetailsParams.Product.newBuilder()
                    .setProductId(productId)
                    .setProductType(BillingClient.ProductType.SUBS)
                    .build()
            );

            QueryProductDetailsParams params = QueryProductDetailsParams.newBuilder()
                .setProductList(productList)
                .build();

            billingClient.queryProductDetailsAsync(params, (billingResult, productDetailsList) -> {
                if (billingResult.getResponseCode() != BillingClient.BillingResponseCode.OK || productDetailsList.isEmpty()) {
                    call.reject("Subscription product not found on Google Play Console (" + productId + "): " + billingResult.getDebugMessage());
                    return;
                }

                ProductDetails productDetails = productDetailsList.get(0);
                List<ProductDetails.SubscriptionOfferDetails> offers = productDetails.getSubscriptionOfferDetails();
                if (offers == null || offers.isEmpty()) {
                    call.reject("No active subscription offer found for " + productId);
                    return;
                }

                String selectedToken = offerToken != null && !offerToken.isEmpty()
                    ? offerToken
                    : offers.get(0).getOfferToken();

                BillingFlowParams.ProductDetailsParams productDetailsParams =
                    BillingFlowParams.ProductDetailsParams.newBuilder()
                        .setProductDetails(productDetails)
                        .setOfferToken(selectedToken)
                        .build();

                BillingFlowParams flowParams = BillingFlowParams.newBuilder()
                    .setProductDetailsParamsList(Collections.singletonList(productDetailsParams))
                    .build();

                pendingBillingCall = call;
                activity.runOnUiThread(() -> billingClient.launchBillingFlow(activity, flowParams));
            });
        }, call);
    }

    @PluginMethod
    public void queryActiveSubscriptions(PluginCall call) {
        ensureBillingConnected(() -> {
            QueryPurchasesParams params = QueryPurchasesParams.newBuilder()
                .setProductType(BillingClient.ProductType.SUBS)
                .build();
            billingClient.queryPurchasesAsync(params, (billingResult, purchases) -> {
                if (billingResult.getResponseCode() != BillingClient.BillingResponseCode.OK) {
                    call.reject("Failed to query Google Play purchases: " + billingResult.getDebugMessage());
                    return;
                }
                JSArray list = new JSArray();
                for (Purchase p : purchases) {
                    JSObject item = new JSObject();
                    item.put("orderId", p.getOrderId());
                    item.put("purchaseToken", p.getPurchaseToken());
                    item.put("purchaseState", p.getPurchaseState());
                    item.put("isAutoRenewing", p.isAutoRenewing());
                    item.put("isAcknowledged", p.isAcknowledged());
                    item.put("products", new JSArray(p.getProducts()));
                    list.put(item);
                }
                JSObject res = new JSObject();
                res.put("purchases", list);
                call.resolve(res);
            });
        }, call);
    }

    @Override
    public void onPurchasesUpdated(@NonNull BillingResult billingResult, List<Purchase> purchases) {
        if (pendingBillingCall == null) return;
        PluginCall call = pendingBillingCall;
        pendingBillingCall = null;

        if (billingResult.getResponseCode() == BillingClient.BillingResponseCode.OK && purchases != null && !purchases.isEmpty()) {
            Purchase p = purchases.get(0);
            if (p.getPurchaseState() == Purchase.PurchaseState.PURCHASED && !p.isAcknowledged()) {
                AcknowledgePurchaseParams ackParams = AcknowledgePurchaseParams.newBuilder()
                    .setPurchaseToken(p.getPurchaseToken())
                    .build();
                billingClient.acknowledgePurchase(ackParams, ackResult -> Log.i(TAG, "Acknowledged: " + ackResult.getResponseCode()));
            }
            JSObject res = new JSObject();
            res.put("success", true);
            res.put("orderId", p.getOrderId());
            res.put("purchaseToken", p.getPurchaseToken());
            res.put("isAutoRenewing", p.isAutoRenewing());
            res.put("products", new JSArray(p.getProducts()));
            call.resolve(res);
        } else if (billingResult.getResponseCode() == BillingClient.BillingResponseCode.USER_CANCELED) {
            call.reject("Purchase canceled by user");
        } else {
            call.reject("Google Play Billing failed: " + billingResult.getDebugMessage());
        }
    }
}
