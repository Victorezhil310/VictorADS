package com.victorezhil.victorads;

import android.app.Activity;
import android.content.Context;
import android.util.DisplayMetrics;
import android.util.Log;
import android.view.Gravity;
import android.view.ViewGroup;
import android.widget.FrameLayout;

import androidx.annotation.NonNull;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.gms.ads.AdError;
import com.google.android.gms.ads.AdListener;
import com.google.android.gms.ads.AdRequest;
import com.google.android.gms.ads.AdSize;
import com.google.android.gms.ads.AdView;
import com.google.android.gms.ads.FullScreenContentCallback;
import com.google.android.gms.ads.LoadAdError;
import com.google.android.gms.ads.MobileAds;
import com.google.android.gms.ads.RequestConfiguration;
import com.google.android.gms.ads.ResponseInfo;
import com.google.android.gms.ads.appopen.AppOpenAd;
import com.google.android.gms.ads.initialization.AdapterStatus;
import com.google.android.gms.ads.interstitial.InterstitialAd;
import com.google.android.gms.ads.interstitial.InterstitialAdLoadCallback;
import com.google.android.gms.ads.rewarded.RewardedAd;
import com.google.android.gms.ads.rewarded.RewardedAdLoadCallback;
import com.google.android.gms.ads.rewardedinterstitial.RewardedInterstitialAd;
import com.google.android.gms.ads.rewardedinterstitial.RewardedInterstitialAdLoadCallback;

import org.json.JSONException;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Map;

@CapacitorPlugin(name = "VictorAdMob")
public class VictorAdMobPlugin extends Plugin {
    private static final String TAG = "VictorAdMob";
    private final List<String> configuredTestDeviceIds = new ArrayList<>();
    private boolean initialized = false;
    private String lastMediationAdapterClassName = "";
    private JSObject lastAdapterStatuses = new JSObject();
    private AdView activeBannerView = null;

    @Override
    public void load() {
        super.load();
        initializeMobileAds(Collections.emptyList());
    }

    private void initializeMobileAds(List<String> testDeviceIds) {
        Context context = getContext();
        // Caution: Only apply test device IDs in DEBUG builds; release builds must not ship test device IDs.
        if (BuildConfig.DEBUG && testDeviceIds != null && !testDeviceIds.isEmpty()) {
            RequestConfiguration configuration = new RequestConfiguration.Builder()
                .setTestDeviceIds(testDeviceIds)
                .build();
            MobileAds.setRequestConfiguration(configuration);
        } else if (!BuildConfig.DEBUG) {
            RequestConfiguration releaseConfig = new RequestConfiguration.Builder()
                .setTestDeviceIds(Collections.emptyList())
                .build();
            MobileAds.setRequestConfiguration(releaseConfig);
        }

        MobileAds.initialize(context, initializationStatus -> {
            initialized = true;
            JSObject statuses = new JSObject();
            Map<String, AdapterStatus> statusMap = initializationStatus.getAdapterStatusMap();
            for (String adapterClass : statusMap.keySet()) {
                AdapterStatus status = statusMap.get(adapterClass);
                if (status != null) {
                    JSObject item = new JSObject();
                    item.put("state", status.getInitializationState().name());
                    item.put("description", status.getDescription());
                    item.put("latency", status.getLatency());
                    statuses.put(adapterClass, item);
                }
            }
            lastAdapterStatuses = statuses;
            Log.i(TAG, "MobileAds initialized. SDK=" + MobileAds.getVersion() + " Debug=" + BuildConfig.DEBUG);
        });
    }

    private AdRequest buildAdRequest() {
        return new AdRequest.Builder().build();
    }

    private void recordResponseInfo(ResponseInfo responseInfo, AdRequest request) {
        if (responseInfo != null && responseInfo.getMediationAdapterClassName() != null) {
            lastMediationAdapterClassName = responseInfo.getMediationAdapterClassName();
        }
        Log.i(TAG, "Ad loaded. MediationAdapter=" + lastMediationAdapterClassName
            + " isTestDevice=" + request.isTestDevice(getContext()));
    }

    @PluginMethod
    public void setTestDeviceIds(PluginCall call) {
        if (!BuildConfig.DEBUG) {
            JSObject res = new JSObject();
            res.put("applied", false);
            res.put("reason", "Test device IDs are disabled in release builds.");
            call.resolve(res);
            return;
        }

        JSArray idsArray = call.getArray("testDeviceIds", new JSArray());
        List<String> ids = new ArrayList<>();
        for (int i = 0; i < idsArray.length(); i++) {
            try {
                String id = idsArray.getString(i);
                if (id != null && !id.trim().isEmpty()) {
                    ids.add(id.trim());
                }
            } catch (JSONException ignored) {
            }
        }

        configuredTestDeviceIds.clear();
        configuredTestDeviceIds.addAll(ids);

        RequestConfiguration configuration = new RequestConfiguration.Builder()
            .setTestDeviceIds(configuredTestDeviceIds)
            .build();
        MobileAds.setRequestConfiguration(configuration);

        AdRequest probeRequest = buildAdRequest();
        JSObject res = new JSObject();
        res.put("applied", true);
        res.put("isTestDevice", probeRequest.isTestDevice(getContext()));
        res.put("testDeviceIds", new JSArray(configuredTestDeviceIds));
        call.resolve(res);
    }

