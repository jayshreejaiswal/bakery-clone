
    (function() {
      var preconnectOrigins = ["https://cdn.shopify.com"];
      var scripts = ["/cdn/shopifycloud/checkout-web/assets/c1/polyfills.iRHCMwIP.js","/cdn/shopifycloud/checkout-web/assets/c1/app.A3Q0Mc6n.js","/cdn/shopifycloud/checkout-web/assets/c1/esnext-vendor.-T8Nv9b7.js","/cdn/shopifycloud/checkout-web/assets/c1/browser.PO-PptLw.js","/cdn/shopifycloud/checkout-web/assets/c1/shared-is-shop-pay-active.Bp-Kj5lE.js","/cdn/shopifycloud/checkout-web/assets/c1/Theme-utilities.B0LyzcNM.js","/cdn/shopifycloud/checkout-web/assets/c1/images-payment-icon.C_9SDN8i.js","/cdn/shopifycloud/checkout-web/assets/c1/purchasing-company-isValidPurchasingCompanyBillingAddress.8EWy70hF.js","/cdn/shopifycloud/checkout-web/assets/c1/utilities-object.BzjF6Lsv.js","/cdn/shopifycloud/checkout-web/assets/c1/shared-unactionable-errors.C5zOV7E0.js","/cdn/shopifycloud/checkout-web/assets/c1/hooks-useShopPayCheckoutGqlVersion.9_lvlO00.js","/cdn/shopifycloud/checkout-web/assets/c1/graphql-ShopPayCheckoutSessionQuery.DhBpJzMP.js","/cdn/shopifycloud/checkout-web/assets/c1/helpers-setAddressErrors.BF99L2nP.js","/cdn/shopifycloud/checkout-web/assets/c1/hooks-useUnauthenticatedErrorModal.NiXF--TG.js","/cdn/shopifycloud/checkout-web/assets/c1/images-flag-icon.C_eXYJRt.js","/cdn/shopifycloud/checkout-web/assets/c1/locale-en.IO46J2Lb.js","/cdn/shopifycloud/checkout-web/assets/c1/page-OnePage.C028qYqo.js","/cdn/shopifycloud/checkout-web/assets/c1/hooks-useWalletsTimeout.BKK8f5E2.js","/cdn/shopifycloud/checkout-web/assets/c1/remember-me-hooks.BCr4Kj8l.js","/cdn/shopifycloud/checkout-web/assets/c1/OffsitePaymentFailed.CGVZ1AnX.js","/cdn/shopifycloud/checkout-web/assets/c1/NoAddressLocationFullDetour.B29Fe0OU.js","/cdn/shopifycloud/checkout-web/assets/c1/SplitDeliveryMerchandiseContainer.CYJHjnHO.js","/cdn/shopifycloud/checkout-web/assets/c1/useShopPayButtonClassName.QRZSJc-g.js","/cdn/shopifycloud/checkout-web/assets/c1/ChangeCompanyLocationLink.guLkwzPu.js","/cdn/shopifycloud/checkout-web/assets/c1/WalletsSandbox-WalletSandbox.Dl_wDBDw.js","/cdn/shopifycloud/checkout-web/assets/c1/hooks-useForceShopPayUrl.5l7t2lfa.js","/cdn/shopifycloud/checkout-web/assets/c1/GooglePayButton-index.BtsL3aKh.js","/cdn/shopifycloud/checkout-web/assets/c1/MarketsProDisclaimer.BdcD7p4i.js","/cdn/shopifycloud/checkout-web/assets/c1/ShippingGroupsSummaryLine.BKeOvjVS.js","/cdn/shopifycloud/checkout-web/assets/c1/StackedMerchandisePreview.c7R8zb75.js","/cdn/shopifycloud/checkout-web/assets/c1/AutocompleteField-hooks.I8RBblto.js","/cdn/shopifycloud/checkout-web/assets/c1/LocalizationExtensionField.TuYNvlv-.js","/cdn/shopifycloud/checkout-web/assets/c1/hooks-useShopPayPaymentRequiredMethod.Cdr6BYDg.js","/cdn/shopifycloud/checkout-web/assets/c1/hooks-useUpdateCheckoutAddress.Dvxnt8E9.js","/cdn/shopifycloud/checkout-web/assets/c1/WalletLogo.BZPUV-ab.js","/cdn/shopifycloud/checkout-web/assets/c1/hooks-useGeneralPaymentErrorMessage.50jEBbSL.js","/cdn/shopifycloud/checkout-web/assets/c1/hooks-useShowShopPayOptin.CIKu_ERV.js","/cdn/shopifycloud/checkout-web/assets/c1/hooks-useShowCreateMoreAccountsGdprTreatment.nBkz2mg2.js","/cdn/shopifycloud/checkout-web/assets/c1/Section.DBd4AWOw.js","/cdn/shopifycloud/checkout-web/assets/c1/MobileOrderSummary.BAq7ymTZ.js","/cdn/shopifycloud/checkout-web/assets/c1/hooks-useOnePageFormSubmit.BcYXI1Bt.js","/cdn/shopifycloud/checkout-web/assets/c1/PayPalOverCaptureInfoBanner.BMlioUKy.js","/cdn/shopifycloud/checkout-web/assets/c1/utilities-get-negotiation-input.BrBpIjKB.js","/cdn/shopifycloud/checkout-web/assets/c1/shop-cash-constants.LBOMYTbi.js","/cdn/shopifycloud/checkout-web/assets/c1/redemption-constants.Cu2A-vp8.js","/cdn/shopifycloud/checkout-web/assets/c1/PaymentErrorBanner.CqReC02p.js","/cdn/shopifycloud/checkout-web/assets/c1/StockProblems-StockProblemsLineItemList.PrK9uoF_.js","/cdn/shopifycloud/checkout-web/assets/c1/DutyOptions.RIqIU5ls.js","/cdn/shopifycloud/checkout-web/assets/c1/ShipmentBreakdown.BKyL7fVG.js","/cdn/shopifycloud/checkout-web/assets/c1/MerchandiseModal.CCT-IVO5.js","/cdn/shopifycloud/checkout-web/assets/c1/extension-targets-shipping-options.Bh901uCW.js","/cdn/shopifycloud/checkout-web/assets/c1/ShippingMethodSelector.CMEfuUo_.js","/cdn/shopifycloud/checkout-web/assets/c1/SubscriptionPriceBreakdown.CQbs-egl.js","/cdn/shopifycloud/checkout-web/assets/c1/hooks-useSubscribeMessenger.D3_set1C.js"];
      var styles = ["/cdn/shopifycloud/checkout-web/assets/c1/assets/app.BCzDAbSF.css","/cdn/shopifycloud/checkout-web/assets/c1/assets/is-shop-pay-active.C-ppsiYq.css","/cdn/shopifycloud/checkout-web/assets/c1/assets/utilities.F5mjvpnu.css","/cdn/shopifycloud/checkout-web/assets/c1/assets/useUnauthenticatedErrorModal.Vi1HzX9e.css","/cdn/shopifycloud/checkout-web/assets/c1/assets/OnePage.BTKlz-bT.css","/cdn/shopifycloud/checkout-web/assets/c1/assets/SplitDeliveryMerchandiseContainer.CRDql5Io.css","/cdn/shopifycloud/checkout-web/assets/c1/assets/LocalizationExtensionField.UsZTbb_4.css","/cdn/shopifycloud/checkout-web/assets/c1/assets/MobileOrderSummary.CqVkJv9Z.css","/cdn/shopifycloud/checkout-web/assets/c1/assets/useOnePageFormSubmit.BRUjVIS4.css","/cdn/shopifycloud/checkout-web/assets/c1/assets/WalletLogo.CIy8uDiZ.css","/cdn/shopifycloud/checkout-web/assets/c1/assets/ChangeCompanyLocationLink.uqpm88mq.css","/cdn/shopifycloud/checkout-web/assets/c1/assets/Section.CU18S7Ap.css","/cdn/shopifycloud/checkout-web/assets/c1/assets/useShopPayButtonClassName.BrcQzLuH.css","/cdn/shopifycloud/checkout-web/assets/c1/assets/DutyOptions.LcqrKXE1.css","/cdn/shopifycloud/checkout-web/assets/c1/assets/PayPalOverCaptureInfoBanner.CuS5ve3d.css","/cdn/shopifycloud/checkout-web/assets/c1/assets/NoAddressLocationFullDetour.CpFaJIpx.css","/cdn/shopifycloud/checkout-web/assets/c1/assets/WalletSandbox.CnR7qNLY.css","/cdn/shopifycloud/checkout-web/assets/c1/assets/ShippingMethodSelector.B0hio2RO.css","/cdn/shopifycloud/checkout-web/assets/c1/assets/SubscriptionPriceBreakdown.BSemv9tH.css","/cdn/shopifycloud/checkout-web/assets/c1/assets/StackedMerchandisePreview.D6OuIVjc.css"];
      var fontPreconnectUrls = [];
      var fontPrefetchUrls = [];
      var imgPrefetchUrls = [];

      function preconnect(url, callback) {
        var link = document.createElement('link');
        link.rel = 'dns-prefetch preconnect';
        link.href = url;
        link.crossOrigin = '';
        link.onload = link.onerror = callback;
        document.head.appendChild(link);
      }

      function preconnectAssets() {
        var resources = preconnectOrigins.concat(fontPreconnectUrls);
        var index = 0;
        (function next() {
          var res = resources[index++];
          if (res) preconnect(res, next);
        })();
      }

      function prefetch(url, as, callback) {
        var link = document.createElement('link');
        if (link.relList.supports('prefetch')) {
          link.rel = 'prefetch';
          link.fetchPriority = 'low';
          link.as = as;
          if (as === 'font') link.type = 'font/woff2';
          link.href = url;
          link.crossOrigin = '';
          link.onload = link.onerror = callback;
          document.head.appendChild(link);
        } else {
          var xhr = new XMLHttpRequest();
          xhr.open('GET', url, true);
          xhr.onloadend = callback;
          xhr.send();
        }
      }

      function prefetchAssets() {
        var resources = [].concat(
          scripts.map(function(url) { return [url, 'script']; }),
          styles.map(function(url) { return [url, 'style']; }),
          fontPrefetchUrls.map(function(url) { return [url, 'font']; }),
          imgPrefetchUrls.map(function(url) { return [url, 'image']; })
        );
        var index = 0;
        function run() {
          var res = resources[index++];
          if (res) prefetch(res[0], res[1], next);
        }
        var next = (self.requestIdleCallback || setTimeout).bind(self, run);
        next();
      }

      function onLoaded() {
        try {
          if (parseFloat(navigator.connection.effectiveType) > 2 && !navigator.connection.saveData) {
            preconnectAssets();
            prefetchAssets();
          }
        } catch (e) {}
      }

      if (document.readyState === 'complete') {
        onLoaded();
      } else {
        addEventListener('load', onLoaded);
      }
    })();
  