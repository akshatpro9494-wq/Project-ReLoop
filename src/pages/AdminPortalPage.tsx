import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, ShieldAlert, ShieldCheck } from 'lucide-react';
import { useReLoop } from '../context/ReLoopContext';
import { calculateEnvironmentalMetrics } from '../lib/impact';

export const AdminPortalPage: React.FC = () => {
  const language = useReLoop().lang;
  const local = (english: string, hindi: string) => language === 'hi' ? hindi : english;
  const {
    effectiveRole,
    demoMode,
    setDemoPortalRole,
    partners,
    listings,
    pickupRequests,
    disputes,
    auditLogs,
    verifyPartnerAdmin,
    moderateListingAdmin,
    resolveDispute,
  } = useReLoop();

  const [resolutionNotes, setResolutionNotes] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<string | null>(null);

  if (effectiveRole !== 'admin') {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 space-y-4">
        <div className="p-8 rounded-2xl bg-white border border-[#242D28]/12 space-y-4">
          <h1 className="font-display text-2xl font-semibold text-[#163D2B]">
            {local("Administrator Console Restricted", "प्रशासन कार्यक्षेत्र तक सीमित पहुँच")}
          </h1>
          <p className="text-sm text-[#55615A] leading-relaxed">
            Production administrator privileges are provisioned strictly out-of-band via /admins/{'{uid}'} in Cloud Firestore (never via hardcoded personal emails or client self-promotion).
            {__RELOOP_FIXTURES__ && demoMode &&
              ' In Public Demonstration Mode, you can preview the governance workflows using the role switcher below.'}
          </p>
          <div className="flex flex-wrap gap-3">
            {__RELOOP_FIXTURES__ && demoMode && (
              <button
                type="button"
                onClick={() => setDemoPortalRole('admin')}
                className="px-4 py-2.5 rounded-xl bg-[#163D2B] text-[#F7F6EF] text-sm font-medium"
              >
                Switch to Admin (Demo)
              </button>
            )}
            <Link
              to="/"
              className="px-4 py-2.5 rounded-xl border border-[#242D28]/20 text-sm font-medium text-[#163D2B]"
            >
              {local("Return Home", "मुख्य पृष्ठ पर लौटें")}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const metrics = calculateEnvironmentalMetrics(pickupRequests);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-[#242D28]/10 pb-6">
        <div className="space-y-1">
          <p className="text-xs font-medium uppercase tracking-wider text-[#287A50]">
            Governance & Moderation · Jabalpur Operations
          </p>
          <h1 className="font-display text-3xl font-semibold text-[#163D2B]">
            {local("Administrator Console", "प्रशासन कार्यक्षेत्र")}
          </h1>
          <p className="text-sm text-[#55615A]">
            Verify circular partners, moderate listings, resolve open disputes, and inspect immutable audit events.
          </p>
        </div>
        <div className="text-right font-mono text-xs text-[#55615A] tabular-nums">
          Collected: {metrics.totalCollectedKg} kg · Recycled: {metrics.verifiedRecycledKg} kg
        </div>
      </header>

      {feedback && (
        <div className="p-3.5 rounded-xl bg-[#CDE89A]/40 text-xs font-medium text-[#163D2B] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#287A50]" aria-hidden="true" />
          <span>{feedback}</span>
        </div>
      )}

      {/* Partner Verification Table */}
      <section className="rounded-2xl bg-white border border-[#242D28]/12 p-6 space-y-4">
        <h2 className="font-display text-xl font-semibold text-[#163D2B]">
          {local("Partner Directory Verification", "भागीदारों का सत्यापन")}
        </h2>
        <div className="divide-y divide-[#242D28]/10">
          {partners.map((p) => (
            <div key={p.id} className="py-3.5 flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="font-medium text-[#163D2B]">{p.name}</p>
                <p className="text-xs text-[#55615A]">
                  {p.organizationType.replace(/_/g, ' ')} · {p.serviceZones.join(', ')}
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  void verifyPartnerAdmin(p.id, !p.verified).then(() =>
                    setFeedback(`Partner ${p.name} verification set to ${!p.verified}.`)
                  )
                }
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] rounded-xl text-xs font-medium border ${
                  p.verified
                    ? 'bg-[#CDE89A]/40 border-[#287A50]/40 text-[#163D2B]'
                    : 'bg-amber-50 border-amber-300 text-amber-900'
                }`}
              >
                {p.verified ? (
                  <>
                    <ShieldCheck className="w-4 h-4 text-[#287A50]" aria-hidden="true" />
                    <span>Verified (Suspend)</span>
                  </>
                ) : (
                  <>
                    <ShieldAlert className="w-4 h-4 text-amber-700" aria-hidden="true" />
                    <span>Pending / Suspended (Verify)</span>
                  </>
                )}
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Open Disputes */}
      <section className="rounded-2xl bg-white border border-[#242D28]/12 p-6 space-y-4">
        <h2 className="font-display text-xl font-semibold text-[#163D2B]">
          Disputes & Escalations ({disputes.length})
        </h2>
        {disputes.length === 0 ? (
          <p className="text-sm text-[#55615A]">No open disputes recorded in this session.</p>
        ) : (
          <div className="space-y-3">
            {disputes.map((d) => (
              <div
                key={d.id}
                className="p-4 rounded-xl bg-[#F7F6EF] border border-[#242D28]/10 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[#163D2B]">
                    Request {d.requestId} · {d.reasonCode.replace(/_/g, ' ')}
                  </span>
                  <span className="font-mono text-[#55615A]">{d.status}</span>
                </div>
                <p className="text-sm text-[#55615A]">{d.description}</p>
                {d.status === 'open' && (
                  <div className="flex flex-wrap gap-2">
                    <input
                      type="text"
                      value={resolutionNotes[d.id] || ''}
                      onChange={(e) =>
                        setResolutionNotes((prev) => ({ ...prev, [d.id]: e.target.value }))
                      }
                      placeholder="Resolution summary..."
                      className="flex-1 min-w-[200px] rounded-lg border border-[#242D28]/20 bg-white px-3 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        void resolveDispute(
                          d.id,
                          resolutionNotes[d.id] || 'Resolved by administrator review.',
                          'resolved'
                        ).then(() => setFeedback(`Dispute ${d.id} resolved.`))
                      }
                      className="px-3.5 py-2 rounded-lg bg-[#287A50] text-white text-xs font-medium"
                    >
                      Mark Resolved
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Listing Moderation */}
      <section className="rounded-2xl bg-white border border-[#242D28]/12 p-6 space-y-4">
        <h2 className="font-display text-xl font-semibold text-[#163D2B]">
          Marketplace Moderation
        </h2>
        <div className="divide-y divide-[#242D28]/10">
          {listings.slice(0, 8).map((l) => (
            <div key={l.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-[#163D2B]">{l.title}</p>
                <p className="text-xs text-[#55615A]">
                  {l.serviceCategory} · {l.generalLocality} · Status: {l.status}
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() =>
                    void moderateListingAdmin(
                      l.id,
                      l.status === 'active' ? 'flagged' : 'active'
                    ).then(() =>
                      setFeedback(
                        `Listing "${l.title}" status updated to ${l.status === 'active' ? 'flagged' : 'active'}.`
                      )
                    )
                  }
                  className="px-3 py-1.5 rounded-lg border border-[#242D28]/20 text-xs font-medium text-[#163D2B] hover:bg-[#EFECE1]"
                >
                  {l.status === 'active' ? 'Flag Listing' : 'Restore Active'}
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Immutable Audit Log */}
      <section className="rounded-2xl bg-white border border-[#242D28]/12 p-6 space-y-4">
        <h2 className="font-display text-xl font-semibold text-[#163D2B]">
          Audit Trail ({auditLogs.length})
        </h2>
        <div className="space-y-2 text-xs">
          {auditLogs.map((log) => (
            <div
              key={log.id}
              className="p-3 rounded-xl bg-[#F7F6EF] border border-[#242D28]/10 flex flex-wrap items-center justify-between gap-2"
            >
              <div>
                <span className="font-mono font-semibold text-[#163D2B]">{log.action}</span>
                <span className="mx-2 text-[#55615A]">·</span>
                <span className="text-[#55615A]">{log.summary}</span>
              </div>
              <span className="font-mono text-[#55615A] tabular-nums">
                {new Date(log.createdAt).toLocaleString()}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
