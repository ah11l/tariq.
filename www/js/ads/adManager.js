// مدير الإعلانات والدعم (AdMob Banner + Rewarded Continue + Buy Me a Coffee)
export const AD_CONFIG = {
  // ضع معرّفات AdMob الحقيقية هنا قبل النشر على Google Play (الحالية معرّفات اختبار رسمية من جوجل)
  appId: 'ca-app-pub-3940256099942544~3347511713',
  bannerId: 'ca-app-pub-3940256099942544/6300978111',
  rewardedId: 'ca-app-pub-3940256099942544/5224354917',
  isTesting: true,
  // ضع رابط حسابك في Buy Me a Coffee هنا
  buyMeACoffeeUrl: 'https://buymeacoffee.com/majnon.studio'
};

class AdManager {
  constructor() {
    this.initialized = false;
    this.bannerVisible = false;
  }

  _getPlugin() {
    return window.Capacitor?.Plugins?.AdMob || null;
  }

  isNative() {
    return Boolean(window.Capacitor?.isNativePlatform?.() && this._getPlugin());
  }

  async init() {
    if (this.initialized) return;
    if (window.Capacitor?.isNativePlatform?.()) {
      document.body.classList.add('is-native-app');
    }
    const admob = this._getPlugin();
    if (!admob) {
      this.initialized = true;
      return;
    }
    try {
      await admob.initialize({
        requestTrackingAuthorization: true,
        initializeForTesting: AD_CONFIG.isTesting
      });
      this.initialized = true;
      await this.showBanner();
    } catch (_) {
      this.initialized = true;
    }
  }

  async showBanner() {
    const admob = this._getPlugin();
    if (!admob || this.bannerVisible) return;
    try {
      await admob.showBanner({
        adId: AD_CONFIG.bannerId,
        adSize: 'ADAPTIVE_BANNER',
        position: 'BOTTOM_CENTER',
        margin: 0,
        isTesting: AD_CONFIG.isTesting
      });
      this.bannerVisible = true;
    } catch (_) {}
  }

  async hideBanner() {
    const admob = this._getPlugin();
    if (!admob || !this.bannerVisible) return;
    try {
      await admob.hideBanner();
      this.bannerVisible = false;
    } catch (_) {}
  }

  async showRewardedContinue() {
    const admob = this._getPlugin();
    if (!admob) {
      // محاكاة سريعة في نسخة المتصفح فقط
      return new Promise((resolve) => {
        setTimeout(() => resolve(true), 1200);
      });
    }
    try {
      await admob.prepareRewardVideoAd({
        adId: AD_CONFIG.rewardedId,
        isTesting: AD_CONFIG.isTesting
      });
      const res = await admob.showRewardVideoAd();
      return Boolean(res && (res.amount > 0 || res.type));
    } catch (_) {
      return false;
    }
  }
}

export const adManager = new AdManager();
