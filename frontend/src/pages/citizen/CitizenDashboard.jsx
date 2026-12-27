import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  FileText,
  CheckCircle2,
  MapPin,
  ShieldAlert,
  ShieldCheck,
  ArrowRight,
  Clock,
  PhoneCall,
  Building2,
  RefreshCw,
  Radio,
  Compass,
} from 'lucide-react';
import { Layout } from '../../components/Layout';
import { EmptyState, Skeleton } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { SeverityBadge, VerificationBadge, StatusBadge, DemoTag } from '../../components/ui/Badge';
import { IncidentDetailModal } from '../../components/IncidentDetailModal';
import { IncidentMap } from '../../components/IncidentMap';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import { useToast } from '../../context/ToastContext';
import { api, getErrorMessage } from '../../lib/api';
import { EMERGENCY_AWARENESS, SAFETY_DISCLAIMER } from '../../lib/constants';
import { formatRelativeTime, formatDateTime } from '../../lib/formatters';

const QUICK_ACTIONS = [
  {
    to: '/citizen/report',
    label: 'Report an Incident',
    desc: 'Text, voice, photo & GPS',
    icon: AlertTriangle,
    accent: 'bg-red-50 text-red-600 border-red-200 hover:border-red-300',
  },
  {
    to: '/citizen/sos',
    label: 'Emergency SOS',
    desc: 'Priority alert workflow',
    icon: PhoneCall,
    accent: 'bg-orange-50 text-orange-600 border-orange-200 hover:border-orange-300',
  },
  {
    to: '/citizen/my-reports',
    label: 'Track My Reports',
    desc: 'Timeline & replies',
    icon: FileText,
    accent: 'bg-blue-50 text-blue-700 border-blue-200 hover:border-blue-300',
  },
  {
    to: '/citizen/nearby',
    label: 'View Hazard Map',
    desc: 'Verified live GIS layer',
    icon: MapPin,
    accent: 'bg-teal-50 text-teal-700 border-teal-200 hover:border-teal-300',
  },
  {
    to: '/facilities',
    label: 'Browse Resources',
    desc: 'Verified local directory',
    icon: Building2,
    accent: 'bg-slate-100 text-slate-700 border-slate-200 hover:border-slate-300',
  },
];

