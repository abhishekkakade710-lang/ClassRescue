import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SEED_PATH = path.join(__dirname, 'seed.json');

function loadSeed() {
  const raw = fs.readFileSync(SEED_PATH, 'utf-8');
  return JSON.parse(raw);
}

function createInitialState() {
  const seed = loadSeed();
  return {
    version: 1,
    day: seed.day,
    slots: structuredClone(seed.slots),
    sections: structuredClone(seed.sections),
    faculty: structuredClone(seed.faculty),
    rooms: structuredClone(seed.rooms),
    activeTimetable: structuredClone(seed.timetable),
    notifications: [
      {
        id: 'N0',
        version: 1,
        timestamp: new Date().toISOString(),
        message: 'Today’s timetable (v1) is active. No disruptions reported yet.',
        resolvedCount: 0,
        unresolvedCount: 0,
      },
    ],
    history: [],
  };
}

let state = createInitialState();

export function getSeed() {
  return loadSeed();
}

export function getState() {
  return state;
}

export function resetState() {
  state = createInitialState();
  return state;
}

export function applyDisruptionToState({
  updatedTimetable,
  updatedFaculty,
  updatedRooms,
  disruption,
  changes,
  notificationMessage,
}) {
  state.version += 1;
  state.activeTimetable = structuredClone(updatedTimetable);
  if (updatedFaculty) {
    state.faculty = structuredClone(updatedFaculty);
  }
  if (updatedRooms) {
    state.rooms = structuredClone(updatedRooms);
  }

  const resolvedCount = changes.filter((c) => c.resolved).length;
  const unresolvedCount = changes.filter((c) => !c.resolved).length;

  const notification = {
    id: `N${state.notifications.length}`,
    version: state.version,
    timestamp: new Date().toISOString(),
    message: notificationMessage,
    disruptionSummary: `${disruption.targetName} (${disruption.timeRange}) — ${disruption.reason || disruption.type}`,
    resolvedCount,
    unresolvedCount,
  };

  state.notifications.unshift(notification);
  state.history.unshift({
    id: `H${state.history.length + 1}`,
    version: state.version,
    timestamp: notification.timestamp,
    disruption,
    changes,
    notificationMessage,
  });

  return { state, notification };
}

export function updateAdminAvailability({ entityType, id, freeSlots }) {
  const list = entityType === 'FACULTY' ? state.faculty : state.rooms;
  const item = list.find((entry) => entry.id === id);
  if (!item) return null;
  const validSlotIds = new Set(state.slots.map((s) => s.id));
  item.freeSlots = freeSlots.filter((s) => validSlotIds.has(s));
  return state;
}

