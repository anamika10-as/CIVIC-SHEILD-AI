import React, { useState } from 'react';
import {
  LocateFixed,
  RefreshCw,
  MapPin,
  CheckCircle2,
  AlertTriangle,
  Search,
  Loader2,
  ShieldCheck,
  X,
} from 'lucide-react';
import { Button } from './ui/Button';
import { LocationPickerMap } from './LocationPickerMap';
import {
  LOW_ACCURACY_THRESHOLD_METERS,
  isValidLatLng,
  reverseGeocode,
  searchAddress,
} from '../lib/geolocation';

const STATUS_META = {
  idle: {
    label: 'Ready',
    cls: 'bg-slate-100 text-slate-700 border-slate-200',
    dot: 'bg-slate-400',
  },
  detecting: {
    label: 'Detecting GPS…',
    cls: 'bg-sky-50 text-sky-800 border-sky-200',
    dot: 'bg-sky-500 animate-pulse',
  },
  detected: {
    label: 'Location detected',
    cls: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    dot: 'bg-emerald-500',
  },
  denied: {
    label: 'Permission denied',
    cls: 'bg-amber-50 text-amber-800 border-amber-200',
    dot: 'bg-amber-500',
  },
  unavailable: {
    label: 'GPS unavailable',
    cls: 'bg-amber-50 text-amber-800 border-amber-200',
    dot: 'bg-amber-500',
  },
  timeout: {
    label: 'Request timed out',
    cls: 'bg-amber-50 text-amber-800 border-amber-200',
    dot: 'bg-amber-500',
  },
  unsupported: {
    label: 'Not supported',
    cls: 'bg-slate-100 text-slate-700 border-slate-300',
    dot: 'bg-slate-400',
  },
};

