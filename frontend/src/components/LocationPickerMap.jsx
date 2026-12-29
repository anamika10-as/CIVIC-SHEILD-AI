import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { LocateFixed } from 'lucide-react';
import { isValidLatLng } from '../lib/geolocation';

export const LocationPickerMap = ({
  latitude,
  longitude,
  accuracyMeters = null,
  userPosition = null,
  onPick,
  height = '240px',
}) => {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const pinMarkerRef = useRef(null);
  const userMarkerRef = useRef(null);
  const userCircleRef = useRef(null);
  const onPickRef = useRef(onPick);

  useEffect(() => {
    onPickRef.current = onPick;
  }, [onPick]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const hasInitial = isValidLatLng(latitude, longitude);
    // Neutral overview until real GPS coordinates or a manual pin are provided (no hardcoded Delhi default)
    const initialCenter = hasInitial ? [latitude, longitude] : [20.5937, 78.9629];

    const map = L.map(containerRef.current, {
      center: initialCenter,
      zoom: hasInitial ? 15 : 5,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(map);

    map.on('click', (e) => {
      onPickRef.current?.(e.latlng.lat, e.latlng.lng, 'map_picker');
    });

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      pinMarkerRef.current = null;
      userMarkerRef.current = null;
      userCircleRef.current = null;
    };
  }, []);

  // Update draggable incident marker
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (isValidLatLng(latitude, longitude)) {
      if (pinMarkerRef.current) {
        pinMarkerRef.current.setLatLng([latitude, longitude]);
      } else {
        const pinIcon = L.divIcon({
          className: '',
          iconSize: [28, 28],
          iconAnchor: [14, 14],
          html: `<div style="
            width:24px;height:24px;border-radius:9999px;background:#EF4444;
            border:3px solid #FFFFFF;box-shadow:0 3px 10px rgba(15,23,42,0.45);
            cursor:grab;
          "></div>`,
        });

        const marker = L.marker([latitude, longitude], {
          icon: pinIcon,
          draggable: true,
          zIndexOffset: 500,
        }).addTo(map);

        marker.bindTooltip('Drag to adjust incident location', {
          direction: 'top',
          offset: [0, -10],
        });

        marker.on('dragend', () => {
          const pos = marker.getLatLng();
          onPickRef.current?.(pos.lat, pos.lng, 'map_picker');
        });

        pinMarkerRef.current = marker;
      }
      map.setView([latitude, longitude], Math.max(map.getZoom(), 15));
    } else if (pinMarkerRef.current) {
      pinMarkerRef.current.remove();
      pinMarkerRef.current = null;
    }
  }, [latitude, longitude]);

  // Render blue current-user GPS marker + accuracy radius circle (never overrides incident pin)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const uLat = userPosition?.lat;
    const uLng = userPosition?.lng;
    const uAcc = userPosition?.accuracyMeters ?? accuracyMeters;

    if (isValidLatLng(uLat, uLng)) {
      if (userMarkerRef.current) {
        userMarkerRef.current.setLatLng([uLat, uLng]);
      } else {
        userMarkerRef.current = L.circleMarker([uLat, uLng], {
          radius: 7,
          color: '#FFFFFF',
          fillColor: '#0284C7',
          fillOpacity: 0.95,
          weight: 2.5,
        })
          .addTo(map)
          .bindTooltip('Your detected GPS location', { direction: 'bottom' });
      }

      if (typeof uAcc === 'number' && uAcc > 0) {
        const clampedRadius = Math.min(uAcc, 2500);
        if (userCircleRef.current) {
          userCircleRef.current.setLatLng([uLat, uLng]);
          userCircleRef.current.setRadius(clampedRadius);
        } else {
          userCircleRef.current = L.circle([uLat, uLng], {
            radius: clampedRadius,
            color: '#0284C7',
            fillColor: '#38BDF8',
            fillOpacity: 0.14,
            weight: 1.5,
            dashArray: '4 4',
          }).addTo(map);
        }
      }
    } else {
      userMarkerRef.current?.remove();
      userMarkerRef.current = null;
      userCircleRef.current?.remove();
      userCircleRef.current = null;
    }
  }, [userPosition?.lat, userPosition?.lng, userPosition?.accuracyMeters, accuracyMeters]);

  const recenterToUser = () => {
    const map = mapRef.current;
    if (!map) return;
    if (isValidLatLng(userPosition?.lat, userPosition?.lng)) {
      map.setView([userPosition.lat, userPosition.lng], 16);
    } else if (isValidLatLng(latitude, longitude)) {
      map.setView([latitude, longitude], 16);
    }
  };

  const canRecenter =
    isValidLatLng(userPosition?.lat, userPosition?.lng) || isValidLatLng(latitude, longitude);

  return (
    <div className="relative rounded-xl overflow-hidden border border-slate-300 bg-white">
      <div ref={containerRef} style={{ height }} className="w-full" />

      {canRecenter && (
        <button
          type="button"
          onClick={recenterToUser}
          title="Recenter map to my location"
          aria-label="Recenter map to my location"
          className="absolute bottom-9 right-2.5 z-[450] inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-900 shadow-md hover:bg-slate-100"
        >
          <LocateFixed className="w-3.5 h-3.5 text-teal-600" />
          Recenter
        </button>
      )}

      <div className="bg-slate-50 px-3 py-1.5 text-[11px] text-slate-600 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
        <span>Click the map or drag the red marker to adjust the exact incident location.</span>
        {userPosition && (
          <span className="inline-flex items-center gap-1 text-sky-700 font-medium">
            <span className="w-2 h-2 rounded-full bg-sky-600 inline-block" />
            Blue dot: GPS {userPosition.accuracyMeters ? `(±${userPosition.accuracyMeters}m)` : ''}
          </span>
        )}
      </div>
    </div>
  );
};