    @PluginMethod
    public void getDiagnostics(PluginCall call) {
        AdRequest probeRequest = buildAdRequest();
        JSObject res = new JSObject();
        res.put("initialized", initialized);
        res.put("isDebugBuild", BuildConfig.DEBUG);
        res.put("sdkVersion", MobileAds.getVersion().toString());
        res.put("isTestDevice", probeRequest.isTestDevice(getContext()));
        res.put("testDeviceIds", BuildConfig.DEBUG ? new JSArray(configuredTestDeviceIds) : new JSArray());
        res.put("lastMediationAdapterClassName", lastMediationAdapterClassName);
        res.put("adapterStatuses", lastAdapterStatuses);
        call.resolve(res);
    }

    @PluginMethod
    public void showAppOpenAd(PluginCall call) {
        String unitId = call.getString("unitId", "ca-app-pub-3940256099942544/9257395921");
        Activity activity = getActivity();
        if (activity == null) {
            call.reject("Activity unavailable");
            return;
        }

        activity.runOnUiThread(() -> {
            AdRequest request = buildAdRequest();
            AppOpenAd.load(activity, unitId, request, new AppOpenAd.AppOpenAdLoadCallback() {
                @Override
                public void onAdLoaded(@NonNull AppOpenAd ad) {
                    recordResponseInfo(ad.getResponseInfo(), request);
                    String adapter = ad.getResponseInfo() != null ? ad.getResponseInfo().getMediationAdapterClassName() : "";
                    ad.setFullScreenContentCallback(new FullScreenContentCallback() {
                        @Override
                        public void onAdDismissedFullScreenContent() {
                            JSObject res = new JSObject();
                            res.put("completed", true);
                            res.put("mediationAdapterClassName", adapter);
                            res.put("isTestDevice", request.isTestDevice(activity));
                            call.resolve(res);
                        }

                        @Override
                        public void onAdFailedToShowFullScreenContent(@NonNull AdError adError) {
                            call.reject("Failed to show App Open Ad: " + adError.getMessage());
                        }
                    });
                    ad.show(activity);
                }

                @Override
                public void onAdFailedToLoad(@NonNull LoadAdError loadAdError) {
                    call.reject("Failed to load App Open Ad: " + loadAdError.getMessage());
                }
            });
        });
    }

    @PluginMethod
    public void showInterstitialAd(PluginCall call) {
        String unitId = call.getString("unitId", "ca-app-pub-3286584236618316/1855684636");
        Activity activity = getActivity();
        if (activity == null) {
            call.reject("Activity unavailable");
            return;
        }

        activity.runOnUiThread(() -> {
            AdRequest request = buildAdRequest();
            InterstitialAd.load(activity, unitId, request, new InterstitialAdLoadCallback() {
                @Override
                public void onAdLoaded(@NonNull InterstitialAd interstitialAd) {
                    recordResponseInfo(interstitialAd.getResponseInfo(), request);
                    String adapter = interstitialAd.getResponseInfo() != null ? interstitialAd.getResponseInfo().getMediationAdapterClassName() : "";
                    interstitialAd.setFullScreenContentCallback(new FullScreenContentCallback() {
                        @Override
                        public void onAdDismissedFullScreenContent() {
                            JSObject res = new JSObject();
                            res.put("completed", true);
                            res.put("mediationAdapterClassName", adapter);
                            res.put("isTestDevice", request.isTestDevice(activity));
                            call.resolve(res);
                        }

                        @Override
                        public void onAdFailedToShowFullScreenContent(@NonNull AdError adError) {
                            call.reject("Failed to show Interstitial Ad: " + adError.getMessage());
                        }
                    });
                    interstitialAd.show(activity);
                }

                @Override
                public void onAdFailedToLoad(@NonNull LoadAdError loadAdError) {
                    call.reject("Failed to load Interstitial Ad: " + loadAdError.getMessage());
                }
            });
        });
    }

