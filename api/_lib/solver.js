/**
 * Deterministic JavaScript timetable disruption solver & clash detector.
 * AI is NEVER used here. All free-period rules and clash checks are enforced in code.
 */

function normalizeHour(h) {
  const num = Number(h);
  if (Number.isNaN(num)) return null;
  // Treat 1..7 as PM (13..19) for college daytime schedule
  if (num >= 1 && num <= 7) return num + 12;
  return num;
}

export function parseTimeRangeToSlotIds(timeRange, slots) {
  if (!timeRange || typeof timeRange !== 'string') {
    return slots.map((s) => s.id);
  }

  const trimmed = timeRange.trim().toUpperCase();

  // Direct slot IDs like "S1", "S1,S2"
  const directMatches = trimmed.match(/S[1-9]\d*/g);
  if (directMatches && directMatches.length > 0) {
    const valid = new Set(slots.map((s) => s.id));
    const matched = directMatches.filter((id) => valid.has(id));
    if (matched.length > 0) return [...new Set(matched)];
  }

  // Range like "10-12", "11:00-12:00", "12 to 1", "10am - 12pm"
  const rangeMatch = trimmed.match(/(\d{1,2})(?::\d{2})?\s*(?:AM|PM)?\s*(?:-|TO|–|—)\s*(\d{1,2})(?::\d{2})?\s*(?:AM|PM)?/);
  if (rangeMatch) {
    const startH = normalizeHour(rangeMatch[1]);
    const endH = normalizeHour(rangeMatch[2]);
    if (startH !== null && endH !== null && endH > startH) {
      const matched = slots
        .filter((s) => s.startHour >= startH && s.endHour <= endH)
        .map((s) => s.id);
      if (matched.length > 0) return matched;
    }
  }

  // Single hour like "at 11" or "11am"
  const singleMatch = trimmed.match(/\b(\d{1,2})(?::00)?\s*(?:AM|PM)?\b/);
  if (singleMatch) {
    const h = normalizeHour(singleMatch[1]);
    if (h !== null) {
      const matched = slots.filter((s) => s.startHour === h).map((s) => s.id);
      if (matched.length > 0) return matched;
    }
  }

  return slots.map((s) => s.id);
}

/**
 * Checks whether assigning `candidate` to `targetRow` causes any clash
 * in `timetable` for `targetRow.slotId`.
 */
export function hasClash(timetable, targetRow, { facultyId, roomId }) {
  for (const row of timetable) {
    if (row.id === targetRow.id) continue;
    if (row.slotId !== targetRow.slotId) continue;

    if (facultyId && row.facultyId === facultyId) {
      return `Faculty ${facultyId} is already booked in ${row.slotId} (${row.sectionId} ${row.subject})`;
    }
    if (roomId && row.roomId === roomId) {
      return `Room ${roomId} is already booked in ${row.slotId} (${row.sectionId} ${row.subject})`;
    }
    if (row.sectionId === targetRow.sectionId && row.id !== targetRow.id) {
      return `Section ${targetRow.sectionId} is already booked in ${row.slotId}`;
    }
  }
  return null;
}

/**
 * Verifies the entire timetable has zero double-bookings for faculty, rooms, or sections.
 */
export function detectAllClashes(timetable) {
  const clashes = [];
  const bySlot = new Map();

  for (const row of timetable) {
    if (!bySlot.has(row.slotId)) bySlot.set(row.slotId, []);
    bySlot.get(row.slotId).push(row);
  }

  for (const [slotId, rows] of bySlot.entries()) {
    const seenFaculty = new Map();
    const seenRoom = new Map();
    const seenSection = new Map();

    for (const row of rows) {
      if (seenFaculty.has(row.facultyId)) {
        clashes.push(`Clash in ${slotId}: Faculty ${row.facultyId} double-booked (${seenFaculty.get(row.facultyId)} & ${row.id})`);
      } else {
        seenFaculty.set(row.facultyId, row.id);
      }

      if (seenRoom.has(row.roomId)) {
        clashes.push(`Clash in ${slotId}: Room ${row.roomId} double-booked (${seenRoom.get(row.roomId)} & ${row.id})`);
      } else {
        seenRoom.set(row.roomId, row.id);
      }

      if (seenSection.has(row.sectionId)) {
        clashes.push(`Clash in ${slotId}: Section ${row.sectionId} double-booked (${seenSection.get(row.sectionId)} & ${row.id})`);
      } else {
        seenSection.set(row.sectionId, row.id);
      }
    }
  }

  return clashes;
}

