import React, { useState } from 'react';
import { PhoneCall, AlertTriangle, ShieldAlert, CheckCircle2 } from 'lucide-react';
import { Layout } from '../../components/Layout';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { CurrentLocationCard } from '../../components/CurrentLocationCard';
import { useAutoLocation, isValidLatLng } from '../../lib/geolocation';
import { INCIDENT_CATEGORIES, OFFICIAL_HELPLINES } from '../../lib/constants';
import { api, getErrorMessage } from '../../lib/api';
import { useToast } from '../../context/ToastContext';
import { useLanguage } from '../../context/LanguageContext';

export const SosPage = () => {
  const toast = useToast();
  const { t } = useLanguage();
  const [category, setCategory] = useState('Medical emergency');
  const [description, setDescription] = useState('');
  const [address, setAddress] = useState('');
  const [coords, setCoords] = useState(null);
  const [locationConfirmed, setLocationConfirmed] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [sending, setSending] = useState(false);
  const [submittedId, setSubmittedId] = useState('');

  const gps = useAutoLocation({
    autoDetect: true,
    onDetected: ({ latitude, longitude, accuracyMeters, address: resolvedAddr }) => {
      setCoords({
        lat: latitude,
        lng: longitude,
        accuracy: accuracyMeters,
        source: 'gps',
      });
      if (resolvedAddr) setAddress((prev) => prev || resolvedAddr);
    },
  });

  const handleManualLocation = ({ latitude, longitude, accuracyMeters, address: nextAddr, source }) => {
    gps.markManualOverride();
    setCoords({ lat: latitude, lng: longitude, accuracy: accuracyMeters, source });
    if (nextAddr !== null && nextAddr !== undefined) setAddress(nextAddr);
  };

  const submitSos = async (e) => {
    e.preventDefault();
    if (sending || submittedId) return; // Prevent accidental duplicate SOS submission
    if (!confirmed) return toast.error('Please confirm before sending an SOS report.');
    setSending(true);
    try {
      const fd = new FormData();
      fd.append('title', `URGENT SOS: ${category}`);
      fd.append('category', category);
      fd.append('description', description.trim());
      fd.append('address', address.trim());
      fd.append('isSos', 'true');
      fd.append('coordinateSource', coords?.source || 'none');
      fd.append('locationConfirmed', String(Boolean(locationConfirmed)));
      if (coords && isValidLatLng(coords.lat, coords.lng)) {
        fd.append('latitude', String(coords.lat));
        fd.append('longitude', String(coords.lng));
        if (typeof coords.accuracy === 'number' && Number.isFinite(coords.accuracy)) {
          fd.append('coordinateAccuracyMeters', String(coords.accuracy));
        }
      }
      const { data } = await api.post('/incidents', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setSubmittedId(data.reportId);
      toast.success(`SOS report ${data.reportId} logged.`);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSending(false);
    }
  };

  return (
    <Layout title={t('sos.title')} subtitle={t('sos.subtitle')}>
      <div className="max-w-3xl mx-auto space-y-5">
        <div className="rounded-xl bg-emergency-600 text-white p-5 flex items-start gap-3">
          <ShieldAlert className="w-6 h-6 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h2 className="text-base font-bold">{t('sos.warningTitle')}</h2>
            <p className="text-xs text-emergency-100 leading-relaxed">{t('sos.warningBody')}</p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {OFFICIAL_HELPLINES.map((h) => (
            <a
              key={h.number}
              href={`tel:${h.number}`}
              className="bg-white rounded-xl border border-slate-200 hover:border-emergency-400 p-4 text-center shadow-card transition-colors"
            >
              <PhoneCall className="w-4 h-4 text-emergency-500 mx-auto mb-1" />
              <p className="text-xl font-extrabold text-navy-800">{h.number}</p>
              <p className="text-xs font-semibold text-navy-700">{h.label}</p>
              <p className="text-[10px] text-slate-500 mt-0.5">{h.desc}</p>
            </a>
          ))}
        </div>

        {submittedId ? (
          <Card className="p-6 text-center space-y-3">
            <CheckCircle2 className="w-10 h-10 text-teal-600 mx-auto" />
            <h3 className="text-lg font-bold text-navy-800">{t('sos.loggedTitle')}</h3>
            <p className="font-mono text-base font-bold bg-navy-800 text-teal-400 inline-block px-4 py-1.5 rounded-lg">{submittedId}</p>
            <p className="text-xs text-slate-600 max-w-md mx-auto">
              Logged inside CivicShield AI and flagged for administrator review. External emergency services were NOT dispatched automatically.
            </p>
            <Button variant="secondary" size="sm" onClick={() => { setSubmittedId(''); setConfirmed(false); setDescription(''); }}>
              Submit a New SOS Report
            </Button>
          </Card>
        ) : (
          <Card className="p-6 space-y-4">
            <h3 className="text-sm font-bold text-navy-800 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-emergency-500" />
              {t('sos.formTitle')}
            </h3>
            <form onSubmit={submitSos} className="space-y-4">
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                aria-label="Emergency category"
              >
                {INCIDENT_CATEGORIES.map((c) => <option key={c} value={c}>{t(`categories.${c}`, c)}</option>)}
              </select>
              <textarea
                required
                minLength={10}
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={t('sos.descPlaceholder')}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <CurrentLocationCard
                compactMap
                latitude={coords?.lat ?? null}
                longitude={coords?.lng ?? null}
                address={address}
                accuracyMeters={coords?.accuracy ?? null}
                coordinateSource={coords?.source || 'none'}
                locationConfirmed={locationConfirmed}
                gpsStatus={gps.status}
                gpsMessage={gps.message}
                geocodeNote={gps.geocodeNote}
                geocoding={gps.geocoding}
                userPosition={gps.userPosition}
                onRefreshGps={gps.refreshLocation}
                onManualChange={handleManualLocation}
                onAddressChange={setAddress}
                onConfirmChange={setLocationConfirmed}
                onClear={() => {
                  gps.markManualOverride();
                  setCoords(null);
                  setLocationConfirmed(false);
                }}
              />
              <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer">
                <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} className="mt-0.5" />
                <span>{t('sos.confirmLabel')}</span>
              </label>
              <Button type="submit" variant="emergency" size="lg" loading={sending} className="w-full">
                {t('sos.submitBtn')}
              </Button>
            </form>
          </Card>
        )}
      </div>
    </Layout>
  );
};