    @PluginMethod
    public void showRewardedAd(PluginCall call) {
        String unitId = call.getString("unitId", "ca-app-pub-3940256099942544/5224354917");
        Activity activity = getActivity();
        if (activity == null) {
            call.reject("Activity unavailable");
            return;
        }

        activity.runOnUiThread(() -> {
            AdRequest request = buildAdRequest();
            RewardedAd.load(activity, unitId, request, new RewardedAdLoadCallback() {
                @Override
                public void onAdLoaded(@NonNull RewardedAd rewardedAd) {
                    recordResponseInfo(rewardedAd.getResponseInfo(), request);
                    String adapter = rewardedAd.getResponseInfo() != null ? rewardedAd.getResponseInfo().getMediationAdapterClassName() : "";
                    final boolean[] earned = {false};
                    final int[] rewardAmount = {0};
                    final String[] rewardType = {""};

                    rewardedAd.setFullScreenContentCallback(new FullScreenContentCallback() {
                        @Override
                        public void onAdDismissedFullScreenContent() {
                            JSObject res = new JSObject();
                            res.put("rewarded", earned[0]);
                            res.put("rewardAmount", rewardAmount[0]);
                            res.put("rewardType", rewardType[0]);
                            res.put("mediationAdapterClassName", adapter);
                            res.put("isTestDevice", request.isTestDevice(activity));
                            call.resolve(res);
                        }

                        @Override
                        public void onAdFailedToShowFullScreenContent(@NonNull AdError adError) {
                            call.reject("Failed to show Rewarded Ad: " + adError.getMessage());
                        }
                    });

                    rewardedAd.show(activity, rewardItem -> {
                        earned[0] = true;
                        rewardAmount[0] = rewardItem.getAmount();
                        rewardType[0] = rewardItem.getType();
                    });
                }

                @Override
                public void onAdFailedToLoad(@NonNull LoadAdError loadAdError) {
                    call.reject("Failed to load Rewarded Ad: " + loadAdError.getMessage());
                }
            });
        });
    }

    @PluginMethod
    public void showRewardedInterstitialAd(PluginCall call) {
        String unitId = call.getString("unitId", "ca-app-pub-3940256099942544/5354046379");
        Activity activity = getActivity();
        if (activity == null) {
            call.reject("Activity unavailable");
            return;
        }

        activity.runOnUiThread(() -> {
            AdRequest request = buildAdRequest();
            RewardedInterstitialAd.load(activity, unitId, request, new RewardedInterstitialAdLoadCallback() {
                @Override
                public void onAdLoaded(@NonNull RewardedInterstitialAd ad) {
                    recordResponseInfo(ad.getResponseInfo(), request);
                    String adapter = ad.getResponseInfo() != null ? ad.getResponseInfo().getMediationAdapterClassName() : "";
                    final boolean[] earned = {false};

                    ad.setFullScreenContentCallback(new FullScreenContentCallback() {
                        @Override
                        public void onAdDismissedFullScreenContent() {
                            JSObject res = new JSObject();
                            res.put("rewarded", earned[0]);
                            res.put("mediationAdapterClassName", adapter);
                            res.put("isTestDevice", request.isTestDevice(activity));
                            call.resolve(res);
                        }

                        @Override
                        public void onAdFailedToShowFullScreenContent(@NonNull AdError adError) {
                            call.reject("Failed to show Rewarded Interstitial: " + adError.getMessage());
                        }
                    });

                    ad.show(activity, rewardItem -> earned[0] = true);
                }

                @Override
                public void onAdFailedToLoad(@NonNull LoadAdError loadAdError) {
                    call.reject("Failed to load Rewarded Interstitial: " + loadAdError.getMessage());
                }
            });
        });
    }

    @PluginMethod
    public void showBannerAd(PluginCall call) {
        String unitId = call.getString("unitId", "ca-app-pub-3286584236618316/9375082005");
        Activity activity = getActivity();
        if (activity == null) {
            call.reject("Activity unavailable");
            return;
        }

        activity.runOnUiThread(() -> {
            removeBannerInternal();
            AdView adView = new AdView(activity);
            adView.setAdUnitId(unitId);

            DisplayMetrics outMetrics = activity.getResources().getDisplayMetrics();
            int adWidth = (int) (outMetrics.widthPixels / outMetrics.density);
            adView.setAdSize(AdSize.getCurrentOrientationAnchoredAdaptiveBannerAdSize(activity, adWidth));

            AdRequest request = buildAdRequest();
            adView.setAdListener(new AdListener() {
                @Override
                public void onAdLoaded() {
                    recordResponseInfo(adView.getResponseInfo(), request);
                }
            });

            FrameLayout.LayoutParams params = new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT,
                Gravity.BOTTOM | Gravity.CENTER_HORIZONTAL
            );
            ViewGroup rootView = activity.findViewById(android.R.id.content);
            rootView.addView(adView, params);
            adView.loadAd(request);
            activeBannerView = adView;

            JSObject res = new JSObject();
            res.put("shown", true);
            res.put("isTestDevice", request.isTestDevice(activity));
            call.resolve(res);
        });
    }

    @PluginMethod
    public void hideBannerAd(PluginCall call) {
        Activity activity = getActivity();
        if (activity != null) {
            activity.runOnUiThread(this::removeBannerInternal);
        }
        JSObject res = new JSObject();
        res.put("hidden", true);
        call.resolve(res);
    }

    private void removeBannerInternal() {
        if (activeBannerView != null) {
            ViewGroup parent = (ViewGroup) activeBannerView.getParent();
            if (parent != null) {
                parent.removeView(activeBannerView);
            }
            activeBannerView.destroy();
            activeBannerView = null;
        }
    }
}