function findBestFacultyReplacement(row, workingTimetable, workingFaculty, unavailableFacultyId) {
  const candidates = [];

  for (const f of workingFaculty) {
    if (f.id === unavailableFacultyId) continue;

    // CRITICAL FREE-PERIOD RULE: A faculty is free ONLY during periods in freeSlots
    if (!f.freeSlots.includes(row.slotId)) continue;

    const clashReason = hasClash(workingTimetable, row, {
      facultyId: f.id,
      roomId: row.roomId,
    });
    if (clashReason) continue;

    const subjectMatch = f.subjects.some(
      (subj) => subj.toLowerCase() === row.subject.toLowerCase() || row.subject.toLowerCase().includes(subj.toLowerCase())
    );
    const assignedCount = workingTimetable.filter((t) => t.facultyId === f.id).length;

    let score = 50;
    const reasons = [`Free in ${row.slotId}`];

    if (subjectMatch) {
      score += 40;
      reasons.push(`Teaches ${row.subject}`);
    } else {
      reasons.push('Available backup faculty');
    }

    // Prefer lighter workload
    score -= assignedCount * 10;
    reasons.push(`Current load: ${assignedCount} class(es)`);

    candidates.push({
      faculty: f,
      score,
      reason: reasons.join(' · '),
    });
  }

  candidates.sort((a, b) => b.score - a.score);
  return candidates;
}

function findBestRoomReplacement(row, workingTimetable, workingRooms, sections, unavailableRoomId) {
  const section = sections.find((s) => s.id === row.sectionId);
  const requiredCapacity = section ? section.size : 0;
  const candidates = [];

  for (const r of workingRooms) {
    if (r.id === unavailableRoomId) continue;

    // CRITICAL FREE-PERIOD RULE: A room/lab is free ONLY during periods in freeSlots
    if (!r.freeSlots.includes(row.slotId)) continue;

    if (row.requiresLab && r.type !== 'LAB') continue;
    if (r.capacity < requiredCapacity) continue;

    const clashReason = hasClash(workingTimetable, row, {
      facultyId: row.facultyId,
      roomId: r.id,
    });
    if (clashReason) continue;

    let score = 60;
    const reasons = [`Free in ${row.slotId}`];

    if (row.requiresLab && r.type === 'LAB') {
      score += 30;
      reasons.push('Lab facility');
    } else if (!row.requiresLab && r.type === 'ROOM') {
      score += 20;
      reasons.push('Standard classroom');
    }

    reasons.push(`Capacity ${r.capacity} >= ${requiredCapacity}`);

    candidates.push({
      room: r,
      score,
      reason: reasons.join(' · '),
    });
  }

  candidates.sort((a, b) => b.score - a.score);
  return candidates;
}

/**
 * Normalizes disruption type aliases so ROOM_UNAVAILABLE / LAB_UNAVAILABLE
 * consistently map to ROOM_OUTAGE / LAB_OUTAGE.
 */
export function normalizeDisruptionType(type) {
  const upper = (type || '').trim().toUpperCase();
  if (upper === 'ROOM_UNAVAILABLE' || upper === 'ROOM_OUTAGE') return 'ROOM_OUTAGE';
  if (upper === 'LAB_UNAVAILABLE' || upper === 'LAB_OUTAGE') return 'LAB_OUTAGE';
  if (upper === 'FACULTY_UNAVAILABLE') return 'FACULTY_UNAVAILABLE';
  return upper;
}

/**
 * Simulates resolving a disruption against the latest active state.
 * Never mutates the passed-in state directly.
 */
