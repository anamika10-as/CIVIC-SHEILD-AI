import { useState, useRef, useCallback, useEffect } from 'react';

export const GEOLOCATION_OPTIONS = {
  enableHighAccuracy: true,
  timeout: 15000,
  maximumAge: 0,
};

export const LOW_ACCURACY_THRESHOLD_METERS = 100;

export const isValidLatLng = (lat, lng) =>
  typeof lat === 'number' &&
  typeof lng === 'number' &&
  Number.isFinite(lat) &&
  Number.isFinite(lng) &&
  lat >= -90 &&
  lat <= 90 &&
  lng >= -180 &&
  lng <= 180;

export const reverseGeocode = async (lat, lng, signal) => {
  if (!isValidLatLng(lat, lng)) return { address: '', error: 'Invalid coordinates' };
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  const onAbort = () => controller.abort();
  signal?.addEventListener?.('abort', onAbort, { once: true });

  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
      lat
    )}&lon=${encodeURIComponent(lng)}&zoom=18&addressdetails=1`;
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) throw new Error(`Geocoding error (${res.status})`);
    const data = await res.json();
    return { address: data?.display_name || '', error: '' };
  } catch (err) {
    return {
      address: '',
      error:
        err?.name === 'AbortError'
          ? 'Address lookup timed out. You can enter the landmark manually.'
          : 'Could not look up street address (network unavailable). Coordinates are still saved.',
    };
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener?.('abort', onAbort);
  }
};

export const searchAddress = async (query) => {
  const trimmed = String(query || '').trim();
  if (trimmed.length < 3) return { results: [], error: '' };
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&q=${encodeURIComponent(
      trimmed
    )}`;
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) throw new Error(`Search error (${res.status})`);
    const rows = await res.json();
    const results = (Array.isArray(rows) ? rows : [])
      .map((r) => ({
        label: r.display_name || '',
        lat: Number(Number(r.lat).toFixed(6)),
        lng: Number(Number(r.lon).toFixed(6)),
      }))
      .filter((r) => isValidLatLng(r.lat, r.lng));
    return { results, error: '' };
  } catch {
    return {
      results: [],
      error: 'Address search is currently unavailable. Click or drag the marker on the map instead.',
    };
  } finally {
    clearTimeout(timeout);
  }
};

const mapGeolocationError = (err) => {
  if (!err) return { status: 'unavailable', message: 'Location could not be determined.' };
  switch (err.code) {
    case 1: // PERMISSION_DENIED
      return {
        status: 'denied',
        message:
          'Location permission denied. You can still submit a report by searching an address, dragging the map pin, or typing your landmark.',
      };
    case 2: // POSITION_UNAVAILABLE
      return {
        status: 'unavailable',
        message:
          'GPS position is currently unavailable on this device. Please select your location manually on the map or enter an address.',
      };
    case 3: // TIMEOUT
      return {
        status: 'timeout',
        message:
          'Location request timed out after 15 seconds. Tap "Refresh My Location" to retry or pin manually on the map.',
      };
    default:
      return {
        status: 'unavailable',
        message: 'Could not retrieve your current location. Select it manually below.',
      };
  }
};

/**
 * Automatic single-shot GPS detection hook.
 * - Requests navigator.geolocation.getCurrentPosition once on mount (if autoDetect is true).
 * - Never continuously tracks citizens in the background.
 * - Preserves manual overrides so late GPS callbacks never overwrite user-chosen coordinates.
 */
export const useAutoLocation = ({ autoDetect = true, onDetected } = {}) => {
  const [status, setStatus] = useState('idle'); // idle | detecting | detected | denied | unavailable | timeout | unsupported
  const [message, setMessage] = useState('');
  const [geocodeNote, setGeocodeNote] = useState('');
  const [userPosition, setUserPosition] = useState(null); // { lat, lng, accuracyMeters }
  const [geocoding, setGeocoding] = useState(false);

  const startedRef = useRef(false);
  const manualOverrideRef = useRef(false);
  const activeReqRef = useRef(0);
  const onDetectedRef = useRef(onDetected);

  useEffect(() => {
    onDetectedRef.current = onDetected;
  }, [onDetected]);

  const markManualOverride = useCallback(() => {
    manualOverrideRef.current = true;
  }, []);

  const detect = useCallback(({ force = false } = {}) => {
    if (!navigator.geolocation) {
      setStatus('unsupported');
      setMessage(
        'Your browser does not support GPS geolocation. Please search or pin your location manually.'
      );
      return;
    }

    if (force) {
      manualOverrideRef.current = false;
    }

    const reqId = ++activeReqRef.current;
    setStatus('detecting');
    setMessage('');
    setGeocodeNote('');

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        if (reqId !== activeReqRef.current) return;
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        const accuracyMeters = Number.isFinite(pos.coords.accuracy)
          ? Math.round(pos.coords.accuracy)
          : null;

        if (!isValidLatLng(lat, lng)) {
          setStatus('unavailable');
          setMessage('Device returned invalid GPS coordinates. Please select your location manually.');
          return;
        }

        const detectedPos = { lat, lng, accuracyMeters };
        setUserPosition(detectedPos);
        setStatus('detected');

        setGeocoding(true);
        const { address, error } = await reverseGeocode(lat, lng);
        if (reqId !== activeReqRef.current) return;
        setGeocoding(false);
        if (error) setGeocodeNote(error);

        // Preserve user's manual selection if they moved the pin while GPS/geocoding was running
        if (!manualOverrideRef.current || force) {
          onDetectedRef.current?.({
            latitude: lat,
            longitude: lng,
            accuracyMeters,
            address,
            source: 'gps',
          });
        }
      },
      (err) => {
        if (reqId !== activeReqRef.current) return;
        const mapped = mapGeolocationError(err);
        setStatus(mapped.status);
        setMessage(mapped.message);
      },
      GEOLOCATION_OPTIONS
    );
  }, []);

  useEffect(() => {
    if (autoDetect && !startedRef.current) {
      startedRef.current = true;
      detect({ force: false });
    }
    return () => {
      activeReqRef.current += 1;
    };
  }, [autoDetect, detect]);

  return {
    status,
    message,
    geocodeNote,
    geocoding,
    userPosition,
    isManualOverride: manualOverrideRef.current,
    detect,
    refreshLocation: () => detect({ force: true }),
    markManualOverride,
  };
};
