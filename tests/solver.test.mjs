import assert from 'node:assert/strict';
import { resetState, getState, applyDisruptionToState } from '../api/_lib/store.js';
import { solveDisruption } from '../api/_lib/solver.js';
import { parseDisruptionMessage } from '../api/_lib/gemini.js';

async function runTests() {
  // 1. Test: "Patil is unavailable from 10-12" -> resolves cleanly with zero clashes
  resetState();
  let state = getState();
  const parsed1 = await parseDisruptionMessage('Patil is unavailable from 10-12', state);
  assert.equal(parsed1.parsed.type, 'FACULTY_UNAVAILABLE');
  assert.equal(parsed1.parsed.targetId, 'F_PATIL');

  const sol1 = solveDisruption(state, parsed1.parsed);
  assert.equal(sol1.ok, true);
  assert.equal(sol1.clashes.length, 0);
  assert.equal(sol1.changes.length, 2);
  assert.ok(sol1.changes.every((c) => c.resolved), 'All Patil classes should resolve');
  const assignedIds = sol1.changes.map((c) => c.toId);
  assert.ok(assignedIds.includes('F_JOSHI'), 'Joshi should be assigned to S1');
  assert.ok(assignedIds.includes('F_DESHMUKH'), 'Deshmukh should be assigned to S2');
  console.log('PASS 1: Patil unavailable 10-12 ->', sol1.changes.map((c) => `${c.slotId}:${c.toName}`).join(', '));

  // Apply disruption 1 and test consecutive disruption: "Room 302 is unavailable at 11-12"
  applyDisruptionToState({
    updatedTimetable: sol1.proposedTimetable,
    updatedFaculty: sol1.updatedFaculty,
    updatedRooms: sol1.updatedRooms,
    disruption: parsed1.parsed,
    changes: sol1.changes,
    notificationMessage: 'Test v2',
  });
  state = getState();
  assert.equal(state.version, 2);

  // 2. Test: "Room 302 is unavailable at 11-12" -> moves SY-B to Room 303
  const parsed2 = await parseDisruptionMessage('Room 302 is unavailable at 11-12', state);
  assert.equal(parsed2.parsed.type, 'ROOM_OUTAGE');
  assert.equal(parsed2.parsed.targetId, 'R302');

  const sol2 = solveDisruption(state, parsed2.parsed);
  assert.equal(sol2.ok, true);
  assert.equal(sol2.hasUnresolved, false);
  assert.equal(sol2.clashes.length, 0);
  assert.equal(sol2.changes.length, 1);
  assert.equal(sol2.changes[0].sectionId, 'SY-B');
  assert.equal(sol2.changes[0].status, 'MOVED');
  assert.equal(sol2.changes[0].toId, 'R303');
  console.log('PASS 2: Room 302 unavailable 11-12 ->', `${sol2.changes[0].sectionId} moved to ${sol2.changes[0].toName}`);

  // 2b. Test: legacy alias ROOM_UNAVAILABLE still works in solver.js
  const sol2Alias = solveDisruption(state, { ...parsed2.parsed, type: 'ROOM_UNAVAILABLE' });
  assert.equal(sol2Alias.ok, true);
  assert.equal(sol2Alias.normalizedType, 'ROOM_OUTAGE');
  assert.equal(sol2Alias.changes.length, 1);
  assert.equal(sol2Alias.changes[0].toId, 'R303');
  console.log('PASS 2b: ROOM_UNAVAILABLE alias normalized to ROOM_OUTAGE');

  // 3. Test: "Lab 2 is down at 11-12" -> explicitly returns UNRESOLVED (Lab 1 is only free 12-1)
  resetState();
  state = getState();
  const parsed3 = await parseDisruptionMessage('Lab 2 is down at 11-12', state);
  assert.equal(parsed3.parsed.type, 'LAB_OUTAGE');
  assert.equal(parsed3.parsed.targetId, 'LAB2');

  const sol3 = solveDisruption(state, parsed3.parsed);
  assert.equal(sol3.ok, true);
  assert.equal(sol3.hasUnresolved, true);
  assert.equal(sol3.changes.length, 1);
  assert.equal(sol3.changes[0].resolved, false);
  assert.equal(sol3.changes[0].status, 'UNRESOLVED');
  assert.ok(sol3.changes[0].reason.includes('UNRESOLVED'));
  console.log('PASS 3: Lab 2 down 11-12 ->', sol3.changes[0].reason);

  // 3b. Test: legacy alias LAB_UNAVAILABLE still detects affected Lab class
  const sol3Alias = solveDisruption(state, { ...parsed3.parsed, type: 'LAB_UNAVAILABLE' });
  assert.equal(sol3Alias.ok, true);
  assert.equal(sol3Alias.normalizedType, 'LAB_OUTAGE');
  assert.equal(sol3Alias.hasUnresolved, true);
  assert.equal(sol3Alias.changes.length, 1);
  console.log('PASS 3b: LAB_UNAVAILABLE alias normalized to LAB_OUTAGE');

  // 4. Test: Non-existent faculty/room -> targetId must be null
  const parsed4 = await parseDisruptionMessage('Prof. Unknown is absent 10-11', state);
  assert.equal(parsed4.parsed.targetId, null);
  const sol4 = solveDisruption(state, parsed4.parsed);
  assert.equal(sol4.ok, false);
  console.log('PASS 4: Unknown target rejected with targetId: null');
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});

