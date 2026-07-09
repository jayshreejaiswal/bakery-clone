console.log('Advanced Store Locator loading...');

(function () {
  // Prevent double initialization if multiple script tags exist
  if (window._msplStoreLocatorLoaded) {
    console.warn('MSPL: Store Locator already loaded, skipping duplicate.');
    return;
  }
  window._msplStoreLocatorLoaded = true;
  let config = window.MSPL_STORE_LOCATOR;
  if (!config) {
    // ScriptTag injection: extract shop from script URL (?shop=xxx.myshopify.com)
    const scripts = document.querySelectorAll('script[src*="storelocator.metizapps.com"]');
    const scriptSrc = scripts.length ? scripts[scripts.length - 1].src : '';
    const shopMatch = scriptSrc.match(/[?&]shop=([^&]+)/);
    if (shopMatch) {
      config = { shop: decodeURIComponent(shopMatch[1]), host: window.location.hostname };
      window.MSPL_STORE_LOCATOR = config;
    } else {
      return;
    }
  }

  let container = document.getElementById('storelocator');
  if (!container) {
    container = document.getElementById('mspl-store-locator-container');
  }
  if (!container) return;

  const API_BASE = 'https://storelocator.metizapps.com/v2';

  let map;
  let markers = []; // Global markers array for this closure
  let stores = [];
  let infoWindow;
  let activeInfoWindow;
  let searchTimeout;

  // LCP optimization: start loading Google Maps SDK with cached key (parallel with API fetch)
  var cachedGKey = null;
  try { cachedGKey = localStorage.getItem('mspl_gkey'); } catch(e) {}
  if (cachedGKey && !window.google?.maps) {
    window.__MSPL_MAPS_PROMISE = loadScript('https://maps.googleapis.com/maps/api/js?key=' + cachedGKey + '&libraries=places');
  }

  async function init() {
    container.innerHTML = `<div class="mspl-sk-wrap">
      <style>
        @keyframes mspl-shimmer{0%{background-position:-1000px 0}100%{background-position:1000px 0}}
        .mspl-sk-wrap{background:#eaeaea;padding:16px;box-sizing:border-box}
        .mspl-sk-body{display:flex;height:660px;gap:0}
        .mspl-sk-map{flex:1;background:#dedede;margin-right:16px;border-radius:2px}
        .mspl-sk-side{width:340px;min-width:280px;display:flex;flex-direction:column}
        .mspl-sk-bar{height:34px;background:#dedede;border-radius:3px;position:relative;overflow:hidden;margin-bottom:10px}
        .mspl-sk-bar::after{content:'';position:absolute;top:0;left:0;right:0;bottom:0;background:linear-gradient(90deg,rgba(222,222,222,0) 0%,rgba(255,255,255,0.5) 50%,rgba(222,222,222,0) 100%);background-size:1000px 100%;animation:mspl-shimmer 2s infinite linear}
        .mspl-sk-tags{display:flex;gap:8px;margin-bottom:14px}
        .mspl-sk-tag{height:14px;border-radius:3px;background:#dedede;position:relative;overflow:hidden}
        .mspl-sk-tag::after{content:'';position:absolute;top:0;left:0;right:0;bottom:0;background:linear-gradient(90deg,rgba(222,222,222,0) 0%,rgba(255,255,255,0.5) 50%,rgba(222,222,222,0) 100%);background-size:1000px 100%;animation:mspl-shimmer 2s infinite linear}
        .mspl-sk-list{flex:1;overflow:hidden;display:flex;flex-direction:column;gap:10px}
        .mspl-sk-card{border:1px solid #dcdcdc;border-radius:8px;padding:16px;display:flex;flex-direction:column;gap:10px}
        .mspl-sk-ln{height:10px;border-radius:3px;background:#dedede;position:relative;overflow:hidden}
        .mspl-sk-ln::after{content:'';position:absolute;top:0;left:0;right:0;bottom:0;background:linear-gradient(90deg,rgba(222,222,222,0) 0%,rgba(255,255,255,0.5) 50%,rgba(222,222,222,0) 100%);background-size:1000px 100%;animation:mspl-shimmer 2s infinite linear}
        @media(max-width:768px){.mspl-sk-body{flex-direction:column;height:auto}.mspl-sk-map{height:300px;flex:none;margin-right:0;margin-bottom:16px}.mspl-sk-side{width:100%;min-width:auto}}
      </style>
      <div class="mspl-sk-body">
        <div class="mspl-sk-map"></div>
        <div class="mspl-sk-side">
          <div class="mspl-sk-bar"></div>
          <div class="mspl-sk-tags"><div class="mspl-sk-tag" style="width:75px"></div><div class="mspl-sk-tag" style="width:55px"></div></div>
          <div class="mspl-sk-list">
            <div class="mspl-sk-card"><div class="mspl-sk-ln" style="width:95%"></div><div class="mspl-sk-ln" style="width:100%"></div><div class="mspl-sk-ln" style="width:65%"></div></div>
            <div class="mspl-sk-card"><div class="mspl-sk-ln" style="width:90%"></div><div class="mspl-sk-ln" style="width:100%"></div><div class="mspl-sk-ln" style="width:60%"></div></div>
            <div class="mspl-sk-card"><div class="mspl-sk-ln" style="width:95%"></div><div class="mspl-sk-ln" style="width:100%"></div><div class="mspl-sk-ln" style="width:70%"></div></div>
            <div class="mspl-sk-card"><div class="mspl-sk-ln" style="width:92%"></div><div class="mspl-sk-ln" style="width:100%"></div><div class="mspl-sk-ln" style="width:62%"></div></div>
            <div class="mspl-sk-card"><div class="mspl-sk-ln" style="width:95%"></div><div class="mspl-sk-ln" style="width:100%"></div><div class="mspl-sk-ln" style="width:68%"></div></div>
          </div>
        </div>
        </div>
      </div>
    </div>`;

    // Analytics Helpers
    function logSearch(query) {
      if (!query) return;
      console.log('MSPL: Logging search for', query);
      // Use relative path for API_BASE if same origin, or keep absolute
      fetch(`${API_BASE}/api/analytics/log/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'search',
          shop: config.shop,
          payload: { query: query }
        })
      }).catch(err => console.log('MSPL: Log search failed', err));
    }

    // SL-TASK-01 — track per-store events for the new admin dashboard.
    // Fire-and-forget; sendBeacon for direction-click so the request survives
    // navigation to Google Maps. Zero impact on page load (only fires on user clicks).
    window.MSPL_track = function (eventType, storeId) {
      if (!config.shop || !storeId) return;
      var url = `${API_BASE}/api/tracking/${eventType}/`;
      var body = JSON.stringify({
        shop_id: config.shop,
        store_id: Number(storeId),
        session_id: window.MSPL_SESSION_ID || '',
        device_type: /Mobi/i.test(navigator.userAgent) ? 'mobile' : 'desktop',
        source: 'marker',
      });
      if (eventType === 'direction-click' && navigator.sendBeacon) {
        try {
          navigator.sendBeacon(url, new Blob([body], { type: 'text/plain' }));
          return;
        } catch (e) { /* fall through to fetch */ }
      }
      fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: body,
        keepalive: true,
      }).catch(function () { /* silent */ });
    };

    // Log Page Load
    console.log('MSPL: Logging page load', window.location.href);
    fetch(`${API_BASE}/api/analytics/log/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'load',
        shop: config.shop,
        payload: { url: window.location.href }
      })
    }).catch(err => console.log('MSPL: Log load failed', err));

    try {
      const response = window.__MSPL_DATA_PROMISE
        ? await window.__MSPL_DATA_PROMISE
        : await fetch(`${API_BASE}/api/front/store-locator/?shop=${config.shop}`);
      const data = await response.json();
      window.__MSPL_DATA_PROMISE = null; // consumed, don't reuse

      // Merchant has disabled the app from the admin homepage, or the app is
      // uninstalled. Hide the widget silently — no error banner, no map load.
      if (data.disabled) {
        console.log('MSPL: store locator is disabled by the merchant, skipping render');
        if (container) container.style.display = 'none';
        const mapEl = document.getElementById('mspl-map');
        const listEl = document.getElementById('mspl-store-list');
        if (mapEl) mapEl.style.display = 'none';
        if (listEl) listEl.style.display = 'none';
        return;
      }

      const googleApiKey = data.settings?.googleApiKey || '';
      const isMsplManaged = !!data.settings?.msplManaged;

      // Cache Google API key for parallel loading on next visit
      if (googleApiKey) {
        try { localStorage.setItem('mspl_gkey', googleApiKey); } catch(e) {}
      }

      window.MSPL_SETTINGS = data.settings || {};
      window.MSPL_MANAGED = isMsplManaged;
      // Use Shopify's session cookie if available, else generate our own
      window.MSPL_SESSION_ID = (document.cookie.match(/(?:^|;\s*)_shopify_s=([^;]*)/)||[])[1]
        || sessionStorage.getItem('mspl_sid')
        || (() => { var s = Math.random().toString(36).slice(2,18); sessionStorage.setItem('mspl_sid', s); return s; })();
      stores = data.stores || [];

      // Geocode wrapper — routes through MSPL proxy when managed, else uses client-side SDK
      window.MSPL_geocode = function(address, callback) {
        if (isMsplManaged) {
          fetch(`${API_BASE}/api/geocode/`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ shop_id: config.shop, address: address, session_id: window.MSPL_SESSION_ID || '' }),
          })
          .then(function(r) { return r.json(); })
          .then(function(data) {
            if (data.fallback) {
              // Coins exhausted or not managed — fallback to client-side
              var geocoder = new google.maps.Geocoder();
              geocoder.geocode({ address: address }, callback);
              return;
            }
            if (data.status === 'OK') {
              callback([{ geometry: { location: { lat: function(){ return data.lat; }, lng: function(){ return data.lng; } } }, formatted_address: data.formatted_address }], 'OK');
            } else {
              callback([], data.status || 'ZERO_RESULTS');
            }
          })
          .catch(function() {
            // Network error — fallback to client-side
            var geocoder = new google.maps.Geocoder();
            geocoder.geocode({ address: address }, callback);
          });
        } else {
          var geocoder = new google.maps.Geocoder();
          geocoder.geocode({ address: address }, callback);
        }
      };

      // Sort stores based on storeListing setting
      const listing = window.MSPL_SETTINGS?.storeListing || 'alphabetical';
      if (listing === 'alphabetical') {
        stores.sort((a, b) => (a.storename || '').localeCompare(b.storename || ''));
      }

      window.MSPL_CITIES = data.cities || [];
      window.MSPL_STATE_IDS = data.stateIds || [];
      window.MSPL_FILTERS = data.filters || [];

      let gmAuthFallbackUsed = false;
      const MAP_ERROR_HTML = (msg) => `<div style="display:flex;align-items:center;justify-content:center;height:100%;background:#fef9f0;border:1px solid #f5c542;color:#555;font-family:sans-serif;text-align:center;padding:20px;box-sizing:border-box;"><div><p style="margin:0 0 8px;font-size:15px;font-weight:600;color:#b45309;">⚠ Google Maps Not Available</p><p style="margin:0;font-size:13px;">${msg}</p></div></div>`;

      // Listen for Google Maps API key errors
      window.gm_authFailure = function () {
        console.warn('MSPL: Google Maps auth failure for key:', googleApiKey);
        if (!gmAuthFallbackUsed) {
          gmAuthFallbackUsed = true;
          const mapEl = document.getElementById('mspl-map');
          if (mapEl) {
            mapEl.innerHTML = MAP_ERROR_HTML('Your Google Maps API key is invalid or not authorized for this domain.<br>Please update it in <strong>Map Provider</strong> settings.');
          }
        }
      };

      // Detect map provider
      const mapProvider = (window.MSPL_SETTINGS?.mapProvider || 'google').toLowerCase();
      const mapboxToken = window.MSPL_SETTINGS?.mapboxToken || '';
      let mapLoaded = false;

      if (mapProvider === 'mapbox' && mapboxToken) {
        // Load MapBox GL JS
        try {
          if (!window.mapboxgl) {
            const link = document.createElement('link');
            link.rel = 'stylesheet';
            link.href = 'https://api.mapbox.com/mapbox-gl-js/v3.0.1/mapbox-gl.css';
            document.head.appendChild(link);
            await loadScript('https://api.mapbox.com/mapbox-gl-js/v3.0.1/mapbox-gl.js');
          }
          mapLoaded = true;
        } catch (err) {
          console.error('MSPL: MapBox GL JS failed to load:', err);
        }
      } else if (googleApiKey) {
        // Load Google Maps + MarkerClusterer IN PARALLEL (saves ~1-2s vs sequential)
        if (!window.google || !window.google.maps) {
          try {
            var scriptsToLoad = [];
            // Reuse pre-loaded Maps SDK if cached key matched, else load fresh
            if (window.__MSPL_MAPS_PROMISE && cachedGKey === googleApiKey) {
              scriptsToLoad.push(window.__MSPL_MAPS_PROMISE);
            } else {
              scriptsToLoad.push(
                loadScript(`https://maps.googleapis.com/maps/api/js?key=${googleApiKey}&libraries=places`)
              );
            }
            // Only load MarkerClusterer when there are enough stores to cluster
            if (stores.length > 10) {
              scriptsToLoad.push(
                loadScript('https://unpkg.com/@googlemaps/markerclusterer/dist/index.min.js')
                  .catch(function(e) { console.warn('MSPL: MarkerClusterer failed, markers will render unclustered.'); })
              );
            }
            await Promise.all(scriptsToLoad);
            mapLoaded = true;
          } catch (scriptErr) {
            console.error('MSPL: Google Maps script failed to load:', scriptErr);
          }
        } else {
          mapLoaded = true;
        }
      }

      // MSPL managed key — meter map load (1 coin deducted server-side)
      if (isMsplManaged && mapLoaded) {
        var meterBody = JSON.stringify({
          shop_id: config.shop,
          session_id: window.MSPL_SESSION_ID || '',
        });
        if (navigator.sendBeacon) {
          try { navigator.sendBeacon(`${API_BASE}/api/meter/map-load/`, new Blob([meterBody], { type: 'text/plain' })); }
          catch (e) { /* silent */ }
        } else {
          fetch(`${API_BASE}/api/meter/map-load/`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: meterBody, keepalive: true }).catch(function(){});
        }
      }

      renderLayout();

      // Render store list regardless of map status
      const hideOnLoad = !!window.MSPL_SETTINGS?.hideOnLoad;
      // Determine which stores to show initially
      let visibleStores = stores;
      if (!hideOnLoad && window.MSPL_SETTINGS?.enableRadius) {
        // Calculate distances but DON'T filter yet — show all until user shares location
        let refLat = parseFloat(window.MSPL_SETTINGS?.defaultLat) || 0;
        let refLng = parseFloat(window.MSPL_SETTINGS?.defaultLng) || 0;
        if (refLat === 0 && refLng === 0 && stores.length > 0) {
          const fv = stores.find(s => parseFloat(s.mapLatitude) !== 0 || parseFloat(s.mapLongitude) !== 0);
          if (fv) { refLat = parseFloat(fv.mapLatitude); refLng = parseFloat(fv.mapLongitude); }
        }
        if (refLat !== 0 || refLng !== 0) {
          stores.forEach(s => {
            let dist = calculateDistance(refLat, refLng, parseFloat(s.mapLatitude) || 0, parseFloat(s.mapLongitude) || 0);
            if (window.MSPL_SETTINGS?.radiusUnit === 'miles') dist = dist * 0.621371;
            s.distance = dist;
          });
        }
        // Show ALL stores initially — radius filter only applies after user interaction (search/slider/locate)
        visibleStores = stores;
      }

      if (!hideOnLoad) {
        renderStoreListHTML(visibleStores);
      } else {
        renderStoreListHTML([]);
      }

      if (mapLoaded) {
        try {
          if (mapProvider === 'mapbox' && mapboxToken) {
            initMapBox(mapboxToken);
          } else {
            initMap();
          }
          if (!hideOnLoad) {
            updateMapMarkers(visibleStores);
            if (!window.MSPL_SETTINGS?.defaultLat) fitBounds(visibleStores);
          }
        } catch (mapError) {
          console.error('MSPL: Map init failed:', mapError);
          const mapEl = document.getElementById('mspl-map');
          if (mapEl) mapEl.innerHTML = MAP_ERROR_HTML('Map could not be initialized. Please check your settings in <strong>Map Provider</strong>.');
        }
      } else {
        const mapEl = document.getElementById('mspl-map');
        if (mapEl) {
          if (!googleApiKey && mapProvider !== 'mapbox') {
            mapEl.innerHTML = MAP_ERROR_HTML('No Google Maps API key configured.<br>Please add your API key in <strong>Map Provider</strong> settings.');
          } else if (mapProvider === 'mapbox' && !mapboxToken) {
            mapEl.innerHTML = MAP_ERROR_HTML('No MapBox token configured.<br>Please add your MapBox token in <strong>Map Provider</strong> settings.');
          } else {
            mapEl.innerHTML = MAP_ERROR_HTML('Map could not be loaded.<br>Please check your settings in <strong>Map Provider</strong>.');
          }
        }
      }

    } catch (error) {
      console.error('Store Locator Error:', error);
      container.innerHTML = '<div class="mspl-sl-loading">Failed to load Store Locator.</div>';
    }
  }

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = src;
      script.async = true;
      script.defer = true;
      script.onload = resolve;
      script.onerror = reject;
      document.head.appendChild(script);
    });
  }

  function renderLayout() {
    const layoutPosition = window.MSPL_SETTINGS?.layoutPosition || 'full_width';
    const isBoxed = layoutPosition === 'boxed';
    const boxLayout = window.MSPL_SETTINGS?.boxLayout || 0;
    const isTopBar = boxLayout === 2 || boxLayout === 3;
    const isMapRight = boxLayout === 1 || boxLayout === 3;
    const mobileLayout = window.MSPL_SETTINGS?.mobileLayout || 0;
    const mobileClass = mobileLayout === 1 ? 'mspl-mobile-map-top' : mobileLayout === 2 ? 'mspl-mobile-search-top' : '';

    const headerContent = window.MSPL_SETTINGS?.headerContent || '';
    const footerContent = window.MSPL_SETTINGS?.footerContent || '';
    const showBranding = !window.MSPL_SETTINGS?.branding; // If branding is true, hide "Powered by"
    const showNearby = !!window.MSPL_SETTINGS?.showNearbyStore;
    const themeColor = window.MSPL_SETTINGS?.themeColor || '#d4a768';
    const fontFamily = window.MSPL_SETTINGS?.customFontFamily || 'inherit';

    // Inject Styles
    const styleId = 'mspl-dynamic-styles';
    if (!document.getElementById(styleId) && !window.MSPL_STYLES_INJECTED) {
      window.MSPL_STYLES_INJECTED = true;
      console.log('MSPL: Injecting Styles v62');
      const style = document.createElement('style');
      style.id = styleId;
      style.innerHTML = `
            /* MSPL Store Locator Styles v62 */
            :root {
                --mspl-theme: ${themeColor};
                --mspl-bg-gray: #f9fafb;
                --mspl-border: #e5e7eb;
                --mspl-text-main: #111827;
                --mspl-text-sub: #4b5563;
                --mspl-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06);
                --mspl-radius: 12px;
            }
            .mspl-theme-color { color: var(--mspl-theme) !important; }
            
            .mspl-container-wrapper { width: 100%; background: #fff; }
            .mspl-container-wrapper.mspl-boxed {
                max-width: 1400px; margin: 0 auto; border: 1px solid var(--mspl-border);
                box-shadow: var(--mspl-shadow); border-radius: var(--mspl-radius); overflow: hidden;
            }

            .mspl-content-block { background: white; padding: 20px; font-family: ${fontFamily}; border-bottom: 1px solid var(--mspl-border); }
            .mspl-footer-content { border-top: 1px solid var(--mspl-border); border-bottom: none; }
            .mspl-content-block img { max-width: 100%; height: auto; }

            .mspl-sl-wrapper { 
                font-family: ${fontFamily}; background: var(--mspl-bg-gray); height: 700px; 
                display: flex; flex-direction: column; overflow: hidden; 
                border: 1px solid var(--mspl-border); border-radius: var(--mspl-radius);
                box-shadow: var(--mspl-shadow); position: relative;
            }
            .mspl-boxed .mspl-sl-wrapper { border: none; box-shadow: none; border-radius: 0; }
            
            .mspl-sl-layout { display: flex; flex: 1; overflow: hidden; position: relative; flex-direction: row; }
            .mspl-sl-layout.mspl-layout-right { flex-direction: row-reverse; }

            .mspl-sl-sidebar {
                width: 35%; min-width: 350px; background: rgba(255,255,255,0.95); backdrop-filter: blur(8px);
                display: flex; flex-direction: column; z-index: 20; box-shadow: 5px 0 15px -3px rgba(0,0,0,0.1);
                border-right: 1px solid var(--mspl-border);
            }
            .mspl-layout-right .mspl-sl-sidebar { border-left: 1px solid var(--mspl-border); border-right: none; box-shadow: -5px 0 15px -3px rgba(0,0,0,0.1); }

            .mspl-sl-map { flex: 1; height: 100%; z-index: 10; }

            .mspl-sl-search-area { padding: 20px; background: white; border-bottom: 1px solid var(--mspl-border); z-index: 25; }
            .mspl-top-bar-style { border-bottom: 1px solid var(--mspl-border); width: 100%; display: flex; flex-wrap: wrap; gap: 16px; align-items: flex-start; }
            .mspl-top-bar-style .mspl-sl-search-input-group, .mspl-top-bar-style .mspl-sl-radius-control { flex: 1; min-width: 250px; margin-bottom: 0; }

            .mspl-sl-search-input-group { position: relative; margin-bottom: 15px; }
            .mspl-sl-search-input {
                width: 100%; padding: 12px 40px 12px 16px; border: 1px solid var(--mspl-border);
                border-radius: 10px; font-size: 14px; outline: none; transition: all 0.2s;
                background: #fff; color: var(--mspl-text-main);
            }
            .mspl-sl-search-input:focus { border-color: var(--mspl-theme); box-shadow: 0 0 0 3px rgba(var(--mspl-theme), 0.2); }
            
            .mspl-sl-locate-me {
                position: absolute; right: 12px; top: 50%; transform: translateY(-50%);
                color: #9ca3af; cursor: pointer; padding: 4px; border-radius: 50%; transition: background 0.2s;
            }
            .mspl-sl-locate-me:hover { color: var(--mspl-theme); background: #f3f4f6; }

            .mspl-sl-radius-control { padding: 12px; background: #f9fafb; border: 1px solid #e5e7eb; border-radius: 8px; }
            .mspl-sl-radius-label { display: flex; justify-content: space-between; font-size: 12px; font-weight: 600; color: var(--mspl-text-sub); margin-bottom: 8px; }
            .mspl-sl-radius-slider { width: 100%; height: 6px; background: #e5e7eb; border-radius: 3px; appearance: none; cursor: pointer; }
            .mspl-sl-radius-slider::-webkit-slider-thumb { -webkit-appearance: none; width: 16px; height: 16px; background: var(--mspl-theme); border-radius: 50%; cursor: pointer; }

            .mspl-sl-branding { padding: 10px; background: #f9fafb; text-align: center; font-size: 11px; color: #9ca3af; border-top: 1px solid var(--mspl-border); }
            
            .mspl-sl-header { padding: 16px 20px; background: white; display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #f3f4f6; }
            .mspl-sl-header h3 { margin: 0; font-size: 14px; font-weight: 700; color: var(--mspl-text-sub); text-transform: uppercase; letter-spacing: 0.5px; }
            
            .mspl-sl-show-all {
                background: #fff; border: 1px solid var(--mspl-theme); color: var(--mspl-theme);
                padding: 2px 8px; font-size: 12px; cursor: pointer; border-radius: 4px;
                transition: all 0.2s; text-transform: uppercase; font-weight: 600;
            }
            .mspl-sl-show-all:hover { background: var(--mspl-theme); color: white !important; }

            .mspl-sl-list { list-style: none; padding: 16px; margin: 0; overflow-y: auto; flex: 1; background: #fff; }
            .mspl-sl-item {
                display: flex; gap: 12px; padding: 16px; margin-bottom: 12px; border: 1px solid var(--mspl-border);
                border-radius: 12px; background: white; cursor: pointer; transition: all 0.2s;
            }
            .mspl-sl-item:hover { box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.05); border-color: #d1d5db; transform: translateY(-1px); }
            
            .mspl-store-avatar {
                width: 32px; height: 32px; border-radius: 50%; background: #f3f4f6;
                display: flex; align-items: center; justify-content: center; font-weight: bold; flex-shrink: 0;
                position: relative; overflow: hidden;
            }
            .mspl-store-avatar img { width: 100%; height: 100%; object-fit: cover; display: block; }
            .mspl-store-avatar--image > span { display: none; }

            .mspl-store-details { flex: 1; }
            .mspl-sl-item-title { 
                font-weight: bold; color: var(--mspl-theme); margin-bottom: 5px; 
                display: flex; align-items: center; gap: 5px; font-size: 16px; 
            }
            .mspl-sl-item-address { font-size: 13px; color: var(--mspl-text-sub); line-height: 1.5; margin-bottom: 8px; }
            
            .mspl-get-direction-btn { font-size: 12px; font-weight: 600; text-decoration: none; display: inline-flex; align-items: center; gap: 4px; }
            .mspl-get-direction-btn:hover { text-decoration: underline; }

            .mspl-sl-loading { padding: 40px; text-align: center; color: var(--mspl-text-sub); font-size: 14px; }

            /* Mobile Responsive */
            @media (max-width: 768px) {
                .mspl-sl-layout, .mspl-sl-layout.mspl-layout-right { flex-direction: column-reverse !important; height: auto; }
                .mspl-sl-layout.mspl-mobile-map-top, .mspl-sl-layout.mspl-mobile-map-top.mspl-layout-right { flex-direction: column !important; }
                .mspl-sl-layout.mspl-mobile-search-top, .mspl-sl-layout.mspl-mobile-search-top.mspl-layout-right { flex-direction: column-reverse !important; }
                .mspl-mobile-search-top .mspl-sl-sidebar .mspl-sl-search-area { order: -1; position: sticky; top: 0; z-index: 10; background: #fff; }
                .mspl-sl-wrapper { height: auto; border: none; box-shadow: none; border-radius: 0; }
                .mspl-sl-sidebar { width: 100%; min-width: auto; height: auto; border: none; box-shadow: none; }
                .mspl-sl-map { height: 400px; flex: none; width: 100%; }
                .mspl-sl-list { max-height: 400px; }
            }

            /* Custom CSS from Settings */
            ${window.MSPL_SETTINGS?.customCss || ''}
        `;
      document.head.appendChild(style);
    }

    // Helper to check for empty content
    const isEmptyContent = (content) => {
      if (!content) return true;
      const text = content.replace(/<[^>]*>/g, '').trim();
      return text === '';
    };

    const hasHeader = !isEmptyContent(headerContent);
    const hasFooter = !isEmptyContent(footerContent);

    // Search Controls HTML (Reusable)
    const searchControlsHTML = `
        <div class="mspl-sl-search-area ${isTopBar ? 'mspl-top-bar-style' : ''}">
          <div class="mspl-sl-search-input-group">
            <input type="text" id="mspl-search-input" class="mspl-sl-search-input" placeholder="${window.MSPL_SETTINGS?.searchPlaceholder || 'Search location...'}">
            ${showNearby ? `
              <span class="mspl-sl-locate-me" id="mspl-use-location" title="Use my location">
                ${window.MSPL_SETTINGS?.gpsMarkerIcon
                  ? '<img src="' + window.MSPL_SETTINGS.gpsMarkerIcon + '" width="18" height="18" style="object-fit:contain;" />'
                  : '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="2" y1="12" x2="22" y2="12"></line><line x1="12" y1="2" x2="12" y2="22"></line></svg>'
                }
              </span>
            ` : ''}
          </div>
         ${window.MSPL_SETTINGS?.enableRadius ? `
         <div class="mspl-sl-radius-control">
             <div class="mspl-sl-radius-label">
                <span>${window.MSPL_SETTINGS?.searchRadiusLabel || 'Search Radius'}</span>
                <span id="mspl-radius-value">${window.MSPL_SETTINGS?.searchRadius || 50} ${window.MSPL_SETTINGS?.radiusUnit || 'km'}</span>
             </div>
             <input type="range" id="mspl-radius-slider" class="mspl-sl-radius-slider" min="0" max="1000" value="${window.MSPL_SETTINGS?.searchRadius || 50}">
         </div>
         ` : ''}
         ${window.MSPL_SETTINGS?.showStateFilter || window.MSPL_SETTINGS?.showCityFilter ? `
         <div class="mspl-sl-filter-dropdowns" style="display:flex;gap:10px;flex-wrap:wrap;">
           ${window.MSPL_SETTINGS?.showStateFilter ? `
           <select id="mspl-state-filter" class="mspl-sl-dropdown" style="flex:1;min-width:120px;padding:8px 12px;border:1px solid var(--mspl-border);border-radius:8px;font-size:13px;background:#fff;color:var(--mspl-text-main);outline:none;">
             <option value="">All States</option>
             ${(window.MSPL_STATE_IDS || []).map(s => '<option value="' + s + '">' + s + '</option>').join('')}
           </select>
           ` : ''}
           ${window.MSPL_SETTINGS?.showCityFilter ? `
           <select id="mspl-city-filter" class="mspl-sl-dropdown" style="flex:1;min-width:120px;padding:8px 12px;border:1px solid var(--mspl-border);border-radius:8px;font-size:13px;background:#fff;color:var(--mspl-text-main);outline:none;">
             <option value="">All Cities</option>
             ${(window.MSPL_CITIES || []).map(c => '<option value="' + c + '">' + c + '</option>').join('')}
           </select>
           ` : ''}
         </div>
         ` : ''}
        </div>
    `;

    // Filter Checkboxes HTML
    const filtersHTML = (window.MSPL_FILTERS && window.MSPL_FILTERS.length > 0) ? `
        <div class="mspl-sl-filters" style="padding:12px 20px;border-bottom:1px solid var(--mspl-border);background:#fafafa;">
          <div style="font-size:13px;font-weight:600;color:var(--mspl-text-sub);margin-bottom:8px;">FILTER STORE</div>
          <div style="display:flex;flex-wrap:wrap;gap:6px;">
            ${window.MSPL_FILTERS.map(f => `
              <label style="display:flex;align-items:center;gap:4px;font-size:13px;color:var(--mspl-text-main);cursor:pointer;padding:4px 8px;border:1px solid var(--mspl-border);border-radius:6px;background:#fff;transition:all 0.15s;">
                <input type="checkbox" class="mspl-filter-cb" value="${f.id}" style="cursor:pointer;"> ${f.name}
              </label>
            `).join('')}
          </div>
        </div>
    ` : '';

    // Sidebar Content (Header + List)
    const sidebarContentHTML = `
          ${!isTopBar ? searchControlsHTML : ''}
          ${filtersHTML}
          <div class="mspl-sl-header">
            <h3 style="color: ${themeColor}">${window.MSPL_SETTINGS?.storeLocatorLabel || 'STORE LOCATOR'}</h3>
            ${window.MSPL_SETTINGS?.enableShowAll ? `<button class="mspl-sl-show-all" id="mspl-show-all">${window.MSPL_SETTINGS?.showAllLabel || 'Show All'}</button>` : ''}
          </div>
          <ul class="mspl-sl-list" id="mspl-store-list">
             <div class="mspl-sl-loading">
                ${window.MSPL_SETTINGS?.loadingMessage || 'Loading Stores...'}
             </div>
          </ul>
          ${showBranding ? `<div class="mspl-sl-branding">Powered by StoreLocator V2</div>` : ''}
      `;

    // Map Content
    const mapContentHTML = `<div id="mspl-map" class="mspl-sl-map"></div>`;

    container.innerHTML = `
        <div class="mspl-container-wrapper ${isBoxed ? 'mspl-boxed' : ''}">

          ${hasHeader ? `<div class="mspl-content-block mspl-header-content">${headerContent}</div>` : ''}

          <div class="mspl-sl-wrapper">
             ${isTopBar ? searchControlsHTML : ''}
             <div class="mspl-sl-layout ${isMapRight ? 'mspl-layout-right' : ''} ${mobileClass}">
               ${mapContentHTML}
               <div class="mspl-sl-sidebar">
                 ${sidebarContentHTML}
               </div>
             </div>
          </div>

          ${hasFooter ? `<div class="mspl-content-block mspl-footer-content">${footerContent}</div>` : ''}

        </div>
    `;

    // Event Listeners
    const searchInput = document.getElementById('mspl-search-input');
    if (searchInput) {
      searchInput.addEventListener('input', handleSearch);
      searchInput.addEventListener('keyup', handleSearch);
      searchInput.addEventListener('change', handleSearch);
      console.log('MSPL: Search input bound successfully');
    } else {
      console.warn('MSPL: Search input not found!');
    }

    const radiusSlider = document.getElementById('mspl-radius-slider');
    if (radiusSlider) {
      // Update label on slide
      radiusSlider.addEventListener('input', (e) => {
        const val = document.getElementById('mspl-radius-value');
        if (val) val.innerText = `${e.target.value} ${window.MSPL_SETTINGS?.radiusUnit || 'km'}`;
        // Also filter live while sliding
        handleSearch({ target: { value: searchInput ? searchInput.value : '' } });
      });
    }

    // State/City dropdown filters
    const stateFilter = document.getElementById('mspl-state-filter');
    if (stateFilter) {
      stateFilter.addEventListener('change', () => {
        handleSearch({ target: { value: searchInput ? searchInput.value : '' } });
      });
    }
    const cityFilter = document.getElementById('mspl-city-filter');
    if (cityFilter) {
      cityFilter.addEventListener('change', () => {
        handleSearch({ target: { value: searchInput ? searchInput.value : '' } });
      });
    }

    // Search filter checkboxes
    const filterCheckboxes = document.querySelectorAll('.mspl-filter-cb');
    filterCheckboxes.forEach(cb => {
      cb.addEventListener('change', () => {
        handleSearch({ target: { value: searchInput ? searchInput.value : '' } });
      });
    });

    const showAllBtn = document.getElementById('mspl-show-all');
    if (showAllBtn) {
      showAllBtn.addEventListener('click', () => {
        if (searchInput) searchInput.value = '';
        const sf = document.getElementById('mspl-state-filter');
        const cf = document.getElementById('mspl-city-filter');
        if (sf) sf.value = '';
        if (cf) cf.value = '';
        // Uncheck all filter checkboxes
        document.querySelectorAll('.mspl-filter-cb').forEach(cb => { cb.checked = false; });
        renderStoreListHTML(stores);
        try {
          if (map && window.google && window.google.maps) {
            updateMapMarkers(stores);
            fitBounds(stores);
          }
        } catch (err) {
          console.warn('MSPL: Map update error on show all:', err);
        }
      });
    }

    const locateBtn = document.getElementById('mspl-use-location');
    if (locateBtn) {
      locateBtn.addEventListener('click', handleLocateMe);
    }

    // Auto-detect current location — ONLY when the map actually enters the viewport.
    // Prevents the geolocation permission prompt from firing on merchant pages where the
    // widget is injected but hidden / off-screen (e.g. theme sidebars, drawers).
    function requestAutoLocation() {
      if (!navigator.geolocation) return;
      navigator.geolocation.getCurrentPosition((position) => {
        const userLat = position.coords.latitude;
        const userLng = position.coords.longitude;

        // Calculate distances from user location to all stores
        stores.forEach(store => {
          let dist = calculateDistance(userLat, userLng, parseFloat(store.mapLatitude), parseFloat(store.mapLongitude));
          if (window.MSPL_SETTINGS?.radiusUnit === 'miles') dist = dist * 0.621371;
          store.distance = dist;
        });
        stores.sort((a, b) => a.distance - b.distance);

        // Re-render store list sorted by distance (nearest first)
        renderStoreListHTML(stores);

        // Show blue dot + force focus on user location
        console.log('MSPL: Got location', userLat, userLng, 'map:', !!map, 'isMapBox:', map?._isMapBox, 'google:', !!window.google?.maps);
        window._msplUserLat = userLat;
        window._msplUserLng = userLng;
        window._msplUserLocated = true; // Enable radius filtering

        try {
          if (map && !map._isMapBox && window.google?.maps) {
            if (window._msplUserMarker) window._msplUserMarker.setMap(null);
            window._msplUserMarker = new google.maps.Marker({
              position: { lat: userLat, lng: userLng },
              map: map,
              title: 'Your Location',
              icon: {
                path: google.maps.SymbolPath.CIRCLE,
                scale: 12,
                fillColor: '#4285F4',
                fillOpacity: 1,
                strokeColor: '#fff',
                strokeWeight: 3,
              },
              zIndex: 9999,
            });
            console.log('MSPL: Blue dot created, starting focus...');
          } else if (map && map._isMapBox && window.mapboxgl) {
            if (window._msplUserMarker) window._msplUserMarker.remove();
            const el = document.createElement('div');
            el.style.cssText = 'width:20px;height:20px;border-radius:50%;background:#4285F4;border:3px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.3);';
            window._msplUserMarker = new mapboxgl.Marker(el)
              .setLngLat([userLng, userLat])
              .addTo(map);
            console.log('MSPL: MapBox blue dot created, starting focus...');
          } else {
            console.warn('MSPL: Map not ready. map:', !!map, 'isMapBox:', map?._isMapBox, 'google:', !!window.google?.maps);
          }
        } catch (e) { console.error('MSPL: Marker error:', e); }

        // Force map focus — runs OUTSIDE try/catch, 3 retries every 500ms
        let _focusCount = 0;
        const _focusTimer = setInterval(() => {
          _focusCount++;
          try {
            if (map && !map._isMapBox && window.google?.maps) {
              map.setCenter({ lat: userLat, lng: userLng });
              map.setZoom(12);
            } else if (map && map._isMapBox) {
              map.flyTo({ center: [userLng, userLat], zoom: 12 });
            }
            console.log('MSPL: Focus attempt', _focusCount, 'at', userLat, userLng);
          } catch (e) { console.error('MSPL: Focus error', _focusCount, e); }
          if (_focusCount >= 3) clearInterval(_focusTimer);
        }, 500);

        console.log('MSPL: Auto-detected user location, focus timer started');
      }, () => {
        console.log('MSPL: User denied location permission, keeping default sort');
      });
    }

    // Only ask for geolocation permission when the map scrolls into view.
    // If the storelocator container is present but never becomes visible (hidden in a
    // drawer, off-screen section, theme footer, etc.) we never prompt the customer.
    // Per-shop opt-out: shops in SKIP_AUTO_GEO_SHOPS never get the auto-prompt — only
    // the manual "Use My Location" button can request permission.
    const SKIP_AUTO_GEO_SHOPS = ['cold-dog-snack.myshopify.com', 'darshanapatel.myshopify.com'];
    const skipAutoGeo = SKIP_AUTO_GEO_SHOPS.includes(config?.shop || '');
    const mapElForObserver = document.getElementById('mspl-map');
    if (skipAutoGeo) {
      // Skip auto-geolocation entirely for opted-out shops
    } else if (!mapElForObserver) {
      // No map DOM yet — nothing to observe, skip auto-geolocation entirely
    } else if (typeof IntersectionObserver === 'undefined') {
      // Old browser fallback: fire directly (same as before)
      requestAutoLocation();
    } else {
      let autoLocRequested = false;
      const _obs = new IntersectionObserver((entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && !autoLocRequested) {
            autoLocRequested = true;
            _obs.disconnect();
            requestAutoLocation();
            break;
          }
        }
      }, { threshold: 0.1 });
      _obs.observe(mapElForObserver);
    }
  }

  function handleLocateMe() {
    if (!navigator.geolocation) {
      alert('Geolocation is not supported by your browser');
      return;
    }
    navigator.geolocation.getCurrentPosition((position) => {
      const userLat = position.coords.latitude;
      const userLng = position.coords.longitude;

      stores.forEach(store => {
        let dist = calculateDistance(userLat, userLng, parseFloat(store.mapLatitude), parseFloat(store.mapLongitude));
        if (window.MSPL_SETTINGS?.radiusUnit === 'miles') {
          dist = dist * 0.621371;
        }
        store.distance = dist;
      });
      stores.sort((a, b) => a.distance - b.distance);
      window._msplUserLocated = true; // Flag: user shared location — enable radius filtering

      // Apply radius filter after location shared
      const userRadius = parseFloat(document.getElementById('mspl-radius-slider')?.value) || 50;
      const nearbyStores = stores.filter(s => s.distance !== undefined ? s.distance <= userRadius : false);

      renderStoreListHTML(nearbyStores);
      updateMapMarkers(nearbyStores);

      // Show user's current location marker on map
      try {
        if (map && !map._isMapBox && window.google?.maps) {
          // Remove old user marker if exists
          if (window._msplUserMarker) window._msplUserMarker.setMap(null);
          window._msplUserMarker = new google.maps.Marker({
            position: { lat: userLat, lng: userLng },
            map: map,
            title: 'Your Location',
            icon: {
              path: google.maps.SymbolPath.CIRCLE,
              scale: 12,
              fillColor: '#4285F4',
              fillOpacity: 1,
              strokeColor: '#fff',
              strokeWeight: 3,
            },
            zIndex: 9999,
          });

          // Force center on user — retry 3 times to beat any animation/override
          window._msplUserLat = userLat;
          window._msplUserLng = userLng;
          let _locFocusCount = 0;
          const _locFocusTimer = setInterval(() => {
            _locFocusCount++;
            map.setCenter({ lat: userLat, lng: userLng });
            map.setZoom(12);
            console.log('MSPL: LocateMe focus attempt', _locFocusCount, 'at', userLat, userLng);
            if (_locFocusCount >= 3) clearInterval(_locFocusTimer);
          }, 500);
        } else if (map && map._isMapBox && window.mapboxgl) {
          // MapBox user marker
          if (window._msplUserMarker) window._msplUserMarker.remove();
          const el = document.createElement('div');
          el.style.cssText = 'width:20px;height:20px;border-radius:50%;background:#4285F4;border:3px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.3);';
          window._msplUserMarker = new mapboxgl.Marker(el)
            .setLngLat([userLng, userLat])
            .addTo(map);
          window._msplUserLat = userLat;
          window._msplUserLng = userLng;
          setTimeout(() => {
            map.flyTo({ center: [userLng, userLat], zoom: 12 });
            console.log('MSPL: handleLocateMe - MapBox centered on user');
          }, 300);
        }
      } catch (e) { console.warn('MSPL: User marker error:', e); }
    }, () => alert('Unable to retrieve your location'));
  }

  function calculateDistance(lat1, lon1, lat2, lon2) {
    const R = 6371; // km
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
      Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }

  // Resolve a storelocators.storeimage value to a full URL.
  // Legacy CI uploads were saved as bare filenames (e.g. "Logo1.png") in the
  // shared marker dir. New V2 uploads are saved with a "storeimages/" prefix.
  function getStoreImageUrl(filename) {
    if (!filename) return null;
    if (/^https?:\/\//i.test(filename)) return filename;
    const APP_HOST = 'https://storelocator.metizapps.com';
    if (filename.startsWith('storeimages/')) {
      return `${APP_HOST}/v2/uploads/${filename}`;
    }
    return `${APP_HOST}/v2/uploads/marker/${filename}`;
  }

  function renderStoreList(list) {
    const themeColor = window.MSPL_SETTINGS?.themeColor || '#d4a768';

    if (list.length === 0) return `<li class="mspl-sl-loading">${window.MSPL_SETTINGS?.placeNotFoundMsg || 'No stores found.'}</li>`;

    // Legacy-theme compatibility shim: a handful of merchants have theme.js
    // hooks bound to the old CI class names. Emit the old classes alongside
    // the v2 ones only for those shops so their existing integrations keep
    // working without any change on the merchant side.
    const isLegacyClassShop = config.shop === 'greenchickchop.myshopify.com';

    return list.map(store => {
      const lat = parseFloat(store.mapLatitude);
      const lng = parseFloat(store.mapLongitude);
      const hasValidCoords = !isNaN(lat) && !isNaN(lng) && !(lat === 0 && lng === 0);
      const initial = store.storename ? store.storename.charAt(0).toUpperCase() : 'S';
      const imgUrl = getStoreImageUrl(store.storeimage);
      const avatarHtml = imgUrl
        ? `<div class="mspl-store-avatar mspl-store-avatar--image" style="color: ${themeColor};"><img src="${imgUrl}" alt="" loading="lazy" onerror="this.parentElement.classList.remove('mspl-store-avatar--image'); this.remove();" /><span>${initial}</span></div>`
        : `<div class="mspl-store-avatar" style="color: ${themeColor};">${initial}</div>`;

      return `
      <li class="mspl-sl-item${isLegacyClassShop ? ' list-group-item' : ''}" data-id="${store.id}" onclick="window.MSPL_track && window.MSPL_track('store-view', ${store.id}); ${hasValidCoords ? `window.MSPL_LOCATOR_PAN_TO(${store.id})` : ''}">
        ${avatarHtml}
        <div class="mspl-store-details">
            <div class="mspl-sl-item-title${isLegacyClassShop ? ' titleXss' : ''}">${store.storename || 'Unnamed Store'}</div>
            <div class="mspl-sl-item-address${isLegacyClassShop ? ' full_address' : ''}">
              ${[store.address, store.address2].filter(Boolean).join(', ')}<br>
              ${[store.cityname, store.state_id, store.zipcode, store.country].filter(Boolean).join(', ')}
            </div>
            ${store.hour_of_operation ? `<div style="font-size:12px; color:#555; margin-top:2px;">&#128339; ${store.hour_of_operation}</div>` : ''}
            ${store.phone ? `<div style="font-size:12px; color:#555;">&#128222; ${store.phone}</div>` : ''}
            ${store.distance !== undefined ? `<div style="font-size:12px; color:green; margin-top:4px;">${store.distance.toFixed(1)} ${window.MSPL_SETTINGS?.radiusUnit || 'km'} away</div>` : ''}
            ${hasValidCoords
              ? `<a href="https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}" target="_blank" class="mspl-get-direction-btn" style="color: ${themeColor}" onclick="event.stopPropagation(); window.MSPL_track && window.MSPL_track('direction-click', ${store.id});">${window.MSPL_SETTINGS?.getDirectionLabel || 'Get Direction'} &rsaquo;</a>`
              : `<span style="font-size:11px; color:#f59e0b;">&#9888; Location not set in admin</span>`
            }
        </div>
      </li>`;
    }).join('');
  }

  function renderStoreListHTML(list) {
    const el = document.getElementById('mspl-store-list');
    if (el) el.innerHTML = renderStoreList(list);
  }

  function updateMapMarkers(filteredStores) {
    if (!map) return;

    // MapBox path
    if (map._isMapBox) {
      updateMapBoxMarkers(filteredStores);
      return;
    }

    // Clear existing
    if (window.msplMarkers) {
      window.msplMarkers.forEach(marker => marker.setMap(null));
    }
    window.msplMarkers = []; // Reset global

    const bounds = new google.maps.LatLngBounds();
    let validMarkers = 0;

    filteredStores.forEach(store => {
      const lat = parseFloat(store.mapLatitude);
      const lng = parseFloat(store.mapLongitude);

      // Filter out invalid or 0,0 coordinates
      if (isNaN(lat) || isNaN(lng) || (lat === 0 && lng === 0)) return;

      const markerColor = window.MSPL_SETTINGS?.markerColor || '#d4a768';
      let markerOptions = {
        position: { lat, lng },
        map: map,
        title: store.storename
      };

      if (markerColor.startsWith('/') || markerColor.startsWith('http') || markerColor.startsWith('data:')) {
        let iconUrl = markerColor;
        // Check if relative path, prepend origin (avoid double /v2/)
        if (markerColor.startsWith('/') && !markerColor.startsWith('http')) {
          iconUrl = window.location.origin + markerColor;
        }

        markerOptions.icon = {
          url: iconUrl,
          scaledSize: new google.maps.Size(25, 25)
        };
      } else {
        // SVG Pin
        markerOptions.icon = {
          path: "M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z",
          fillColor: markerColor,
          fillOpacity: 1,
          strokeWeight: 1,
          strokeColor: '#ffffff',
          scale: 1.5,
          anchor: new google.maps.Point(12, 24),
        };
      }

      const marker = new google.maps.Marker(markerOptions);

      marker.addListener('click', () => {
        if (window.MSPL_track) window.MSPL_track('store-view', store.id);
        openInfoWindow(store, marker);
      });

      window.msplMarkers.push(marker);
      bounds.extend({ lat, lng });
      validMarkers++;
    });

    // Zoom-aware clustering: collapse markers into count bubbles at low zoom.
    // Uses @googlemaps/markerclusterer if available; silently falls back to
    // individual markers if the library didn't load.
    if (window.msplCluster) { window.msplCluster.clearMarkers(); window.msplCluster = null; }
    if (window.markerClusterer && window.markerClusterer.MarkerClusterer && window.msplMarkers.length > 1) {
      const clusterColor = window.MSPL_SETTINGS?.themeColor || window.MSPL_SETTINGS?.markerColor || '#d4a768';
      // If markerColor is an image URL, themeColor is what we want for cluster bubbles — never an image
      const clusterFill = (typeof clusterColor === 'string' && !clusterColor.startsWith('/') && !clusterColor.startsWith('http') && !clusterColor.startsWith('data:'))
        ? clusterColor
        : (window.MSPL_SETTINGS?.themeColor || '#d4a768');

      const renderer = {
        render: ({ count, position }) => {
          // Pulse-rings LIVE style — two expanding ripples in brand colour + solid core.
          // Overall SVG canvas is ~1.7× the core so ripples at max-expansion still fit.
          const coreSize = count < 10 ? 40 : count < 50 ? 48 : count < 200 ? 56 : 64;
          const canvas = Math.round(coreSize * 1.7);
          const cx = canvas / 2;
          const cy = canvas / 2;
          const coreR = coreSize / 2;
          const coreInner = coreR - 2;         // inside white ring
          const rippleMax1 = coreR * 1.55;     // outer ripple max
          const rippleMax2 = coreR * 1.35;     // second ripple max (smaller)
          const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${canvas}" height="${canvas}" viewBox="0 0 ${canvas} ${canvas}">
            <circle cx="${cx}" cy="${cy}" r="${coreR}" fill="${clusterFill}" fill-opacity="0.4">
              <animate attributeName="r" values="${coreR};${rippleMax1};${coreR}" dur="2.4s" repeatCount="indefinite"/>
              <animate attributeName="fill-opacity" values="0.5;0;0.5" dur="2.4s" repeatCount="indefinite"/>
            </circle>
            <circle cx="${cx}" cy="${cy}" r="${coreR}" fill="${clusterFill}" fill-opacity="0.5">
              <animate attributeName="r" values="${coreR};${rippleMax2};${coreR}" dur="2.4s" begin="0.6s" repeatCount="indefinite"/>
              <animate attributeName="fill-opacity" values="0.6;0;0.6" dur="2.4s" begin="0.6s" repeatCount="indefinite"/>
            </circle>
            <circle cx="${cx}" cy="${cy}" r="${coreInner}" fill="${clusterFill}" fill-opacity="1"/>
          </svg>`;
          return new google.maps.Marker({
            position,
            icon: {
              url: 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(svg),
              scaledSize: new google.maps.Size(canvas, canvas),
              anchor: new google.maps.Point(cx, cy),
            },
            label: { text: String(count), color: '#ffffff', fontSize: '14px', fontWeight: '700' },
            zIndex: 1000 + count,
          });
        },
      };
      window.msplCluster = new window.markerClusterer.MarkerClusterer({ map, markers: window.msplMarkers, renderer });
    }

    // Fit bounds if we have valid markers
    // Note: fitBounds is also called outside, but updating it here ensures new markers are fitted?
    // Actually, `handleSearch` calls `fitBounds`. We should update `fitBounds` logic too.
  }

  function openInfoWindow(store, marker) {
    if (activeInfoWindow) activeInfoWindow.close();

    const themeColor = window.MSPL_SETTINGS?.themeColor || '#d4a768';
    const fullAddr = [store.address, store.address2, store.cityname, store.state_id, store.zipcode, store.country].filter(Boolean).join(', ');
    const _imgUrl = getStoreImageUrl(store.storeimage);
    const _imgHtml = _imgUrl ? `<img src="${_imgUrl}" alt="" loading="lazy" onerror="this.style.display='none'" style="width:100%;height:140px;object-fit:cover;border-radius:4px;margin-bottom:8px;display:block;" />` : '';
    const content = `
        <div style="padding: 10px; max-width: 280px; font-family: ${window.MSPL_SETTINGS?.customFontFamily || 'inherit'}">
         ${_imgHtml}
         <h4 style="margin: 0 0 8px; color: ${themeColor}; font-weight:bold; font-size:15px;">${store.storename}</h4>
         <p style="margin: 0 0 4px; font-size: 13px; color: #333; line-height:1.5;">&#128205; ${fullAddr}</p>
         ${store.hour_of_operation ? `<p style="margin: 0 0 4px; font-size: 12px; color: #555;">&#128339; ${store.hour_of_operation}</p>` : ''}
         ${store.phone ? `<p style="margin: 0 0 4px; font-size: 12px; color: #555;">&#128222; ${store.phone}</p>` : ''}
         ${store.email ? `<p style="margin: 0 0 4px; font-size: 12px; color: #555;">&#9993; ${store.email}</p>` : ''}
         <a href="https://www.google.com/maps/dir/?api=1&destination=${store.mapLatitude},${store.mapLongitude}" target="_blank" onclick="window.MSPL_track && window.MSPL_track('direction-click', ${store.id});" style="display:inline-block; margin-top:8px; padding:6px 14px; background:${themeColor}; color:#fff; font-weight:bold; text-decoration:none; border-radius:4px; font-size:13px;">
           ${window.MSPL_SETTINGS?.getDirectionLabel || 'Get Direction'} &rsaquo;
         </a>
       </div>
      `;

    infoWindow.setContent(content);
    infoWindow.open(map, marker);
    activeInfoWindow = infoWindow;
  }

  function handleSearch(e) {
    const query = e.target.value.toLowerCase();

    // Log Search (Debounced)
    clearTimeout(searchTimeout);
    searchTimeout = setTimeout(() => {
      logSearch(query);
    }, 2000);

    const mapSearchMode = window.MSPL_SETTINGS?.mapSearch || 'location';
    const radius = parseFloat(document.getElementById('mspl-radius-slider')?.value) || 50;
    const enableRadius = window.MSPL_SETTINGS?.enableRadius;

    let filtered;
    if (mapSearchMode === 'store' || mapSearchMode === 'store_name') {
      // STORE MODE: text filter by store name, address, city, zipcode
      filtered = stores.filter(store => {
        if (!query) return true;
        const q = query.toLowerCase();
        return (store.storename && store.storename.toLowerCase().includes(q)) ||
               (store.address && store.address.toLowerCase().includes(q)) ||
               (store.cityname && store.cityname.toLowerCase().includes(q)) ||
               (store.zipcode && store.zipcode.toLowerCase().includes(q));
      });
    } else {
      // LOCATION MODE: geocode the query → pan map → show nearest stores
      filtered = [...stores]; // show all stores, geocode will re-sort
      if (query && window.google?.maps?.Geocoder) {
        clearTimeout(window._msplLocationSearchTimeout);
        window._msplLocationSearchTimeout = setTimeout(() => {
          window.MSPL_geocode(query, (results, status) => {
            if (status === 'OK' && results[0]) {
              const loc = results[0].geometry.location;
              const gLat = loc.lat();
              const gLng = loc.lng();
              // Calculate distances from searched location
              stores.forEach(s => {
                let dist = calculateDistance(gLat, gLng, parseFloat(s.mapLatitude), parseFloat(s.mapLongitude));
                if (window.MSPL_SETTINGS?.radiusUnit === 'miles') dist = dist * 0.621371;
                s.distance = dist;
              });
              stores.sort((a, b) => {
                const da = (typeof a.distance === 'number' && !isNaN(a.distance)) ? a.distance : Infinity;
                const db = (typeof b.distance === 'number' && !isNaN(b.distance)) ? b.distance : Infinity;
                return da - db;
              });
              // Pan map to searched location
              try {
                if (map && !map._isMapBox && window.google?.maps) {
                  map.setCenter({ lat: gLat, lng: gLng });
                  map.setZoom(12);
                } else if (map && map._isMapBox) {
                  map.flyTo({ center: [gLng, gLat], zoom: 12 });
                }
              } catch (e) {}
              // Re-render with sorted stores
              renderStoreListHTML(stores);
              try { if (map) { updateMapMarkers(stores); } } catch (e) {}
            }
          });
        }, 300);
      }
    }

    // Filter by state dropdown
    const selectedState = document.getElementById('mspl-state-filter')?.value;
    if (selectedState) {
      filtered = filtered.filter(s => String(s.state_id) === selectedState);
    }

    // Filter by city dropdown
    const selectedCity = document.getElementById('mspl-city-filter')?.value;
    if (selectedCity) {
      filtered = filtered.filter(s => s.cityname === selectedCity);
    }

    // Filter by search filter checkboxes
    const checkedCbs = [...document.querySelectorAll('.mspl-filter-cb:checked')];
    const checkedIds = checkedCbs.map(cb => String(cb.value));
    const checkedNames = checkedCbs.map(cb => (cb.parentElement?.textContent || '').trim().toLowerCase());
    if (checkedIds.length > 0) {
      filtered = filtered.filter(s => {
        if (!s.searchFitler) return false;
        const parts = s.searchFitler.split(',').map(f => f.trim());
        return parts.some(p => {
          const id = p.split('@')[0].trim();
          const name = p.includes('@') ? p.split('@')[1].trim().toLowerCase() : p.trim().toLowerCase();
          // Match by ID or by name
          return checkedIds.includes(id) || checkedNames.includes(name);
        });
      });
    }

    // Filter by radius if enabled — but skip when user is doing a store-name
    // text search (store mode is location-agnostic; a match by name/city should
    // be surfaced regardless of distance from any reference point).
    const isStoreMode = (mapSearchMode === 'store' || mapSearchMode === 'store_name');
    if (enableRadius && !(isStoreMode && query)) {
      // If distances not calculated yet, calculate from default/first store location
      const hasDistances = filtered.some(s => s.distance !== undefined);
      if (!hasDistances) {
        let refLat = parseFloat(window.MSPL_SETTINGS?.defaultLat) || 0;
        let refLng = parseFloat(window.MSPL_SETTINGS?.defaultLng) || 0;

        // Fallback: use first store with valid coords as reference point
        if (refLat === 0 && refLng === 0 && filtered.length > 0) {
          const firstValid = filtered.find(s => {
            const lt = parseFloat(s.mapLatitude);
            const lg = parseFloat(s.mapLongitude);
            return !isNaN(lt) && !isNaN(lg) && (lt !== 0 || lg !== 0);
          });
          if (firstValid) {
            refLat = parseFloat(firstValid.mapLatitude);
            refLng = parseFloat(firstValid.mapLongitude);
          }
        }

        if (refLat !== 0 || refLng !== 0) {
          filtered.forEach(s => {
            const sLat = parseFloat(s.mapLatitude) || 0;
            const sLng = parseFloat(s.mapLongitude) || 0;
            let dist = calculateDistance(refLat, refLng, sLat, sLng);
            if (window.MSPL_SETTINGS?.radiusUnit === 'miles') dist = dist * 0.621371;
            s.distance = dist;
          });
        }
      }
      // Filter by radius — always apply when the radius feature is enabled,
      // so that merely dragging the slider visibly narrows the store list
      // even without a search query or "Find my location". Skipped only for
      // pincode queries (those are location-specific and handled separately
      // by the geocoder block below).
      const isPincodeQuery = /^\d{4,6}$/.test(query.trim());
      // Apply the radius filter ONLY when the customer has shared their location.
      // Otherwise the "distance" values are computed from an arbitrary fallback
      // reference (settings.defaultLat or the first valid store coords). Filtering
      // by that arbitrary point silently drops legitimate matches (e.g. the user
      // searches "Surat" but the first store happens to be in Mumbai → all Surat
      // stores fall outside the 20 km radius and the list goes empty).
      if (!isPincodeQuery && window._msplUserLocated) {
        filtered = filtered.filter(s => {
          if (s.distance !== undefined) return s.distance <= radius;
          return false;
        });
      }
    }

    const hideOnLoad = !!window.MSPL_SETTINGS?.hideOnLoad;
    if (query === '' && hideOnLoad && !enableRadius) {
      // If clearing search and hideOnLoad is on, revert to hidden? 
      // React logic simplifies this. Let's just render matches.
      // Re-read requirement: "Starts with empty... Shows list/markers only after search".
    }

    // Sort by distance (nearest first) if distances are calculated
    if (filtered.some(s => s.distance !== undefined)) {
      filtered.sort((a, b) => {
        const da = (typeof a.distance === 'number' && !isNaN(a.distance)) ? a.distance : Infinity;
        const db = (typeof b.distance === 'number' && !isNaN(b.distance)) ? b.distance : Infinity;
        return da - db;
      });
    }

    // If searching by pincode/zipcode, geocode it and show nearest stores
    const isPincode = /^\d{4,6}$/.test(query.trim());
    if (isPincode && window.google?.maps?.Geocoder) {
      clearTimeout(window._msplGeocodeTimeout);
      window._msplGeocodeTimeout = setTimeout(() => {
        // If pincode matched some stores, use those. Otherwise use ALL stores (nearest from pincode)
        const storeList = filtered.length > 0 ? filtered : [...stores];
        window.MSPL_geocode(query.trim(), (results, status) => {
          if (status === 'OK' && results[0]) {
            const loc = results[0].geometry.location;
            const gLat = loc.lat();
            const gLng = loc.lng();
            storeList.forEach(s => {
              let dist = calculateDistance(gLat, gLng, parseFloat(s.mapLatitude), parseFloat(s.mapLongitude));
              if (window.MSPL_SETTINGS?.radiusUnit === 'miles') dist = dist * 0.621371;
              s._pincodeDistance = dist;
            });
            storeList.sort((a, b) => (a._pincodeDistance ?? 99999) - (b._pincodeDistance ?? 99999));
            // Save original radius before changing, then auto-update slider
            const slider = document.getElementById('mspl-radius-slider');
            if (slider && !window._msplOriginalRadius) {
              window._msplOriginalRadius = slider.value;
            }
            const maxDist = Math.ceil(Math.max(...storeList.map(s => s._pincodeDistance || 0)));
            if (slider && maxDist > parseFloat(slider.value)) {
              slider.value = Math.min(maxDist + 10, parseFloat(slider.max) || 500);
              const val = document.getElementById('mspl-radius-value');
              if (val) val.innerText = `${slider.value} ${window.MSPL_SETTINGS?.radiusUnit || 'km'}`;
            }
            renderStoreListHTML(storeList);
            try {
              if (map) {
                updateMapMarkers(storeList);
                // Center map on pincode location + nearest stores
                if (!map._isMapBox && window.google?.maps) {
                  const bounds = new google.maps.LatLngBounds();
                  bounds.extend({ lat: gLat, lng: gLng }); // pincode location
                  storeList.slice(0, 5).forEach(s => {
                    const lt = parseFloat(s.mapLatitude);
                    const lg = parseFloat(s.mapLongitude);
                    if (!isNaN(lt) && !isNaN(lg) && (lt !== 0 || lg !== 0)) bounds.extend({ lat: lt, lng: lg });
                  });
                  map.fitBounds(bounds);
                } else {
                  fitBounds(storeList);
                }
              }
            } catch (err) {}
          }
        });
      }, 500);
    }

    // Search cleared → cancel pending geocode, reset radius, re-center on blue dot
    if (!query) {
      clearTimeout(window._msplGeocodeTimeout);
      // Reset radius slider to original value
      if (window._msplOriginalRadius) {
        const slider = document.getElementById('mspl-radius-slider');
        if (slider) {
          slider.value = window._msplOriginalRadius;
          const val = document.getElementById('mspl-radius-value');
          if (val) val.innerText = `${slider.value} ${window.MSPL_SETTINGS?.radiusUnit || 'km'}`;
        }
      }
      // Clean pincode distances
      stores.forEach(s => { delete s._pincodeDistance; });
    }

    renderStoreListHTML(filtered);
    try {
      if (map && window.google && window.google.maps) {
        updateMapMarkers(filtered);
        if (filtered.length > 0) {
          // fitBounds on filtered stores + include blue dot
          const bounds = new google.maps.LatLngBounds();
          if (window._msplUserLat && window._msplUserLng) {
            bounds.extend({ lat: window._msplUserLat, lng: window._msplUserLng });
          }
          filtered.forEach(s => {
            const lt = parseFloat(s.mapLatitude);
            const lg = parseFloat(s.mapLongitude);
            if (!isNaN(lt) && !isNaN(lg) && (lt !== 0 || lg !== 0)) bounds.extend({ lat: lt, lng: lg });
          });
          map.fitBounds(bounds);
        } else if (window._msplUserLat && window._msplUserLng) {
          // No stores in range → center on blue dot
          map.setCenter({ lat: window._msplUserLat, lng: window._msplUserLng });
          map.setZoom(12);
        }
      }
    } catch (err) {
      console.warn('MSPL: Map update error during search:', err);
    }
  }

  function fitBounds(list) {
    if (!map || list.length === 0) return;
    if (map._isMapBox) { fitMapBoxBounds(list); return; }
    const bounds = new google.maps.LatLngBounds();
    let valid = false;
    list.forEach(store => {
      const lat = parseFloat(store.mapLatitude);
      const lng = parseFloat(store.mapLongitude);
      if (!isNaN(lat) && !isNaN(lng) && (lat !== 0 || lng !== 0)) {
        bounds.extend({ lat, lng });
        valid = true;
      }
    });
    if (valid) map.fitBounds(bounds);
  }

  window.MSPL_LOCATOR_PAN_TO = function (id) {
    if (!map) return;
    const store = stores.find(s => s.id == id);
    if (store) {
      const lat = parseFloat(store.mapLatitude);
      const lng = parseFloat(store.mapLongitude);
      map.setCenter({ lat, lng });
      map.setZoom(15);
      // Find marker
      // We need to link marker to ID. 
      // We pushed markers to window.msplMarkers. Markers are google objects.
      // In updateMapMarkers loop: window.msplMarkers.push(marker).
      // We didn't store ID on marker object explicitly.
      // Let's rely on index? No, filtering changes index.
      // Let's iterate markers and check position? Or better, trigger click.
    }
  };

  // ========== MAPBOX FUNCTIONS ==========
  let mapboxMarkers = [];

  function initMapBox(token) {
    const defaultCenter = [72.5714, 23.0225]; // [lng, lat]
    let center = defaultCenter;

    if (window.MSPL_SETTINGS?.defaultLat && parseFloat(window.MSPL_SETTINGS.defaultLat) !== 0) {
      center = [parseFloat(window.MSPL_SETTINGS.defaultLng), parseFloat(window.MSPL_SETTINGS.defaultLat)];
    } else if (stores.length > 0) {
      const validStore = stores.find(s => {
        const lat = parseFloat(s.mapLatitude);
        const lng = parseFloat(s.mapLongitude);
        return !isNaN(lat) && !isNaN(lng) && !(lat === 0 && lng === 0);
      });
      if (validStore) center = [parseFloat(validStore.mapLongitude), parseFloat(validStore.mapLatitude)];
    }

    const mapboxStyles = {
      standard: 'mapbox://styles/mapbox/streets-v12',
      silver: 'mapbox://styles/mapbox/light-v11',
      retro: 'mapbox://styles/mapbox/outdoors-v12',
      dark: 'mapbox://styles/mapbox/dark-v11',
      night: 'mapbox://styles/mapbox/dark-v11',
      aubergine: 'mapbox://styles/mapbox/dark-v11',
      satellite: 'mapbox://styles/mapbox/satellite-streets-v12',
    };
    const style = mapboxStyles[window.MSPL_SETTINGS?.mapStyle || 'standard'] || mapboxStyles.standard;

    mapboxgl.accessToken = token;
    map = new mapboxgl.Map({
      container: 'mspl-map',
      style: style,
      center: center,
      zoom: parseInt(window.MSPL_SETTINGS?.zoomLevel) || 12,
    });
    map.addControl(new mapboxgl.NavigationControl(), 'top-right');
    map.addControl(new mapboxgl.FullscreenControl(), 'top-right');
    map._isMapBox = true; // Flag for updateMapMarkers
  }

  function updateMapBoxMarkers(filteredStores) {
    // Clear old markers
    mapboxMarkers.forEach(m => m.remove());
    mapboxMarkers = [];

    const themeColor = window.MSPL_SETTINGS?.themeColor || '#d4a768';

    filteredStores.forEach(store => {
      const lat = parseFloat(store.mapLatitude);
      const lng = parseFloat(store.mapLongitude);
      if (isNaN(lat) || isNaN(lng) || (lat === 0 && lng === 0)) return;

      // Create marker element
      const el = document.createElement('div');
      el.style.cssText = `width:28px;height:36px;cursor:pointer;`;
      el.innerHTML = `<svg viewBox="0 0 24 24" fill="${themeColor}" stroke="#fff" stroke-width="1"><path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"/></svg>`;

      const _mbImgUrl = getStoreImageUrl(store.storeimage);
      const _mbImgHtml = _mbImgUrl ? `<img src="${_mbImgUrl}" alt="" loading="lazy" onerror="this.style.display='none'" style="width:100%;height:120px;object-fit:cover;border-radius:4px;margin-bottom:6px;display:block;" />` : '';
      const popupHTML = `<div style="padding:8px;max-width:200px;">
        ${_mbImgHtml}
        <h4 style="margin:0 0 5px;color:${themeColor};font-weight:bold;font-size:14px;">${store.storename}</h4>
        <p style="margin:0 0 5px;font-size:12px;color:#555;">${store.address || ''}${store.cityname ? ', ' + store.cityname : ''}</p>
        <a href="https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}" target="_blank" onclick="window.MSPL_track && window.MSPL_track('direction-click', ${store.id});" style="font-size:12px;color:${themeColor};text-decoration:none;">
          ${window.MSPL_SETTINGS?.getDirectionLabel || 'Get Directions'} →
        </a>
      </div>`;

      const popup = new mapboxgl.Popup({ offset: 25 }).setHTML(popupHTML);
      const marker = new mapboxgl.Marker(el)
        .setLngLat([lng, lat])
        .setPopup(popup)
        .addTo(map);

      mapboxMarkers.push(marker);
    });
  }

  function fitMapBoxBounds(list) {
    if (!map || list.length === 0) return;
    const bounds = new mapboxgl.LngLatBounds();
    let valid = false;
    list.forEach(store => {
      const lat = parseFloat(store.mapLatitude);
      const lng = parseFloat(store.mapLongitude);
      if (!isNaN(lat) && !isNaN(lng) && (lat !== 0 || lng !== 0)) {
        bounds.extend([lng, lat]);
        valid = true;
      }
    });
    if (valid) map.fitBounds(bounds, { padding: 50, maxZoom: 15 });
  }
  // ========== END MAPBOX FUNCTIONS ==========

  function initMap() {
    const defaultCenter = { lat: 23.0225, lng: 72.5714 };
    let center = defaultCenter;

    // Def Center — use first store with valid (non-zero) coordinates
    if (window.MSPL_SETTINGS?.defaultLat && parseFloat(window.MSPL_SETTINGS.defaultLat) !== 0) {
      center = { lat: parseFloat(window.MSPL_SETTINGS.defaultLat), lng: parseFloat(window.MSPL_SETTINGS.defaultLng) };
    } else if (stores.length > 0) {
      const validStore = stores.find(s => {
        const lat = parseFloat(s.mapLatitude);
        const lng = parseFloat(s.mapLongitude);
        return !isNaN(lat) && !isNaN(lng) && !(lat === 0 && lng === 0);
      });
      if (validStore) {
        center = { lat: parseFloat(validStore.mapLatitude), lng: parseFloat(validStore.mapLongitude) };
      }
    }

    // Styles
    const mapStyles = {
      silver: [{ "elementType": "geometry", "stylers": [{ "color": "#f5f5f5" }] }, { "elementType": "labels.icon", "stylers": [{ "visibility": "off" }] }, { "elementType": "labels.text.fill", "stylers": [{ "color": "#616161" }] }, { "elementType": "labels.text.stroke", "stylers": [{ "color": "#f5f5f5" }] }, { "featureType": "administrative.land_parcel", "elementType": "labels.text.fill", "stylers": [{ "color": "#bdbdbd" }] }, { "featureType": "poi", "elementType": "geometry", "stylers": [{ "color": "#eeeeee" }] }, { "featureType": "poi", "elementType": "labels.text.fill", "stylers": [{ "color": "#757575" }] }, { "featureType": "poi.park", "elementType": "geometry", "stylers": [{ "color": "#e5e5e5" }] }, { "featureType": "poi.park", "elementType": "labels.text.fill", "stylers": [{ "color": "#9e9e9e" }] }, { "featureType": "road", "elementType": "geometry", "stylers": [{ "color": "#ffffff" }] }, { "featureType": "road.arterial", "elementType": "labels.text.fill", "stylers": [{ "color": "#757575" }] }, { "featureType": "road.highway", "elementType": "geometry", "stylers": [{ "color": "#dadada" }] }, { "featureType": "road.highway", "elementType": "labels.text.fill", "stylers": [{ "color": "#616161" }] }, { "featureType": "road.local", "elementType": "labels.text.fill", "stylers": [{ "color": "#9e9e9e" }] }, { "featureType": "transit.line", "elementType": "geometry", "stylers": [{ "color": "#e5e5e5" }] }, { "featureType": "transit.station", "elementType": "geometry", "stylers": [{ "color": "#eeeeee" }] }, { "featureType": "water", "elementType": "geometry", "stylers": [{ "color": "#c9c9c9" }] }, { "featureType": "water", "elementType": "labels.text.fill", "stylers": [{ "color": "#9e9e9e" }] }],
      retro: [{ "elementType": "geometry", "stylers": [{ "color": "#ebe3cd" }] }, { "elementType": "labels.text.fill", "stylers": [{ "color": "#523735" }] }, { "elementType": "labels.text.stroke", "stylers": [{ "color": "#f5f1e6" }] }, { "featureType": "administrative", "elementType": "geometry.stroke", "stylers": [{ "color": "#c9b2a6" }] }, { "featureType": "administrative.land_parcel", "elementType": "geometry.stroke", "stylers": [{ "color": "#dcd2be" }] }, { "featureType": "administrative.land_parcel", "elementType": "labels.text.fill", "stylers": [{ "color": "#ae9e90" }] }, { "featureType": "landscape.natural", "elementType": "geometry", "stylers": [{ "color": "#dfd2ae" }] }, { "featureType": "poi", "elementType": "geometry", "stylers": [{ "color": "#dfd2ae" }] }, { "featureType": "poi", "elementType": "labels.text.fill", "stylers": [{ "color": "#93817c" }] }, { "featureType": "poi.park", "elementType": "geometry.fill", "stylers": [{ "color": "#a5b076" }] }, { "featureType": "poi.park", "elementType": "labels.text.fill", "stylers": [{ "color": "#447530" }] }, { "featureType": "road", "elementType": "geometry", "stylers": [{ "color": "#f5f1e6" }] }, { "featureType": "road.arterial", "elementType": "geometry", "stylers": [{ "color": "#fdfcf8" }] }, { "featureType": "road.highway", "elementType": "geometry", "stylers": [{ "color": "#f8c967" }] }, { "featureType": "road.highway", "elementType": "geometry.stroke", "stylers": [{ "color": "#e9bc62" }] }, { "featureType": "road.highway.controlled_access", "elementType": "geometry", "stylers": [{ "color": "#e98d58" }] }, { "featureType": "road.highway.controlled_access", "elementType": "geometry.stroke", "stylers": [{ "color": "#db8555" }] }, { "featureType": "road.local", "elementType": "labels.text.fill", "stylers": [{ "color": "#806b63" }] }, { "featureType": "transit.line", "elementType": "geometry", "stylers": [{ "color": "#dfd2ae" }] }, { "featureType": "transit.line", "elementType": "labels.text.fill", "stylers": [{ "color": "#8f7d77" }] }, { "featureType": "transit.line", "elementType": "labels.text.stroke", "stylers": [{ "color": "#ebe3cd" }] }, { "featureType": "transit.station", "elementType": "geometry", "stylers": [{ "color": "#dfd2ae" }] }, { "featureType": "water", "elementType": "geometry.fill", "stylers": [{ "color": "#b9d3c2" }] }, { "featureType": "water", "elementType": "labels.text.fill", "stylers": [{ "color": "#92998d" }] }],
      dark: [{ "elementType": "geometry", "stylers": [{ "color": "#212121" }] }, { "elementType": "labels.icon", "stylers": [{ "visibility": "off" }] }, { "elementType": "labels.text.fill", "stylers": [{ "color": "#757575" }] }, { "elementType": "labels.text.stroke", "stylers": [{ "color": "#212121" }] }, { "featureType": "administrative", "elementType": "geometry", "stylers": [{ "color": "#757575" }] }, { "featureType": "administrative.country", "elementType": "labels.text.fill", "stylers": [{ "color": "#9e9e9e" }] }, { "featureType": "administrative.land_parcel", "stylers": [{ "visibility": "off" }] }, { "featureType": "administrative.locality", "elementType": "labels.text.fill", "stylers": [{ "color": "#bdbdbd" }] }, { "featureType": "poi", "elementType": "labels.text.fill", "stylers": [{ "color": "#757575" }] }, { "featureType": "poi.park", "elementType": "geometry", "stylers": [{ "color": "#181818" }] }, { "featureType": "poi.park", "elementType": "labels.text.fill", "stylers": [{ "color": "#616161" }] }, { "featureType": "poi.park", "elementType": "labels.text.stroke", "stylers": [{ "color": "#1b1b1b" }] }, { "featureType": "road", "elementType": "geometry.fill", "stylers": [{ "color": "#2c2c2c" }] }, { "featureType": "road", "elementType": "labels.text.fill", "stylers": [{ "color": "#8a8a8a" }] }, { "featureType": "road.arterial", "elementType": "geometry", "stylers": [{ "color": "#373737" }] }, { "featureType": "road.highway", "elementType": "geometry", "stylers": [{ "color": "#3c3c3c" }] }, { "featureType": "road.highway.controlled_access", "elementType": "geometry", "stylers": [{ "color": "#4e4e4e" }] }, { "featureType": "road.local", "elementType": "labels.text.fill", "stylers": [{ "color": "#616161" }] }, { "featureType": "transit", "elementType": "labels.text.fill", "stylers": [{ "color": "#757575" }] }, { "featureType": "water", "elementType": "geometry", "stylers": [{ "color": "#000000" }] }, { "featureType": "water", "elementType": "labels.text.fill", "stylers": [{ "color": "#3d3d3d" }] }],
      night: [{ "elementType": "geometry", "stylers": [{ "color": "#242f3e" }] }, { "elementType": "labels.text.stroke", "stylers": [{ "color": "#242f3e" }] }, { "elementType": "labels.text.fill", "stylers": [{ "color": "#746855" }] }, { "featureType": "administrative.locality", "elementType": "labels.text.fill", "stylers": [{ "color": "#d59563" }] }, { "featureType": "poi", "elementType": "labels.text.fill", "stylers": [{ "color": "#d59563" }] }, { "featureType": "poi.park", "elementType": "geometry", "stylers": [{ "color": "#263c3f" }] }, { "featureType": "poi.park", "elementType": "labels.text.fill", "stylers": [{ "color": "#6b9a76" }] }, { "featureType": "road", "elementType": "geometry", "stylers": [{ "color": "#38414e" }] }, { "featureType": "road", "elementType": "geometry.stroke", "stylers": [{ "color": "#212a37" }] }, { "featureType": "road", "elementType": "labels.text.fill", "stylers": [{ "color": "#9ca5b3" }] }, { "featureType": "road.highway", "elementType": "geometry", "stylers": [{ "color": "#746855" }] }, { "featureType": "road.highway", "elementType": "geometry.stroke", "stylers": [{ "color": "#1f2835" }] }, { "featureType": "road.highway", "elementType": "labels.text.fill", "stylers": [{ "color": "#f3d19c" }] }, { "featureType": "transit", "elementType": "geometry", "stylers": [{ "color": "#2f3948" }] }, { "featureType": "transit.station", "elementType": "labels.text.fill", "stylers": [{ "color": "#d59563" }] }, { "featureType": "water", "elementType": "geometry", "stylers": [{ "color": "#17263c" }] }, { "featureType": "water", "elementType": "labels.text.fill", "stylers": [{ "color": "#515c6d" }] }, { "featureType": "water", "elementType": "labels.text.stroke", "stylers": [{ "color": "#17263c" }] }],
      aubergine: [{ "elementType": "geometry", "stylers": [{ "color": "#1d2c4d" }] }, { "elementType": "labels.text.fill", "stylers": [{ "color": "#8ec3b9" }] }, { "elementType": "labels.text.stroke", "stylers": [{ "color": "#1a3646" }] }, { "featureType": "administrative.country", "elementType": "geometry.stroke", "stylers": [{ "color": "#4b6878" }] }, { "featureType": "administrative.land_parcel", "elementType": "labels.text.fill", "stylers": [{ "color": "#64779e" }] }, { "featureType": "administrative.province", "elementType": "geometry.stroke", "stylers": [{ "color": "#4b6878" }] }, { "featureType": "landscape.man_made", "elementType": "geometry.stroke", "stylers": [{ "color": "#334e87" }] }, { "featureType": "landscape.natural", "elementType": "geometry", "stylers": [{ "color": "#023e58" }] }, { "featureType": "poi", "elementType": "geometry", "stylers": [{ "color": "#283d6a" }] }, { "featureType": "poi", "elementType": "labels.text.fill", "stylers": [{ "color": "#6f9ba5" }] }, { "featureType": "poi", "elementType": "labels.text.stroke", "stylers": [{ "color": "#1d2c4d" }] }, { "featureType": "poi.park", "elementType": "geometry.fill", "stylers": [{ "color": "#023e58" }] }, { "featureType": "poi.park", "elementType": "labels.text.fill", "stylers": [{ "color": "#3C7680" }] }, { "featureType": "road", "elementType": "geometry", "stylers": [{ "color": "#304a7d" }] }, { "featureType": "road", "elementType": "labels.text.fill", "stylers": [{ "color": "#98a5be" }] }, { "featureType": "road", "elementType": "labels.text.stroke", "stylers": [{ "color": "#1d2c4d" }] }, { "featureType": "road.highway", "elementType": "geometry", "stylers": [{ "color": "#2c6675" }] }, { "featureType": "road.highway", "elementType": "geometry.stroke", "stylers": [{ "color": "#255763" }] }, { "featureType": "road.highway", "elementType": "labels.text.fill", "stylers": [{ "color": "#b0d5ce" }] }, { "featureType": "road.highway", "elementType": "labels.text.stroke", "stylers": [{ "color": "#023e58" }] }, { "featureType": "transit", "elementType": "labels.text.fill", "stylers": [{ "color": "#98a5be" }] }, { "featureType": "transit", "elementType": "labels.text.stroke", "stylers": [{ "color": "#1d2c4d" }] }, { "featureType": "transit.line", "elementType": "geometry.fill", "stylers": [{ "color": "#283d6a" }] }, { "featureType": "transit.station", "elementType": "geometry", "stylers": [{ "color": "#3a4762" }] }, { "featureType": "water", "elementType": "geometry", "stylers": [{ "color": "#0e1626" }] }, { "featureType": "water", "elementType": "labels.text.fill", "stylers": [{ "color": "#4e6d70" }] }]
    };

    const selectedStyle = window.MSPL_SETTINGS?.mapStyle || 'standard';
    const styles = mapStyles[selectedStyle] || [];

    map = new google.maps.Map(document.getElementById("mspl-map"), {
      center: center,
      zoom: parseInt(window.MSPL_SETTINGS?.zoomLevel) || 12,
      mapTypeControl: true,
      fullscreenControl: true,
      streetViewControl: true,
      styles: styles
    });

    infoWindow = new google.maps.InfoWindow();
  }

  // ========== ZIPCODE WIDGET ==========
  async function initZipcode() {
    const zipcodeContainer = document.getElementById('storelocator_zipcode');
    if (!zipcodeContainer) return;

    console.log('MSPL: Zipcode widget found, initializing...');

    // Fetch store data if not already loaded
    let zipcodeStores = stores;
    let zipcodeSettings = window.MSPL_SETTINGS || {};

    if (!zipcodeStores.length) {
      try {
        const res = await fetch(`${API_BASE}/api/front/store-locator/?shop=${config.shop}&_t=${Date.now()}`, { cache: 'no-store' });
        const data = await res.json();
        zipcodeStores = data.stores || [];
        zipcodeSettings = data.settings || {};
      } catch (e) {
        console.error('MSPL: Zipcode data fetch failed:', e);
        return;
      }
    }

    const headerColor = zipcodeSettings.zipcodeHeaderColor || '#00013a';
    const addressColor = zipcodeSettings.zipcodeAddressColor || '#00013a';
    const findLabel = zipcodeSettings.findLabelZipcode || 'Find a Address';
    const labelMessage = zipcodeSettings.labelMessageZipcode || 'Enter your postcode above to find store/location closest to you';
    const noAddressLabel = zipcodeSettings.noAddressLabel || 'No Address Found.';

    // Render zipcode search form
    zipcodeContainer.innerHTML = `
      <style>
        .mspl-zc-wrap{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;max-width:600px;margin:0 auto;padding:20px}
        .mspl-zc-title{font-size:18px;font-weight:700;color:${headerColor};margin-bottom:8px}
        .mspl-zc-subtitle{font-size:14px;color:#666;margin-bottom:16px}
        .mspl-zc-form{display:flex;gap:8px;margin-bottom:20px}
        .mspl-zc-input{flex:1;padding:10px 14px;border:1px solid #ddd;border-radius:8px;font-size:14px;outline:none}
        .mspl-zc-input:focus{border-color:${headerColor}}
        .mspl-zc-btn{padding:10px 20px;background:${headerColor};color:#fff;border:none;border-radius:8px;font-size:14px;font-weight:600;cursor:pointer}
        .mspl-zc-btn:hover{opacity:0.9}
        .mspl-zc-results{display:flex;flex-direction:column;gap:12px}
        .mspl-zc-item{padding:14px;border:1px solid #eee;border-radius:8px;background:#fafafa}
        .mspl-zc-item-name{font-size:16px;font-weight:700;color:${headerColor};margin-bottom:4px}
        .mspl-zc-item-addr{font-size:13px;color:${addressColor};line-height:1.5}
        .mspl-zc-empty{padding:20px;text-align:center;color:#999;font-size:14px}
      </style>
      <div class="mspl-zc-wrap">
        <div class="mspl-zc-title">${findLabel}</div>
        <div class="mspl-zc-subtitle">${labelMessage}</div>
        <div class="mspl-zc-form">
          <input type="text" id="mspl-zc-input" class="mspl-zc-input" placeholder="Enter zipcode or keyword...">
          <button id="mspl-zc-btn" class="mspl-zc-btn">Search</button>
        </div>
        <div id="mspl-zc-results" class="mspl-zc-results"></div>
      </div>
    `;

    const zcInput = document.getElementById('mspl-zc-input');
    const zcBtn = document.getElementById('mspl-zc-btn');
    const zcResults = document.getElementById('mspl-zc-results');

    function searchZipcode() {
      const query = (zcInput.value || '').toLowerCase().trim();
      if (!query) { zcResults.innerHTML = ''; return; }

      const filtered = zipcodeStores.filter(s => {
        return (s.keyword && s.keyword.toLowerCase().includes(query)) ||
               (s.zipcode && s.zipcode.toLowerCase().includes(query)) ||
               (s.address && s.address.toLowerCase().includes(query)) ||
               (s.cityname && s.cityname.toLowerCase().includes(query)) ||
               (s.storename && s.storename.toLowerCase().includes(query));
      });

      if (filtered.length === 0) {
        zcResults.innerHTML = `<div class="mspl-zc-empty">${noAddressLabel}</div>`;
        return;
      }

      zcResults.innerHTML = filtered.map(s => `
        <div class="mspl-zc-item">
          <div class="mspl-zc-item-name">${s.storename || ''}</div>
          <div class="mspl-zc-item-addr">
            ${s.address || ''}${s.cityname ? ', ' + s.cityname : ''}${s.state_id ? ', ' + s.state_id : ''}${s.zipcode ? ' ' + s.zipcode : ''}
            ${s.phone ? '<br>Phone: ' + s.phone : ''}
            ${s.email ? '<br>Email: ' + s.email : ''}
          </div>
        </div>
      `).join('');
    }

    zcBtn.addEventListener('click', searchZipcode);
    zcInput.addEventListener('keyup', (e) => { if (e.key === 'Enter') searchZipcode(); });
  }
  // ========== END ZIPCODE WIDGET ==========

  // Bootstrap
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => { init(); initZipcode(); });
  } else {
    init();
    initZipcode();
  }

})();
// CI/CD test Tuesday 24 March 2026 03:25:02 PM IST
// CI/CD verify Wednesday 25 March 2026 05:49:41 PM IST
