import React, { useMemo, useState } from 'react';
import {
  Clock,
  FlaskConical,
  MapPin,
  User,
  Filter,
  ArrowRight,
} from 'lucide-react';

const STATUS_BADGE = {
  SCHEDULED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  UPDATED: 'bg-[#EAF2FA] text-[#1B365D] border-[#C5D9ED]',
  MOVED: 'bg-amber-50 text-amber-800 border-amber-200',
  UNRESOLVED: 'bg-red-50 text-red-700 border-red-200',
};

const ROW_BG = {
  SCHEDULED: 'bg-white hover:bg-[#F8FAFD]',
  UPDATED: 'bg-[#F0F6FC] hover:bg-[#E6F0FA]',
  MOVED: 'bg-amber-50/50 hover:bg-amber-50/80',
  UNRESOLVED: 'bg-red-50/60 hover:bg-red-50',
};

export default function TimetableGrid({
  timetable = [],
  baseTimetable = [],
  slots = [],
  sections = [],
  faculty = [],
  rooms = [],
  isPreview = false,
}) {
  const [sectionFilter, setSectionFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const slotMap = Object.fromEntries(slots.map((s) => [s.id, s]));
  const facultyMap = Object.fromEntries(faculty.map((f) => [f.id, f]));
  const roomMap = Object.fromEntries(rooms.map((r) => [r.id, r]));
  const baseMap = Object.fromEntries(baseTimetable.map((r) => [r.id, r]));

  const sectionOptions = useMemo(() => {
    if (sections.length > 0) return sections.map((s) => s.id);
    return [...new Set(timetable.map((r) => r.sectionId))];
  }, [sections, timetable]);

  const filteredRows = useMemo(() => {
    return [...timetable]
      .filter((r) => (sectionFilter === 'ALL' ? true : r.sectionId === sectionFilter))
      .filter((r) =>
        statusFilter === 'ALL' ? true : (r.status || 'SCHEDULED') === statusFilter
      )
      .sort((a, b) => {
        const order = (slotMap[a.slotId]?.startHour ?? 0) - (slotMap[b.slotId]?.startHour ?? 0);
        if (order !== 0) return order;
        return a.sectionId.localeCompare(b.sectionId);
      });
  }, [timetable, sectionFilter, statusFilter, slotMap]);

  return (
    <section className="bg-white border border-slate-200 rounded-lg overflow-hidden shadow-[0_1px_2px_rgba(27,54,93,0.05)]">
      {/* Header & Simple Filters */}
      <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <h2 className="text-base font-semibold text-[#1B365D]">
            {isPreview ? 'Proposed Timetable Preview' : "Today's Timetable"}
          </h2>
          {isPreview && (
            <span className="text-xs font-medium bg-[#EAF2FA] text-[#1B365D] border border-[#C5D9ED] rounded px-2 py-0.5">
              Preview Mode
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1 text-slate-500 mr-1">
            <Filter className="h-3.5 w-3.5" />
            Filter:
          </span>

          <select
            aria-label="Filter by section"
            value={sectionFilter}
            onChange={(e) => setSectionFilter(e.target.value)}
            className="border border-slate-300 bg-white rounded-md px-2.5 py-1 text-xs text-slate-700 focus:outline-none focus:border-[#1B365D]"
          >
            <option value="ALL">All sections</option>
            {sectionOptions.map((sec) => (
              <option key={sec} value={sec}>
                {sec}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="border border-slate-300 bg-white rounded-md px-2.5 py-1 text-xs text-slate-700 focus:outline-none focus:border-[#1B365D]"
          >
            <option value="ALL">All statuses</option>
            <option value="SCHEDULED">Scheduled</option>
            <option value="UPDATED">Updated</option>
            <option value="MOVED">Moved</option>
            <option value="UNRESOLVED">Unresolved</option>
          </select>

          {(sectionFilter !== 'ALL' || statusFilter !== 'ALL') && (
            <button
              type="button"
              onClick={() => {
                setSectionFilter('ALL');
                setStatusFilter('ALL');
              }}
              className="text-[#1B365D] hover:underline font-medium cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-sm text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 bg-[#F4F7FB] text-xs font-semibold text-[#1B365D]">
              <th className="py-2.5 px-4">Time</th>
              <th className="py-2.5 px-4">Section</th>
              <th className="py-2.5 px-4">Subject</th>
              <th className="py-2.5 px-4">Faculty</th>
              <th className="py-2.5 px-4">Room / Lab</th>
              <th className="py-2.5 px-4 text-right">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200/80">
            {filteredRows.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-8 px-4 text-center text-sm text-slate-500">
                  No lectures match the selected filters.
                </td>
              </tr>
            ) : (
              filteredRows.map((row) => {
                const slot = slotMap[row.slotId];
                const fac = facultyMap[row.facultyId];
                const room = roomMap[row.roomId];
                const status = row.status || 'SCHEDULED';
                const badgeClass = STATUS_BADGE[status] || STATUS_BADGE.SCHEDULED;
                const rowBg = ROW_BG[status] || ROW_BG.SCHEDULED;

                const baseRow = baseMap[row.id];
                const facChanged =
                  isPreview && baseRow && baseRow.facultyId !== row.facultyId;
                const roomChanged =
                  isPreview && baseRow && baseRow.roomId !== row.roomId;

                const oldFacName = facChanged
                  ? facultyMap[baseRow.facultyId]?.name || baseRow.facultyId
                  : null;
                const oldRoomName = roomChanged
                  ? roomMap[baseRow.roomId]?.name || baseRow.roomId
                  : null;

                return (
                  <tr key={row.id} className={`${rowBg} transition-colors`}>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5 font-medium text-slate-800">
                        <Clock className="h-3.5 w-3.5 text-[#1B365D]/70" />
                        <span>{slot ? slot.label : row.slotId}</span>
                      </div>
                      <div className="pl-5 text-[11px] text-slate-500">
                        {row.slotId} · {row.id}
                      </div>
                    </td>

                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className="inline-block bg-slate-100 border border-slate-200 rounded px-2 py-0.5 text-xs font-semibold text-slate-700">
                        {row.sectionId}
                      </span>
                    </td>

                    <td className="py-3 px-4">
                      <div className="flex flex-wrap items-center gap-1.5 font-medium text-slate-900">
                        <span>{row.subject}</span>
                        {row.requiresLab && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium bg-[#EAF2FA] text-[#1B365D] border border-[#C5D9ED] rounded px-1.5 py-0.5">
                            <FlaskConical className="h-3 w-3" />
                            Lab
                          </span>
                        )}
                      </div>
                      {row.note && (
                        <p className="text-xs text-slate-500 mt-0.5">{row.note}</p>
                      )}
                    </td>

                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5 text-slate-800">
                        <User className="h-3.5 w-3.5 text-slate-400" />
                        {facChanged ? (
                          <span className="inline-flex items-center gap-1">
                            <span className="line-through text-slate-400">{oldFacName}</span>
                            <ArrowRight className="h-3 w-3 text-[#1B365D]" />
                            <span className="font-semibold text-[#1B365D]">
                              {fac ? fac.name : row.facultyId}
                            </span>
                          </span>
                        ) : (
                          <span className="font-medium">{fac ? fac.name : row.facultyId}</span>
                        )}
                      </div>
                    </td>

                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5 text-slate-800">
                        {room?.type === 'LAB' ? (
                          <FlaskConical className="h-3.5 w-3.5 text-[#1B365D]/70" />
                        ) : (
                          <MapPin className="h-3.5 w-3.5 text-slate-400" />
                        )}
                        {roomChanged ? (
                          <span className="inline-flex items-center gap-1">
                            <span className="line-through text-slate-400">{oldRoomName}</span>
                            <ArrowRight className="h-3 w-3 text-amber-700" />
                            <span className="font-semibold text-amber-800">
                              {room ? room.name : row.roomId}
                            </span>
                          </span>
                        ) : (
                          <span>{room ? room.name : row.roomId}</span>
                        )}
                      </div>
                    </td>

                    <td className="py-3 px-4 whitespace-nowrap text-right">
                      <span
                        className={`inline-block border rounded-full px-2.5 py-0.5 text-xs font-medium ${badgeClass}`}
                      >
                        {status.charAt(0) + status.slice(1).toLowerCase()}
                      </span>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