export const CitizenDashboard = () => {
  const { user } = useAuth();
  const { socket, connected } = useSocket();
  const toast = useToast();

  const [allMyReports, setAllMyReports] = useState([]);
  const [verifiedIncidents, setVerifiedIncidents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [selected, setSelected] = useState(null);

  const loadData = useCallback(
    async ({ silent = false } = {}) => {
      if (silent) setRefreshing(true);
      else setLoading(true);
      setLoadError('');
      try {
        const [mine, pub] = await Promise.all([
          api.get('/incidents/my-reports?limit=100'),
          api.get('/incidents/public'),
        ]);
        setAllMyReports(mine.data.incidents || []);
        setVerifiedIncidents(pub.data.incidents || []);
      } catch (err) {
        const msg = getErrorMessage(err, 'Failed to load dashboard data.');
        setLoadError(msg);
        if (!silent) toast.error(msg);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [toast]
  );

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Live Socket.IO refresh with proper listener cleanup (prevents duplicate listeners)
  useEffect(() => {
    if (!socket) return;
    const handleRefresh = () => loadData({ silent: true });
    socket.on('incident:status', handleRefresh);
    socket.on('notification:new', handleRefresh);
    return () => {
      socket.off('incident:status', handleRefresh);
      socket.off('notification:new', handleRefresh);
    };
  }, [socket, loadData]);

  const recentMyReports = useMemo(() => allMyReports.slice(0, 5), [allMyReports]);
  const recentVerified = useMemo(() => verifiedIncidents.slice(0, 5), [verifiedIncidents]);
  const verifiedWithCoords = useMemo(
    () =>
      verifiedIncidents.filter(
        (i) => Array.isArray(i.coordinates?.coordinates) && i.coordinates.coordinates.length === 2
      ),
    [verifiedIncidents]
  );

  const totalCount = allMyReports.length;
  const pendingCount = allMyReports.filter((r) => r.verificationStatus === 'Pending').length;
  const verifiedCount = allMyReports.filter((r) => r.verificationStatus === 'Verified').length;

  return (
    <Layout
      title={`Welcome, ${user?.name?.split(' ')[0] || 'Citizen'}`}
      subtitle="Report community hazards, track verification status, and stay informed."
      actions={
        <Link to="/citizen/report">
          <Button variant="emergency" size="sm">
            <AlertTriangle className="w-4 h-4" />
            <span className="hidden sm:inline">Report Emergency</span>
            <span className="sm:hidden">Report</span>
          </Button>
        </Link>
      }
    >
      <div className="space-y-6">
        {/* Error Banner */}
        {loadError && (
          <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-red-800">
            <span className="font-medium">{loadError}</span>
            <Button size="sm" variant="white" onClick={() => loadData({ silent: true })}>
              <RefreshCw className="w-3.5 h-3.5" /> Retry
            </Button>
          </div>
        )}

        {/* Strong High-Contrast Welcome & Emergency Action Panel */}
        <section className="cs-welcome-panel rounded-2xl border p-6 sm:p-7 shadow-card">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-3 max-w-2xl">
              <div className="inline-flex items-center gap-2 rounded-full bg-white border border-[#BFE7E2] px-3 py-1 text-[11px] font-semibold text-teal-700 shadow-sm">
                <Radio className={`w-3 h-3 ${connected ? 'animate-pulse text-teal-600' : 'text-slate-400'}`} />
                <span>
                  {connected
                    ? 'Live updates active'
                    : 'Offline / reconnecting — refresh for latest status'}
                </span>
              </div>

              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#14233F]">
                Your Community. Your Safety. Your Voice.
              </h2>

              <p className="text-sm sm:text-[15px] text-slate-600 leading-relaxed">
                Report hazards, track verification and stay informed about incidents affecting your
                community. English and Hindi reports are analyzed by AI to assist human review.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link to="/citizen/report">
                  <Button variant="emergency" size="lg">
                    <AlertTriangle className="w-4 h-4" />
                    Report an Emergency
                  </Button>
                </Link>
                <Link to="/citizen/nearby">
                  <Button variant="white" size="lg">
                    <Compass className="w-4 h-4 text-teal-600" />
                    Explore Hazard Map
                  </Button>
                </Link>
              </div>
            </div>

            {/* Clean Shield Illustration */}
            <div className="hidden lg:flex items-center justify-center shrink-0 pr-2" aria-hidden="true">
              <div className="relative w-32 h-32 rounded-3xl bg-[#101D36] flex items-center justify-center shadow-elevated border border-[#18B9AE]/30">
                <div className="absolute -inset-2 rounded-[26px] border border-[#18B9AE]/25" />
                <ShieldCheck className="w-16 h-16 text-[#18B9AE]" strokeWidth={1.6} />
              </div>
            </div>
          </div>
        </section>

        {/* Quick Actions */}
        <section aria-label="Quick actions">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {QUICK_ACTIONS.map(({ to, label, desc, icon: Icon, accent }) => (
              <Link
                key={to}
                to={to}
                className="group rounded-2xl border border-[#E5EAF1] bg-white p-3.5 shadow-card hover:shadow-elevated hover:-translate-y-0.5 transition-all flex items-start gap-3"
              >
                <div className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${accent}`}>
                  <Icon className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#17243B] group-hover:text-teal-700 transition-colors truncate">
                    {label}
                  </p>
                  <p className="text-[11px] text-[#64748B] truncate mt-0.5">{desc}</p>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* Dashboard KPI Cards */}
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-2xl border border-[#E5EAF1] bg-white p-5 shadow-card flex items-center justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">
                My Reports
              </p>
              <p className="text-3xl font-extrabold text-[#14233F] mt-1 tabular-nums">
                {loading ? '—' : totalCount}
              </p>
              <p className="text-[11px] text-[#64748B] mt-1">Total submitted by you</p>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-[#EEF2F8] text-[#14233F] flex items-center justify-center shrink-0">
              <FileText className="w-6 h-6" />
            </div>
          </div>

          <div className="rounded-2xl border border-[#E5EAF1] bg-white p-5 shadow-card flex items-center justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">
                Awaiting Verification
              </p>
              <p className="text-3xl font-extrabold text-[#14233F] mt-1 tabular-nums">
                {loading ? '—' : pendingCount}
              </p>
              <p className="text-[11px] text-amber-700 mt-1">Pending admin review</p>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 border border-amber-200 flex items-center justify-center shrink-0">
              <Clock className="w-6 h-6" />
            </div>
          </div>

          <div className="rounded-2xl border border-[#E5EAF1] bg-white p-5 shadow-card flex items-center justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">
                Verified Reports
              </p>
              <p className="text-3xl font-extrabold text-[#14233F] mt-1 tabular-nums">
                {loading ? '—' : verifiedCount}
              </p>
              <p className="text-[11px] text-teal-700 mt-1">Confirmed by administrators</p>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-teal-50 text-teal-600 border border-teal-200 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-6 h-6" />
            </div>
          </div>
        </section>

        {/* Incident Activity Two-Column Section */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* LEFT: My Reported Incidents */}
          <div className="rounded-2xl border border-[#E5EAF1] bg-white shadow-card overflow-hidden flex flex-col">
            <div className="px-5 py-4 border-b border-[#E5EAF1] flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[#17243B]">My Reported Incidents</h3>
                <p className="text-[11px] text-[#64748B]">Recent submissions & tracking status</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => loadData({ silent: true })}
                  disabled={refreshing}
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                  title="Refresh incidents"
                  aria-label="Refresh incidents"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
                </button>
                <Link
                  to="/citizen/my-reports"
                  className="text-xs font-semibold text-teal-700 hover:underline inline-flex items-center gap-1"
                >
                  View all <ArrowRight className="w-3 h-3" />
                </Link>
              </div>
            </div>

            {loading ? (
              <div className="p-5 space-y-3">
                <Skeleton className="h-14" />
                <Skeleton className="h-14" />
                <Skeleton className="h-14" />
              </div>
            ) : recentMyReports.length === 0 ? (
              <EmptyState
                icon={FileText}
                title="No reports submitted yet"
                description="Your submitted emergency reports and their tracking IDs will appear here."
                action={
                  <Link to="/citizen/report">
                    <Button variant="emergency" size="sm">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      Submit Your First Report
                    </Button>
                  </Link>
                }
              />
            ) : (
              <div className="divide-y divide-slate-100">
                {recentMyReports.map((inc) => (
                  <button
                    key={inc._id}
                    type="button"
                    onClick={() => setSelected(inc)}
                    className="w-full text-left px-5 py-3.5 hover:bg-[#F8FAFC] transition-colors space-y-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-semibold text-[#17243B] truncate">{inc.title}</p>
                      <span className="text-[11px] font-mono text-slate-400 shrink-0">
                        {formatRelativeTime(inc.createdAt)}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                      <span className="font-mono font-semibold text-slate-600">{inc.reportId}</span>
                      <span className="text-slate-300">•</span>
                      <span className="text-slate-600">{inc.category}</span>
                      <SeverityBadge severity={inc.severity} source={inc.severitySource} />
                      <VerificationBadge status={inc.verificationStatus} />
                      <StatusBadge status={inc.incidentStatus} />
                      {inc.isDemo && <DemoTag />}
                    </div>
                    <p className="text-[10px] text-slate-400">
                      Submitted {formatDateTime(inc.createdAt)} · Click to view details & timeline
                    </p>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* RIGHT: Verified Community Incidents */}
          <div className="rounded-2xl border border-[#E5EAF1] bg-white shadow-card overflow-hidden flex flex-col">
            <div className="px-5 py-4 border-b border-[#E5EAF1] flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[#17243B]">Verified Community Incidents</h3>
                <p className="text-[11px] text-[#64748B]">Administrator-confirmed public reports</p>
              </div>
              <Link
                to="/citizen/nearby"
                className="text-xs font-semibold text-teal-700 hover:underline inline-flex items-center gap-1"
              >
                Open map <ArrowRight className="w-3 h-3" />
              </Link>
            </div>

            {loading ? (
              <div className="p-5 space-y-3">
                <Skeleton className="h-14" />
                <Skeleton className="h-14" />
                <Skeleton className="h-14" />
              </div>
            ) : recentVerified.length === 0 ? (
              <EmptyState
                icon={MapPin}
                title="No verified incidents to display"
                description="Absence of reported incidents does not guarantee an area or route is safe."
              />
            ) : (
              <div className="divide-y divide-slate-100">
                {recentVerified.map((inc) => (
                  <button
                    key={inc._id}
                    type="button"
                    onClick={() => setSelected(inc)}
                    className="w-full text-left px-5 py-3.5 hover:bg-[#F8FAFC] transition-colors space-y-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-semibold text-[#17243B] truncate">{inc.title}</p>
                      <SeverityBadge severity={inc.severity} source={inc.severitySource} />
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-600">
                      <span>{inc.category}</span>
                      <span className="text-slate-300">•</span>
                      <span className="truncate max-w-[200px]">
                        {inc.address || 'Verified location'}
                      </span>
                      <VerificationBadge status={inc.verificationStatus} />
                      {inc.isDemo && <DemoTag />}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Community Safety Overview Map Preview */}
        <section className="rounded-2xl border border-[#E5EAF1] bg-white shadow-card overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E5EAF1] flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-[#17243B] flex items-center gap-2">
                <MapPin className="w-4 h-4 text-[#18B9AE]" />
                Community Safety Overview
              </h3>
              <p className="text-[11px] text-[#64748B] mt-0.5">
                Interactive preview showing administrator-verified incidents with stored coordinates only ({verifiedWithCoords.length} plotted).
              </p>
            </div>
            <Link to="/citizen/nearby">
              <Button variant="white" size="sm">
                Open Full GIS Map
                <ArrowRight className="w-3.5 h-3.5" />
              </Button>
            </Link>
          </div>

          <div className="p-3">
            {loading ? (
              <Skeleton className="h-[320px] w-full rounded-xl" />
            ) : verifiedWithCoords.length === 0 ? (
              <EmptyState
                icon={MapPin}
                title="No verified incident coordinates available"
                description="When administrators verify incidents with GPS or pinned locations, they will appear on this map. No placeholder markers are fabricated."
              />
            ) : (
              <IncidentMap incidents={verifiedWithCoords} height="340px" showFilters={false} />
            )}
          </div>
        </section>

        {/* Emergency Awareness & Preparedness */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-[#17243B] flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-[#EF4444]" />
              Emergency Awareness & Preparedness
            </h3>
            <Link
              to="/facilities"
              className="text-xs font-semibold text-teal-700 hover:underline inline-flex items-center gap-1"
            >
              Browse verified resource directory <ArrowRight className="w-3 h-3" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {EMERGENCY_AWARENESS.map((item) => (
              <div
                key={item.title}
                className="rounded-2xl border border-[#E5EAF1] bg-white p-4 shadow-card hover:shadow-elevated transition-shadow"
              >
                <div className="flex items-center gap-2 mb-2.5">
                  <div className="w-7 h-7 rounded-lg bg-[#EEF2F8] text-[#14233F] flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-3.5 h-3.5 text-teal-600" />
                  </div>
                  <h4 className="text-xs font-bold text-[#17243B] uppercase tracking-wide">
                    {item.title}
                  </h4>
                </div>
                <ul className="space-y-1.5 text-xs text-slate-600 list-disc list-inside leading-snug">
                  {item.tips.map((tip, i) => (
                    <li key={i}>{tip}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          <div className="rounded-xl border border-[#E5EAF1] bg-white px-4 py-3 text-[11px] text-slate-600 flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-[#EF4444] shrink-0 mt-0.5" />
            <p>{SAFETY_DISCLAIMER}</p>
          </div>
        </section>
      </div>

      <IncidentDetailModal
        incident={selected}
        onClose={() => setSelected(null)}
        onRefresh={(updated) => {
          if (updated) setSelected(updated);
          loadData({ silent: true });
        }}
      />
    </Layout>
  );
};
