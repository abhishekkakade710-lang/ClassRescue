import { getState, applyDisruptionToState } from '../_lib/store.js';
import { generateStudentNotification } from '../_lib/gemini.js';
import { solveDisruption } from '../_lib/solver.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({ error: `Method ${req.method} not allowed` });
  }

  const { disruption } = req.body || {};
  if (!disruption || !disruption.type) {
    return res.status(400).json({ error: 'Valid parsed disruption object is required.' });
  }

  const state = getState();
  const solution = solveDisruption(state, disruption);

  if (!solution.ok) {
    return res.status(400).json({ error: solution.error || 'Could not resolve disruption.' });
  }

  if (solution.clashes && solution.clashes.length > 0) {
    return res.status(409).json({
      error: 'Clash detected in proposed timetable. Cannot apply.',
      clashes: solution.clashes,
    });
  }

  const { message: notificationMessage, source: notificationSource } =
    await generateStudentNotification(solution.changes, disruption);

  const { state: nextState, notification } = applyDisruptionToState({
    updatedTimetable: solution.proposedTimetable,
    updatedFaculty: solution.updatedFaculty,
    updatedRooms: solution.updatedRooms,
    disruption,
    changes: solution.changes,
    notificationMessage,
  });

  return res.status(200).json({
    ok: true,
    state: nextState,
    notification,
    notificationSource,
    changes: solution.changes,
  });
}

