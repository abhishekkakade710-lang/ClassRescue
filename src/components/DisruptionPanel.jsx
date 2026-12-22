import React, { useState } from 'react';
import {
  Sparkles,
  AlertTriangle,
  CheckCircle2,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Loader2,
  ShieldCheck,
} from 'lucide-react';

const EXAMPLE_PROMPTS = [
  'Patil is unavailable from 10-12',
  'Room 302 is unavailable at 11-12',
  'Lab 2 is down at 11-12',
];

export default function DisruptionPanel({
  role,
  message,
  onMessageChange,
  onPreview,
  onApply,
  onDiscardPreview,
  previewData,
  loadingPreview,
  loadingApply,
  error,
  currentVersion,
}) {
  const [showJson, setShowJson] = useState(false);
  const isCoordinator = role === 'Coordinator';

  const resolution = previewData?.resolution || previewData || null;
  const changes = resolution?.changes || [];
  const resolvedChanges = changes.filter((c) => c.resolved);
  const unresolvedList =
    resolution?.unresolved?.length > 0
      ? resolution.unresolved
      : changes.filter((c) => !c.resolved || c.status === 'UNRESOLVED');
  const clashes = resolution?.clashes || [];
  const isUnresolved =
    resolution?.status === 'UNRESOLVED' ||
    (resolution?.ok && changes.length === 0) ||
    unresolvedList.length > 0;
  const canShowVerified =
    resolution?.ok &&
    resolution?.status === 'RESOLVED' &&
    changes.length > 0 &&
    clashes.length === 0;

  return (
    <section className="bg-white border border-slate-200 rounded-lg overflow-hidden shadow-[0_1px_2px_rgba(27,54,93,0.05)]">
      {/* Header */}
      <div className="px-5 py-3.5 border-b border-slate-200 bg-[#F4F7FB] flex items-center gap-2">
        <Sparkles className="h-4 w-4 text-[#1B365D]" />
        <h2 className="text-base font-semibold text-[#1B365D]">
          {isCoordinator ? 'ClassRescue AI Assistant' : 'Report Leave or Room Issue'}
        </h2>
      </div>

      <div className="p-5 space-y-4">
        <p className="text-xs text-slate-600 leading-relaxed">
          Describe a faculty leave or unavailable room/lab in plain English. The assistant
          extracts the details, and our solver checks free periods and clashes before any
          change is applied.
        </p>

        {/* Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setShowJson(false);
            onPreview();
          }}
          className="space-y-3"
        >
          <textarea
            rows={3}
            value={message}
            onChange={(e) => onMessageChange(e.target.value)}
            placeholder="Example: Patil is unavailable from 10-12"
            className="w-full border border-slate-300 rounded-md px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#1B365D] focus:ring-2 focus:ring-[#1B365D]/15 resize-none"
          />

          <div className="space-y-2">
            <div className="text-xs font-medium text-slate-500">Example prompts:</div>
            <div className="flex flex-wrap gap-1.5">
              {EXAMPLE_PROMPTS.map((sample) => (
                <button
                  key={sample}
                  type="button"
                  onClick={() => onMessageChange(sample)}
                  className="text-xs bg-[#EAF2FA] text-[#1B365D] border border-[#C5D9ED] rounded-md px-2.5 py-1 hover:bg-[#dceaf7] transition-colors cursor-pointer text-left"
                >
                  {sample}
                </button>
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={loadingPreview || !message.trim()}
            className="w-full inline-flex items-center justify-center gap-2 bg-[#1B365D] text-white rounded-md px-4 py-2.5 text-sm font-medium hover:bg-[#132847] disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            {loadingPreview ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Analyzing Disruption...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                Analyze Disruption
              </>
            )}
          </button>
        </form>

        {error && (
          <div className="border border-red-200 bg-red-50 text-red-700 rounded-md px-3.5 py-2.5 text-xs flex items-start gap-2">
            <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Analysis Results */}
        {previewData && resolution && (
          <div className="border-t border-slate-200 pt-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-sm font-semibold text-[#1B365D]">
                Proposed Resolution
              </div>

              {!resolution.ok ? (
                <span className="inline-flex items-center gap-1 text-xs font-medium bg-red-50 text-red-700 border border-red-200 rounded-full px-2.5 py-0.5">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  Invalid Target
                </span>
              ) : clashes.length > 0 ? (
                <span className="inline-flex items-center gap-1 text-xs font-medium bg-red-50 text-red-700 border border-red-200 rounded-full px-2.5 py-0.5">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  {clashes.length} Clash(es)
                </span>
              ) : canShowVerified ? (
                <span className="inline-flex items-center gap-1 text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-full px-2.5 py-0.5">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  0 Clashes Verified
                </span>
              ) : isUnresolved ? (
                <span className="inline-flex items-center gap-1 text-xs font-medium bg-red-50 text-red-700 border border-red-200 rounded-full px-2.5 py-0.5">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  UNRESOLVED
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-xs font-medium bg-amber-50 text-amber-800 border border-amber-200 rounded-full px-2.5 py-0.5">
                  {resolution.status}
                </span>
              )}
            </div>

            <div className="text-xs text-slate-600">
              Detected:{' '}
              <strong className="text-slate-900">
                {previewData.parsed?.targetName || 'Unknown'}
              </strong>{' '}
              ({previewData.parsed?.timeRange || '—'}) ·{' '}
              <span className="text-slate-500">
                {previewData.aiSource === 'gemini' ? 'Gemini AI' : 'Offline fallback'}
              </span>
            </div>

            {/* Invalid target error */}
            {!resolution.ok && (
              <div className="border border-red-200 bg-red-50 text-red-700 rounded-md p-3 text-xs">
                {resolution.error}
              </div>
            )}

            {/* UNRESOLVED alert */}
            {resolution.ok && isUnresolved && (
              <div className="border border-red-300 bg-red-50 rounded-md p-3 space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-red-800">
                  <AlertTriangle className="h-4 w-4 text-red-600 shrink-0" />
                  UNRESOLVED — No valid replacement available
                </div>
                {unresolvedList.length > 0 ? (
                  <ul className="list-disc pl-5 text-xs text-red-700 space-y-1">
                    {unresolvedList.map((item, idx) => (
                      <li key={item.timetableId || idx}>
                        {item.slotLabel && (
                          <strong className="mr-1">
                            {item.slotLabel} ({item.sectionId} · {item.subject}):
                          </strong>
                        )}
                        {item.reason}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-red-700">
                    {resolution.summary ||
                      `No affected lectures or valid replacements found for ${previewData.parsed?.targetName || 'this request'}.`}
                  </p>
                )}
              </div>
            )}

            {/* Proposed replacement rows */}
            {resolvedChanges.length > 0 && (
              <div className="border border-slate-200 rounded-md divide-y divide-slate-200 bg-[#F8FAFD]">
                {resolvedChanges.map((c) => (
                  <div key={c.timetableId} className="p-3 space-y-1 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900">
                        {c.slotLabel} · {c.sectionId} · {c.subject}
                      </span>
                      <span className="text-slate-500">Score: {c.score}</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 text-slate-800">
                      <span className="line-through text-slate-500">{c.fromName}</span>
                      <ArrowRight className="h-3.5 w-3.5 text-[#1B365D]" />
                      <span className="font-semibold text-[#1B365D]">{c.toName}</span>
                    </div>
                    <p className="text-slate-600">{c.reason}</p>
                    {c.alternatives && c.alternatives.length > 0 && (
                      <p className="text-slate-500">
                        Other options:{' '}
                        {c.alternatives.map((a) => `${a.name} (${a.score})`).join(', ')}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Collapsed JSON toggle */}
            <div>
              <button
                type="button"
                onClick={() => setShowJson((prev) => !prev)}
                className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-[#1B365D] cursor-pointer"
              >
                {showJson ? (
                  <>
                    <ChevronUp className="h-3.5 w-3.5" />
                    Hide parsed JSON
                  </>
                ) : (
                  <>
                    <ChevronDown className="h-3.5 w-3.5" />
                    View parsed JSON
                  </>
                )}
              </button>
              {showJson && (
                <pre className="mt-2 bg-slate-50 border border-slate-200 rounded-md p-2.5 text-[11px] font-mono text-slate-700 overflow-x-auto">
                  {JSON.stringify(previewData.parsed, null, 2)}
                </pre>
              )}
            </div>

            {/* Action buttons */}
            <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => {
                  setShowJson(false);
                  onDiscardPreview();
                }}
                className="border border-slate-300 bg-white text-slate-700 rounded-md px-3.5 py-1.5 text-xs font-medium hover:bg-slate-50 cursor-pointer"
              >
                Discard
              </button>

              {changes.length > 0 &&
                (isCoordinator ? (
                  <button
                    type="button"
                    disabled={!resolution.ok || loadingApply}
                    onClick={onApply}
                    className="inline-flex items-center gap-1.5 bg-emerald-700 text-white rounded-md px-3.5 py-1.5 text-xs font-medium hover:bg-emerald-800 disabled:opacity-50 cursor-pointer"
                  >
                    {loadingApply ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        Applying...
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Approve & Apply (v{currentVersion} → v{currentVersion + 1})
                      </>
                    )}
                  </button>
                ) : (
                  <span className="text-xs text-[#1B365D] bg-[#EAF2FA] border border-[#C5D9ED] rounded-md px-2.5 py-1.5">
                    Coordinator approval required
                  </span>
                ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
