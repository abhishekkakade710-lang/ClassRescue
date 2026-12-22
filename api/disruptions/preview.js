import { getState } from '../_lib/store.js';
import { parseDisruptionMessage } from '../_lib/gemini.js';
import { solveDisruption } from '../_lib/solver.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({ error: `Method ${req.method} not allowed` });
  }

  const { message } = req.body || {};
  if (!message || typeof message !== 'string' || !message.trim()) {
    return res.status(400).json({ error: 'Please enter a disruption message.' });
  }

  const state = getState();
  const { parsed, source } = await parseDisruptionMessage(message.trim(), state);
  const solution = solveDisruption(state, parsed);

  const resolution = {
    ok: solution.ok,
    status: solution.status || (solution.hasUnresolved ? 'UNRESOLVED' : 'RESOLVED'),
    noImpact: Boolean(solution.noImpact),
    hasUnresolved: Boolean(solution.hasUnresolved),
    unresolvedCount: solution.unresolvedCount || 0,
    normalizedType: solution.normalizedType,
    affectedSlotIds: solution.affectedSlotIds || [],
    changes: solution.changes || [],
    unresolved: solution.unresolved || [],
    clashes: solution.clashes || [],
    proposedTimetable: solution.proposedTimetable,
    summary: solution.summary || null,
    error: solution.error || null,
  };

  return res.status(200).json({
    ok: solution.ok,
    aiSource: source,
    parsed,
    resolution,
    proposedTimetable: solution.proposedTimetable,
    currentVersion: state.version,
  });
}