export function solveDisruption(state, disruption) {
  const workingTimetable = structuredClone(state.activeTimetable);
  const workingFaculty = structuredClone(state.faculty);
  const workingRooms = structuredClone(state.rooms);

  const affectedSlotIds = parseTimeRangeToSlotIds(disruption.timeRange, state.slots);

  if (!disruption.targetId) {
    return {
      ok: false,
      error: `Target "${disruption.targetName || 'Unknown'}" does not match any faculty or room in the roster.`,
      affectedSlotIds,
      changes: [],
      proposedTimetable: workingTimetable,
      clashes: [],
    };
  }

  const normalizedType = normalizeDisruptionType(disruption.type);
  const isFaculty = normalizedType === 'FACULTY_UNAVAILABLE';
  const isRoom = normalizedType === 'ROOM_OUTAGE' || normalizedType === 'LAB_OUTAGE';

  if (!isFaculty && !isRoom) {
    return {
      ok: false,
      status: 'UNRESOLVED',
      error: `Unsupported disruption type: ${disruption.type}`,
      affectedSlotIds,
      changes: [],
      unresolved: [{ reason: `Unsupported disruption type: ${disruption.type}` }],
      proposedTimetable: workingTimetable,
      clashes: [],
    };
  }

  // Strictly match targetId (or exact name fallback) against the active faculty/rooms roster
  const targetEntity = isFaculty
    ? workingFaculty.find(
        (f) =>
          f.id === disruption.targetId ||
          f.name.toLowerCase() === (disruption.targetName || '').trim().toLowerCase()
      )
    : workingRooms.find(
        (r) =>
          r.id === disruption.targetId ||
          r.name.toLowerCase() === (disruption.targetName || '').trim().toLowerCase()
      );

  if (!targetEntity) {
    const errMsg = `Target "${disruption.targetName || disruption.targetId}" not found in ${isFaculty ? 'faculty' : 'rooms/labs'} roster.`;
    return {
      ok: false,
      status: 'UNRESOLVED',
      error: errMsg,
      affectedSlotIds,
      changes: [],
      unresolved: [{ reason: errMsg }],
      proposedTimetable: workingTimetable,
      clashes: [],
    };
  }

  const matchedTargetId = targetEntity.id;

  // Mark the unavailable entity as not free in affected slots for consecutive-disruption safety
  targetEntity.freeSlots = targetEntity.freeSlots.filter((s) => !affectedSlotIds.includes(s));

  const affectedRows = workingTimetable.filter((row) => {
    if (!affectedSlotIds.includes(row.slotId)) return false;
    return isFaculty ? row.facultyId === matchedTargetId : row.roomId === matchedTargetId;
  });

  if (affectedRows.length === 0) {
    const summaryMsg = `No scheduled classes for ${targetEntity.name} in ${affectedSlotIds.join(', ')}.`;
    return {
      ok: true,
      noImpact: true,
      status: 'NO_IMPACT',
      normalizedType,
      affectedSlotIds,
      changes: [],
      unresolved: [],
      proposedTimetable: workingTimetable,
      updatedFaculty: workingFaculty,
      updatedRooms: workingRooms,
      clashes: detectAllClashes(workingTimetable),
      summary: summaryMsg,
    };
  }

  const changes = [];

  for (const row of affectedRows) {
    const slotObj = state.slots.find((s) => s.id === row.slotId);
    const slotLabel = slotObj ? `${row.slotId} (${slotObj.label})` : row.slotId;

    if (isFaculty) {
      const candidates = findBestFacultyReplacement(
        row,
        workingTimetable,
        workingFaculty,
        matchedTargetId
      );

      if (candidates.length > 0) {
        const best = candidates[0];
        const previousFaculty = workingFaculty.find((f) => f.id === row.facultyId);
        row.facultyId = best.faculty.id;
        row.status = 'UPDATED';
        row.note = `Replaced ${previousFaculty?.name || disruption.targetName} with ${best.faculty.name}`;

        // Remove this slot from the replacement faculty's freeSlots so they aren't double-counted
        best.faculty.freeSlots = best.faculty.freeSlots.filter((s) => s !== row.slotId);

        changes.push({
          timetableId: row.id,
          slotId: row.slotId,
          slotLabel,
          sectionId: row.sectionId,
          subject: row.subject,
          resolved: true,
          status: 'UPDATED',
          fromName: previousFaculty?.name || disruption.targetName,
          toName: best.faculty.name,
          toId: best.faculty.id,
          score: best.score,
          reason: best.reason,
          alternatives: candidates.slice(1).map((c) => ({
            name: c.faculty.name,
            score: c.score,
            reason: c.reason,
          })),
        });
      } else {
        row.status = 'UNRESOLVED';
        row.note = `No free faculty available in ${slotLabel}`;
        changes.push({
          timetableId: row.id,
          slotId: row.slotId,
          slotLabel,
          sectionId: row.sectionId,
          subject: row.subject,
          resolved: false,
          status: 'UNRESOLVED',
          fromName: disruption.targetName,
          toName: null,
          toId: null,
          score: 0,
          reason: `UNRESOLVED: No faculty has ${row.slotId} in freeSlots without a timetable clash.`,
          alternatives: [],
        });
      }
    } else if (isRoom) {
      const candidates = findBestRoomReplacement(
        row,
        workingTimetable,
        workingRooms,
        state.sections,
        matchedTargetId
      );

      if (candidates.length > 0) {
        const best = candidates[0];
        const previousRoom = workingRooms.find((r) => r.id === row.roomId);
        row.roomId = best.room.id;
        row.status = 'MOVED';
        row.note = `Moved from ${previousRoom?.name || disruption.targetName} to ${best.room.name}`;

        best.room.freeSlots = best.room.freeSlots.filter((s) => s !== row.slotId);

        changes.push({
          timetableId: row.id,
          slotId: row.slotId,
          slotLabel,
          sectionId: row.sectionId,
          subject: row.subject,
          resolved: true,
          status: 'MOVED',
          fromName: previousRoom?.name || disruption.targetName,
          toName: best.room.name,
          toId: best.room.id,
          score: best.score,
          reason: best.reason,
          alternatives: candidates.slice(1).map((c) => ({
            name: c.room.name,
            score: c.score,
            reason: c.reason,
          })),
        });
      } else {
        row.status = 'UNRESOLVED';
        const labHint = row.requiresLab
          ? `Lab required for ${row.subject}. No free LAB in ${slotLabel} (Lab 1 is only free in S3 12-1).`
          : `No free room with capacity >= 40 in ${slotLabel}.`;
        row.note = labHint;

        changes.push({
          timetableId: row.id,
          slotId: row.slotId,
          slotLabel,
          sectionId: row.sectionId,
          subject: row.subject,
          resolved: false,
          status: 'UNRESOLVED',
          fromName: disruption.targetName,
          toName: null,
          toId: null,
          score: 0,
          reason: `UNRESOLVED: ${labHint}`,
          alternatives: [],
        });
      }
    }
  }

  const clashes = detectAllClashes(workingTimetable);
  const unresolved = changes.filter((c) => !c.resolved || c.status === 'UNRESOLVED');
  const resolvedChanges = changes.filter((c) => c.resolved);
  const unresolvedCount = unresolved.length;

  let status = 'RESOLVED';
  if (unresolvedCount > 0 && resolvedChanges.length === 0) {
    status = 'UNRESOLVED';
  } else if (unresolvedCount > 0 && resolvedChanges.length > 0) {
    status = 'PARTIAL';
  } else if (changes.length === 0) {
    status = 'NO_IMPACT';
  }

  return {
    ok: true,
    noImpact: false,
    status,
    hasUnresolved: unresolvedCount > 0,
    unresolvedCount,
    normalizedType,
    affectedSlotIds,
    changes,
    unresolved,
    proposedTimetable: workingTimetable,
    updatedFaculty: workingFaculty,
    updatedRooms: workingRooms,
    clashes,
  };
}