export const CurrentLocationCard = ({
  latitude,
  longitude,
  address,
  accuracyMeters,
  coordinateSource,
  locationConfirmed,
  gpsStatus,
  gpsMessage,
  geocodeNote,
  geocoding,
  userPosition,
  onRefreshGps,
  onManualChange,
  onAddressChange,
  onConfirmChange,
  onClear,
  compactMap = false,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState([]);
  const [searchError, setSearchError] = useState('');
  const [pinGeocoding, setPinGeocoding] = useState(false);

  const meta = STATUS_META[gpsStatus] || STATUS_META.idle;
  const hasCoords = isValidLatLng(latitude, longitude);
  const isLowAccuracy =
    coordinateSource === 'gps' &&
    typeof accuracyMeters === 'number' &&
    accuracyMeters > LOW_ACCURACY_THRESHOLD_METERS;

  const handleSearch = async () => {
    if (searchQuery.trim().length < 3) {
      setSearchError('Type at least 3 characters to search.');
      return;
    }
    setSearching(true);
    setSearchError('');
    const { results, error } = await searchAddress(searchQuery);
    setSearching(false);
    setSearchResults(results);
    if (error) setSearchError(error);
    else if (!results.length) setSearchError('No matching places found. Try a broader area or drag the map pin.');
  };

  const selectSearchResult = (item) => {
    setSearchResults([]);
    setSearchError('');
    setSearchQuery('');
    onManualChange?.({
      latitude: item.lat,
      longitude: item.lng,
      accuracyMeters: null,
      address: item.label,
      source: 'manual',
    });
  };

  const handleMapPick = async (lat, lng, src) => {
    const fixedLat = Number(lat.toFixed(6));
    const fixedLng = Number(lng.toFixed(6));
    onManualChange?.({
      latitude: fixedLat,
      longitude: fixedLng,
      accuracyMeters: null,
      address: null,
      source: src || 'map_picker',
    });
    setPinGeocoding(true);
    const { address: resolvedAddr } = await reverseGeocode(fixedLat, fixedLng);
    setPinGeocoding(false);
    if (resolvedAddr) {
      onAddressChange?.(resolvedAddr);
    }
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
      {/* Header */}
      <div className="px-4 py-3 bg-[#F4F7FB] border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-[#101D36] text-[#22D3C5] flex items-center justify-center shrink-0">
            <MapPin className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-xs font-bold text-[#0F172A] uppercase tracking-wide">
              Your Current Location
            </h3>
            <p className="text-[11px] text-slate-500">
              Used only for this report — never tracked in the background.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${meta.cls}`}
          >
            <span className={`w-2 h-2 rounded-full ${meta.dot}`} />
            {meta.label}
          </span>
          <Button
            type="button"
            size="sm"
            variant="white"
            loading={gpsStatus === 'detecting'}
            onClick={onRefreshGps}
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh My Location
          </Button>
        </div>
      </div>

      <div className="p-4 space-y-3">
        {/* Status / Permission / Error Feedback */}
        {gpsMessage && (
          <div
            role="status"
            className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900 flex items-start gap-2"
          >
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
            <span>{gpsMessage}</span>
          </div>
        )}

        {isLowAccuracy && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900 flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
            <span>
              Low GPS accuracy detected (±{accuracyMeters} m). Please drag the red pin on the map
              or search your address to refine the exact incident spot.
            </span>
          </div>
        )}

        {geocodeNote && (
          <p className="text-[11px] text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5">
            {geocodeNote}
          </p>
        )}

        {/* Detected Coordinates Summary */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-2">
            <p className="text-[10px] text-slate-500 uppercase font-semibold">Latitude</p>
            <p className="font-mono font-bold text-[#0F172A] mt-0.5">
              {hasCoords ? latitude.toFixed(6) : '—'}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-2">
            <p className="text-[10px] text-slate-500 uppercase font-semibold">Longitude</p>
            <p className="font-mono font-bold text-[#0F172A] mt-0.5">
              {hasCoords ? longitude.toFixed(6) : '—'}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-2">
            <p className="text-[10px] text-slate-500 uppercase font-semibold">Accuracy</p>
            <p className="font-mono font-bold text-[#0F172A] mt-0.5">
              {typeof accuracyMeters === 'number' && accuracyMeters > 0
                ? `±${accuracyMeters} m`
                : coordinateSource === 'manual' || coordinateSource === 'map_picker'
                ? 'Manual pin'
                : '—'}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-2">
            <p className="text-[10px] text-slate-500 uppercase font-semibold">Source</p>
            <p className="font-bold text-teal-700 mt-0.5">
              {coordinateSource === 'gps'
                ? 'GPS'
                : coordinateSource === 'manual'
                ? 'Address Search'
                : coordinateSource === 'map_picker'
                ? 'Map Pin'
                : 'Not set'}
            </p>
          </div>
        </div>

        {/* Address Search */}
        <div className="space-y-1.5">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleSearch();
                  }
                }}
                placeholder="Search street, landmark, or area…"
                className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-xs"
              />
            </div>
            <Button type="button" size="sm" variant="secondary" loading={searching} onClick={handleSearch}>
              Search
            </Button>
          </div>

          {searchError && <p className="text-[11px] text-amber-700">{searchError}</p>}

          {searchResults.length > 0 && (
            <div className="rounded-lg border border-slate-200 bg-white divide-y divide-slate-100 shadow-sm max-h-44 overflow-y-auto">
              {searchResults.map((item, idx) => (
                <button
                  key={`${item.lat}-${item.lng}-${idx}`}
                  type="button"
                  onClick={() => selectSearchResult(item)}
                  className="w-full text-left px-3 py-2 text-xs text-slate-700 hover:bg-teal-50 hover:text-teal-900"
                >
                  {item.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Readable Address Input */}
        <div>
          <label className="flex items-center justify-between text-[11px] font-semibold text-slate-700 mb-1">
            <span>Readable Address / Landmark</span>
            {(geocoding || pinGeocoding) && (
              <span className="inline-flex items-center gap-1 text-teal-700 font-normal">
                <Loader2 className="w-3 h-3 animate-spin" /> Resolving address…
              </span>
            )}
          </label>
          <input
            type="text"
            value={address}
            onChange={(e) => onAddressChange?.(e.target.value)}
            placeholder="Auto-filled from GPS or enter street / nearby landmark manually"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        {/* Interactive Map Preview */}
        <LocationPickerMap
          latitude={hasCoords ? latitude : null}
          longitude={hasCoords ? longitude : null}
          accuracyMeters={accuracyMeters}
          userPosition={userPosition}
          onPick={handleMapPick}
          height={compactMap ? '200px' : '250px'}
        />

        {/* Confirmation & Clear */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(locationConfirmed)}
              onChange={(e) => onConfirmChange?.(e.target.checked)}
              className="rounded border-slate-300"
            />
            <span className="inline-flex items-center gap-1 font-medium">
              {locationConfirmed ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <ShieldCheck className="w-3.5 h-3.5 text-slate-400" />
              )}
              Confirm this incident location is accurate
            </span>
          </label>

          {hasCoords && (
            <button
              type="button"
              onClick={onClear}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-emergency-600"
            >
              <X className="w-3.5 h-3.5" /> Clear pin
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
