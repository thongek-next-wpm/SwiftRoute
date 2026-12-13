import { apiFetch } from '../api';

export const LOCAL_GMAPS_KEY_STORAGE = 'swiftroute_gmaps_api_key';

let loadPromise = null;
let loadedKey = null;
let cachedConfigPromise = null;

export function getLocalMapsApiKey() {
  try {
    return (localStorage.getItem(LOCAL_GMAPS_KEY_STORAGE) || '').trim();
  } catch {
    return '';
  }
}

export function setLocalMapsApiKey(key) {
  try {
    const clean = String(key || '').trim();
    if (clean) {
      localStorage.setItem(LOCAL_GMAPS_KEY_STORAGE, clean);
    } else {
      localStorage.removeItem(LOCAL_GMAPS_KEY_STORAGE);
    }
    cachedConfigPromise = null;
  } catch {
    // ignore storage errors
  }
}

export async function resolveGoogleMapsApiKey() {
  const localKey = getLocalMapsApiKey();
  if (localKey) return { apiKey: localKey, source: 'local_override' };

  const viteKey = String(import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '').trim();
  if (viteKey) return { apiKey: viteKey, source: 'frontend_env' };

  if (!cachedConfigPromise) {
    cachedConfigPromise = apiFetch('/maps/config').catch(() => ({ browser_api_key: null }));
  }
  const cfg = await cachedConfigPromise;
  if (cfg?.browser_api_key) {
    return { apiKey: String(cfg.browser_api_key).trim(), source: 'backend_env' };
  }

  return { apiKey: '', source: 'none' };
}

export function loadGoogleMapsScript(apiKey) {
  if (!apiKey) {
    return Promise.reject(new Error('NO_API_KEY'));
  }

  if (typeof window !== 'undefined' && window.google?.maps && loadedKey === apiKey) {
    return Promise.resolve(window.google.maps);
  }

  if (loadPromise && loadedKey === apiKey) {
    return loadPromise;
  }

  loadedKey = apiKey;
  loadPromise = new Promise((resolve, reject) => {
    const existing = document.getElementById('swiftroute-google-maps-sdk');
    if (existing) {
      existing.remove();
    }

    window.gm_authFailure = () => {
      reject(new Error('GOOGLE_MAPS_AUTH_FAILED'));
    };

    const script = document.createElement('script');
    script.id = 'swiftroute-google-maps-sdk';
    script.async = true;
    script.defer = true;
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&libraries=places,geometry&language=th&region=TH`;

    script.onload = () => {
      if (window.google?.maps) {
        resolve(window.google.maps);
      } else {
        reject(new Error('GOOGLE_MAPS_UNAVAILABLE'));
      }
    };
    script.onerror = () => {
      loadPromise = null;
      reject(new Error('GOOGLE_MAPS_LOAD_ERROR'));
    };

    document.head.appendChild(script);
  });

  return loadPromise;
}

/**
 * Pure-JS Google Encoded Polyline decoder (works even if geometry library isn't used).
 */
export function decodePolyline(encoded) {
  if (!encoded) return [];
  const points = [];
  let index = 0;
  let lat = 0;
  let lng = 0;

  while (index < encoded.length) {
    let shift = 0;
    let result = 0;
    let b;
    do {
      b = encoded.charCodeAt(index++) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20);
    const dlat = result & 1 ? ~(result >> 1) : result >> 1;
    lat += dlat;

    shift = 0;
    result = 0;
    do {
      b = encoded.charCodeAt(index++) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20);
    const dlng = result & 1 ? ~(result >> 1) : result >> 1;
    lng += dlng;

    points.push({ lat: lat / 1e5, lng: lng / 1e5 });
  }
  return points;
}
