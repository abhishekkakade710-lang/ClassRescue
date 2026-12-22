import React, { useState } from 'react';
import { Bell, Check, Copy } from 'lucide-react';

export default function NotificationFeed({ notifications = [] }) {
  const [copiedId, setCopiedId] = useState(null);

  async function handleCopy(n) {
    try {
      await navigator.clipboard.writeText(n.message);
      setCopiedId(n.id);
      setTimeout(() => setCopiedId((curr) => (curr === n.id ? null : curr)), 1800);
    } catch {
      // Clipboard unavailable
    }
  }

  return (
    <section className="bg-white border border-slate-200 rounded-lg overflow-hidden shadow-[0_1px_2px_rgba(27,54,93,0.05)]">
      <div className="px-5 py-3 border-b border-slate-200 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Bell className="h-4 w-4 text-[#1B365D]" />
          <h2 className="text-sm font-semibold text-[#1B365D]">Student Notifications</h2>
        </div>
        <span className="text-xs text-slate-500">
          {notifications.length} update{notifications.length === 1 ? '' : 's'}
        </span>
      </div>

      {notifications.length === 0 ? (
        <p className="p-5 text-sm text-slate-500">No notifications yet.</p>
      ) : (
        <ul className="divide-y divide-slate-200/80 max-h-[360px] overflow-y-auto">
          {notifications.map((n) => {
            const isCopied = copiedId === n.id;
            return (
              <li key={n.id} className="px-5 py-3.5 space-y-1.5 hover:bg-[#F8FAFD] transition-colors">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="bg-[#EAF2FA] text-[#1B365D] border border-[#C5D9ED] rounded px-1.5 py-0.5 font-semibold">
                      v{n.version}
                    </span>
                    <span className="text-slate-500">
                      {new Date(n.timestamp).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleCopy(n)}
                    className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-[#1B365D] cursor-pointer"
                  >
                    {isCopied ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Copy
                      </>
                    )}
                  </button>
                </div>

                <p className="text-sm text-slate-800 leading-relaxed">{n.message}</p>
                {n.disruptionSummary && (
                  <p className="text-xs text-slate-500">Ref: {n.disruptionSummary}</p>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
