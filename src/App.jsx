import React, { useEffect, useState } from 'react';
import {
  CalendarDays,
  RotateCcw,
  BookOpen,
  Users,
  DoorOpen,
  AlertCircle,
  Check,
} from 'lucide-react';
import TimetableGrid from './components/TimetableGrid.jsx';
import DisruptionPanel from './components/DisruptionPanel.jsx';
import NotificationFeed from './components/NotificationFeed.jsx';

const ROLES = ['Coordinator', 'Admin', 'Faculty', 'Students'];

function formatToday() {
  return new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

export default function App() {
  const [role, setRole] = useState('Coordinator');
  const [appState, setAppState] = useState(null);
  const [loadingState, setLoadingState] = useState(true);

  const [message, setMessage] = useState('');
  const [previewData, setPreviewData] = useState(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [loadingApply, setLoadingApply] = useState(false);
  const [loadingReset, setLoadingReset] = useState(false);
  const [error, setError] = useState('');

  async function fetchState() {
    try {
      const res = await fetch('/api/state');
      const data = await res.json();
      setAppState(data);
    } catch {
      setError('Unable to connect to the ClassRescue server.');
    } finally {
      setLoadingState(false);
    }
  }

  useEffect(() => {
    fetchState();
  }, []);

  async function handlePreview() {
    if (!message.trim()) return;
    setError('');
    setLoadingPreview(true);
    try {
      const res = await fetch('/api/disruptions/preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Preview failed.');
        setPreviewData(null);
      } else {
        setPreviewData(data);
      }
    } catch {
      setError('Network error while analyzing disruption.');
    } finally {
      setLoadingPreview(false);
    }
  }

  async function handleApply() {
    if (!previewData?.parsed) return;
    setError('');
    setLoadingApply(true);
    try {
      const res = await fetch('/api/disruptions/apply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ disruption: previewData.parsed }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to apply update.');
      } else {
        setAppState(data.state);
        setPreviewData(null);
        setMessage('');
      }
    } catch {
      setError('Network error while applying update.');
    } finally {
      setLoadingApply(false);
    }
  }

  async function handleReset() {
    setError('');
    setLoadingReset(true);
    try {
      const res = await fetch('/api/reset', { method: 'POST' });
      const data = await res.json();
      if (res.ok && data.state) {
        setAppState(data.state);
        setPreviewData(null);
        setMessage('');
      }
    } catch {
      setError('Failed to reset demo.');
    } finally {
      setLoadingReset(false);
    }
  }

  async function handleToggleFreeSlot(entityType, id, currentSlots, slotId) {
    const nextSlots = currentSlots.includes(slotId)
      ? currentSlots.filter((s) => s !== slotId)
      : [...currentSlots, slotId];

    try {
      const res = await fetch('/api/state', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ entityType, id, freeSlots: nextSlots }),
      });
      if (res.ok) {
        const updated = await res.json();
        setAppState(updated);
      }
    } catch {
      setError('Failed to update availability.');
    }
  }

  const previewTimetable =
    previewData?.resolution?.proposedTimetable || previewData?.proposedTimetable;
  const isPreview = Boolean(previewData?.ok && previewTimetable);
  const displayedTimetable = isPreview
    ? previewTimetable
    : appState?.activeTimetable || [];

  const activeRows = appState?.activeTimetable || [];
  const totalLectures = activeRows.length;
  const availableFaculty = (appState?.faculty || []).filter(
    (f) => f.freeSlots.length > 0
  ).length;
  const availableRooms = (appState?.rooms || []).filter(
    (r) => r.freeSlots.length > 0
  ).length;
  const disruptionCount = activeRows.filter(
    (r) => r.status && r.status !== 'SCHEDULED'
  ).length;

  const welcomeCopy = {
    Coordinator: {
      title: 'Welcome back, Coordinator',
      subtitle: 'Review today’s lectures and resolve any schedule disruptions.',
    },
    Admin: {
      title: 'Admin Availability Panel',
      subtitle: 'Manage free periods for faculty, classrooms, and labs.',
    },
    Faculty: {
      title: 'Faculty Portal',
      subtitle: 'Report a leave or room/lab issue for coordinator review.',
    },
    Students: {
      title: 'Student Timetable',
      subtitle: 'Check your updated lecture schedule and recent notices.',
    },
  }[role];

  return (
    <div className="min-h-screen bg-[#F6F8FB] text-[#1A2433]">
      {/* Consistent Navy-Blue Top Navbar */}
      <header className="bg-[#1B365D] text-white border-b border-[#132847]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 shrink-0">
            <CalendarDays className="h-5 w-5 text-[#9BC2E6]" />
            <span className="text-base font-semibold tracking-tight">ClassRescue</span>
            {appState && (
              <span className="text-xs font-medium bg-white/15 border border-white/20 rounded px-2 py-0.5 text-white">
                v{appState.version}
              </span>
            )}
          </div>

          <nav aria-label="Role navigation" className="hidden sm:flex items-center gap-1">
            {ROLES.map((r) => {
              const active = role === r;
              return (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRole(r)}
                  className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-white text-[#1B365D]'
                      : 'text-white/80 hover:text-white hover:bg-white/10'
                  }`}
                >
                  {r}
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={handleReset}
            disabled={loadingReset}
            className="inline-flex items-center gap-1.5 border border-white/25 bg-white/10 hover:bg-white/20 text-white rounded-md px-3 py-1.5 text-xs font-medium disabled:opacity-50 transition-colors cursor-pointer shrink-0"
          >
            <RotateCcw className={`h-3.5 w-3.5 ${loadingReset ? 'animate-spin' : ''}`} />
            Reset Demo
          </button>
        </div>

        {/* Mobile Role Switcher */}
        <div className="flex sm:hidden border-t border-white/15 px-3 py-1.5 gap-1 overflow-x-auto">
          {ROLES.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRole(r)}
              className={`flex-1 whitespace-nowrap px-2.5 py-1 rounded text-xs font-medium cursor-pointer ${
                role === r ? 'bg-white text-[#1B365D]' : 'text-white/80'
              }`}
            >
              {r}
            </button>
          ))}
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Clean Welcome Section + Today's Date */}
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-[#1B365D]">
              {welcomeCopy.title}
            </h1>
            <p className="text-sm text-slate-600 mt-0.5">{welcomeCopy.subtitle}</p>
          </div>
          <div className="text-sm font-medium text-slate-600 bg-white border border-slate-200 rounded-md px-3 py-1.5">
            {formatToday()}
          </div>
        </div>

        {loadingState ? (
          <div className="bg-white border border-slate-200 rounded-lg p-8 text-center text-sm text-slate-500">
            Loading timetable data...
          </div>
        ) : !appState ? (
          <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-sm text-red-700">
            {error || 'Could not load timetable data.'}
          </div>
        ) : (
          <>
            {/* Unified Summary Strip (not floating separate cards) */}
            <div className="bg-white border border-slate-200 rounded-lg grid grid-cols-2 md:grid-cols-4 divide-y md:divide-y-0 md:divide-x divide-slate-200 shadow-[0_1px_2px_rgba(27,54,93,0.04)]">
              <div className="px-5 py-3.5 flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-md bg-[#EAF2FA] text-[#1B365D]">
                  <BookOpen className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-xs text-slate-500">Total Lectures</div>
                  <div className="text-lg font-bold text-[#1B365D]">{totalLectures}</div>
                </div>
              </div>

              <div className="px-5 py-3.5 flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-md bg-[#EAF2FA] text-[#1B365D]">
                  <Users className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-xs text-slate-500">Available Faculty</div>
                  <div className="text-lg font-bold text-[#1B365D]">
                    {availableFaculty}
                    <span className="text-xs font-normal text-slate-400">
                      {' '}
                      / {appState.faculty.length}
                    </span>
                  </div>
                </div>
              </div>

              <div className="px-5 py-3.5 flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-md bg-[#EAF2FA] text-[#1B365D]">
                  <DoorOpen className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-xs text-slate-500">Available Rooms</div>
                  <div className="text-lg font-bold text-[#1B365D]">
                    {availableRooms}
                    <span className="text-xs font-normal text-slate-400">
                      {' '}
                      / {appState.rooms.length}
                    </span>
                  </div>
                </div>
              </div>

              <div className="px-5 py-3.5 flex items-center gap-3">
                <div
                  className={`flex h-9 w-9 items-center justify-center rounded-md ${
                    disruptionCount > 0
                      ? 'bg-amber-50 text-amber-700'
                      : 'bg-emerald-50 text-emerald-700'
                  }`}
                >
                  <AlertCircle className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-xs text-slate-500">Disruptions</div>
                  <div
                    className={`text-lg font-bold ${
                      disruptionCount > 0 ? 'text-amber-700' : 'text-emerald-700'
                    }`}
                  >
                    {disruptionCount}
                  </div>
                </div>
              </div>
            </div>

            {/* COORDINATOR VIEW: Timetable main focus + AI Assistant */}
            {role === 'Coordinator' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                <div className="lg:col-span-8 space-y-5">
                  <TimetableGrid
                    timetable={displayedTimetable}
                    baseTimetable={appState.activeTimetable}
                    slots={appState.slots}
                    sections={appState.sections}
                    faculty={appState.faculty}
                    rooms={appState.rooms}
                    isPreview={isPreview}
                  />

                  {/* Integrated Free-Period Reference */}
                  <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
                    <div className="px-5 py-2.5 border-b border-slate-200 bg-[#F4F7FB]">
                      <h3 className="text-xs font-semibold text-[#1B365D]">
                        Free-Period Roster (Active Schedule)
                      </h3>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 text-xs">
                      <div className="divide-y divide-slate-100">
                        {appState.faculty.map((f) => (
                          <div key={f.id} className="px-5 py-2 flex items-center justify-between">
                            <span className="font-medium text-slate-800">{f.name}</span>
                            <span className="text-slate-600">
                              {f.freeSlots.length > 0 ? f.freeSlots.join(', ') : 'None'}
                            </span>
                          </div>
                        ))}
                      </div>
                      <div className="divide-y divide-slate-100">
                        {appState.rooms.map((r) => (
                          <div key={r.id} className="px-5 py-2 flex items-center justify-between">
                            <span className="font-medium text-slate-800">
                              {r.name} <span className="text-slate-400">({r.type})</span>
                            </span>
                            <span className="text-slate-600">
                              {r.freeSlots.length > 0 ? r.freeSlots.join(', ') : 'None'}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </section>
                </div>

                <div className="lg:col-span-4 space-y-5">
                  <DisruptionPanel
                    role={role}
                    message={message}
                    onMessageChange={setMessage}
                    onPreview={handlePreview}
                    onApply={handleApply}
                    onDiscardPreview={() => setPreviewData(null)}
                    previewData={previewData}
                    loadingPreview={loadingPreview}
                    loadingApply={loadingApply}
                    error={error}
                    currentVersion={appState.version}
                  />
                  <NotificationFeed notifications={appState.notifications} />
                </div>
              </div>
            )}

            {/* ADMIN VIEW: Availability tables + Timetable */}
            {role === 'Admin' && (
              <div className="space-y-5">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <section className="bg-white border border-slate-200 rounded-lg overflow-hidden shadow-[0_1px_2px_rgba(27,54,93,0.05)]">
                    <div className="px-5 py-3 border-b border-slate-200 bg-[#F4F7FB]">
                      <h2 className="text-sm font-semibold text-[#1B365D]">
                        Faculty Free Slots
                      </h2>
                    </div>
                    <table className="w-full text-sm text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                          <th className="py-2.5 px-4">Faculty</th>
                          {appState.slots.map((s) => (
                            <th key={s.id} className="py-2.5 px-2 text-center">
                              <div>{s.id}</div>
                              <div className="text-[10px] font-normal text-slate-400">
                                {s.label}
                              </div>
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200/80">
                        {appState.faculty.map((f) => (
                          <tr key={f.id} className="hover:bg-[#F8FAFD]">
                            <td className="py-2.5 px-4">
                              <div className="font-medium text-slate-900">{f.name}</div>
                              <div className="text-xs text-slate-500">
                                {f.subjects.join(', ')}
                              </div>
                            </td>
                            {appState.slots.map((s) => {
                              const checked = f.freeSlots.includes(s.id);
                              return (
                                <td key={s.id} className="py-2.5 px-2 text-center">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleToggleFreeSlot('FACULTY', f.id, f.freeSlots, s.id)
                                    }
                                    aria-label={`${f.name} free in ${s.id}`}
                                    className={`inline-flex h-7 w-7 items-center justify-center rounded border transition-colors cursor-pointer ${
                                      checked
                                        ? 'bg-[#1B365D] border-[#1B365D] text-white'
                                        : 'bg-white border-slate-300 text-transparent hover:border-[#1B365D]'
                                    }`}
                                  >
                                    <Check className="h-3.5 w-3.5" />
                                  </button>
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </section>

                  <section className="bg-white border border-slate-200 rounded-lg overflow-hidden shadow-[0_1px_2px_rgba(27,54,93,0.05)]">
                    <div className="px-5 py-3 border-b border-slate-200 bg-[#F4F7FB]">
                      <h2 className="text-sm font-semibold text-[#1B365D]">
                        Rooms & Labs Free Slots
                      </h2>
                    </div>
                    <table className="w-full text-sm text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                          <th className="py-2.5 px-4">Room / Lab</th>
                          {appState.slots.map((s) => (
                            <th key={s.id} className="py-2.5 px-2 text-center">
                              <div>{s.id}</div>
                              <div className="text-[10px] font-normal text-slate-400">
                                {s.label}
                              </div>
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200/80">
                        {appState.rooms.map((r) => (
                          <tr key={r.id} className="hover:bg-[#F8FAFD]">
                            <td className="py-2.5 px-4">
                              <div className="font-medium text-slate-900">{r.name}</div>
                              <div className="text-xs text-slate-500">
                                {r.type} · Capacity {r.capacity}
                              </div>
                            </td>
                            {appState.slots.map((s) => {
                              const checked = r.freeSlots.includes(s.id);
                              return (
                                <td key={s.id} className="py-2.5 px-2 text-center">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleToggleFreeSlot('ROOM', r.id, r.freeSlots, s.id)
                                    }
                                    aria-label={`${r.name} free in ${s.id}`}
                                    className={`inline-flex h-7 w-7 items-center justify-center rounded border transition-colors cursor-pointer ${
                                      checked
                                        ? 'bg-[#1B365D] border-[#1B365D] text-white'
                                        : 'bg-white border-slate-300 text-transparent hover:border-[#1B365D]'
                                    }`}
                                  >
                                    <Check className="h-3.5 w-3.5" />
                                  </button>
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </section>
                </div>

                <TimetableGrid
                  timetable={appState.activeTimetable}
                  baseTimetable={appState.activeTimetable}
                  slots={appState.slots}
                  sections={appState.sections}
                  faculty={appState.faculty}
                  rooms={appState.rooms}
                  isPreview={false}
                />
              </div>
            )}

            {/* FACULTY VIEW */}
            {role === 'Faculty' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                <div className="lg:col-span-8">
                  <TimetableGrid
                    timetable={appState.activeTimetable}
                    baseTimetable={appState.activeTimetable}
                    slots={appState.slots}
                    sections={appState.sections}
                    faculty={appState.faculty}
                    rooms={appState.rooms}
                    isPreview={false}
                  />
                </div>
                <div className="lg:col-span-4 space-y-5">
                  <DisruptionPanel
                    role={role}
                    message={message}
                    onMessageChange={setMessage}
                    onPreview={handlePreview}
                    onApply={handleApply}
                    onDiscardPreview={() => setPreviewData(null)}
                    previewData={previewData}
                    loadingPreview={loadingPreview}
                    loadingApply={loadingApply}
                    error={error}
                    currentVersion={appState.version}
                  />
                  <NotificationFeed notifications={appState.notifications} />
                </div>
              </div>
            )}

            {/* STUDENTS VIEW */}
            {role === 'Students' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                <div className="lg:col-span-8">
                  <TimetableGrid
                    timetable={appState.activeTimetable}
                    baseTimetable={appState.activeTimetable}
                    slots={appState.slots}
                    sections={appState.sections}
                    faculty={appState.faculty}
                    rooms={appState.rooms}
                    isPreview={false}
                  />
                </div>
                <div className="lg:col-span-4">
                  <NotificationFeed notifications={appState.notifications} />
                </div>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
