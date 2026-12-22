import { GoogleGenAI, Type } from '@google/genai';

function getClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || !apiKey.trim()) return null;
  return new GoogleGenAI({ apiKey: apiKey.trim() });
}

function getModelName() {
  return process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
}

function normalizeDisruptionType(rawType, matchedRoom = null) {
  const upper = (rawType || '').trim().toUpperCase();
  if (upper === 'LAB_UNAVAILABLE' || upper === 'LAB_OUTAGE') {
    return 'LAB_OUTAGE';
  }
  if (upper === 'ROOM_UNAVAILABLE' || upper === 'ROOM_OUTAGE') {
    return matchedRoom && matchedRoom.type === 'LAB' ? 'LAB_OUTAGE' : 'ROOM_OUTAGE';
  }
  if (upper === 'FACULTY_UNAVAILABLE') {
    return 'FACULTY_UNAVAILABLE';
  }
  return upper;
}

/**
 * Strictly validates that targetId exists in the seed/active roster.
 * Never allows AI to invent a faculty member or room.
 */
function validateAndNormalizeParsed(parsed, state) {
  const facultyMatch = state.faculty.find(
    (f) =>
      f.id === parsed.targetId ||
      f.name.toLowerCase() === (parsed.targetName || '').trim().toLowerCase()
  );

  const roomMatch = state.rooms.find(
    (r) =>
      r.id === parsed.targetId ||
      r.name.toLowerCase() === (parsed.targetName || '').trim().toLowerCase()
  );

  const normalizedType = normalizeDisruptionType(parsed.type, roomMatch);

  if (normalizedType === 'FACULTY_UNAVAILABLE') {
    return {
      type: 'FACULTY_UNAVAILABLE',
      targetName: facultyMatch ? facultyMatch.name : parsed.targetName || '',
      targetId: facultyMatch ? facultyMatch.id : null,
      timeRange: parsed.timeRange || '10-1',
      day: parsed.day || state.day || 'Today',
      reason: parsed.reason || 'Unavailable',
    };
  }

  if (normalizedType === 'ROOM_OUTAGE' || normalizedType === 'LAB_OUTAGE') {
    return {
      type: roomMatch && roomMatch.type === 'LAB' ? 'LAB_OUTAGE' : normalizedType,
      targetName: roomMatch ? roomMatch.name : parsed.targetName || '',
      targetId: roomMatch ? roomMatch.id : null,
      timeRange: parsed.timeRange || '10-1',
      day: parsed.day || state.day || 'Today',
      reason: parsed.reason || 'Room/Lab unavailable',
    };
  }

  // Fallback inference if type was ambiguous
  if (facultyMatch) {
    return {
      type: 'FACULTY_UNAVAILABLE',
      targetName: facultyMatch.name,
      targetId: facultyMatch.id,
      timeRange: parsed.timeRange || '10-1',
      day: parsed.day || state.day || 'Today',
      reason: parsed.reason || 'Unavailable',
    };
  }
  if (roomMatch) {
    return {
      type: roomMatch.type === 'LAB' ? 'LAB_OUTAGE' : 'ROOM_OUTAGE',
      targetName: roomMatch.name,
      targetId: roomMatch.id,
      timeRange: parsed.timeRange || '10-1',
      day: parsed.day || state.day || 'Today',
      reason: parsed.reason || 'Unavailable',
    };
  }

  return {
    type: normalizedType || 'FACULTY_UNAVAILABLE',
    targetName: parsed.targetName || '',
    targetId: null,
    timeRange: parsed.timeRange || '10-1',
    day: parsed.day || state.day || 'Today',
    reason: parsed.reason || 'Reported disruption',
  };
}

function offlineFallbackParse(message, state) {
  const lower = message.toLowerCase();

  let matchedFaculty = state.faculty.find((f) => lower.includes(f.name.toLowerCase()));
  let matchedRoom = state.rooms.find((r) => lower.includes(r.name.toLowerCase()));

  // Also check short forms like "302" or "lab 2"
  if (!matchedRoom) {
    matchedRoom = state.rooms.find((r) => {
      const short = r.name.toLowerCase().replace('room ', '').trim();
      return lower.includes(short);
    });
  }

  const timeMatch = message.match(
    /(\d{1,2}(?::\d{2})?\s*(?:am|pm)?\s*(?:-|to|–|—)\s*\d{1,2}(?::\d{2})?\s*(?:am|pm)?)/i
  );
  const singleHourMatch = message.match(/\bat\s+(\d{1,2})\b/i);
  const timeRange = timeMatch
    ? timeMatch[1].replace(/\s+to\s+/i, '-').replace(/\s+/g, '')
    : singleHourMatch
      ? `${singleHourMatch[1]}-${Number(singleHourMatch[1]) === 12 ? 1 : Number(singleHourMatch[1]) + 1}`
      : '10-1';

  let type = 'FACULTY_UNAVAILABLE';
  let targetName = '';
  let targetId = null;

  if (matchedRoom && (!matchedFaculty || lower.includes('room') || lower.includes('lab'))) {
    type = matchedRoom.type === 'LAB' ? 'LAB_OUTAGE' : 'ROOM_OUTAGE';
    targetName = matchedRoom.name;
    targetId = matchedRoom.id;
  } else if (matchedFaculty) {
    type = 'FACULTY_UNAVAILABLE';
    targetName = matchedFaculty.name;
    targetId = matchedFaculty.id;
  }

  return {
    parsed: {
      type,
      targetName,
      targetId,
      timeRange,
      day: state.day || 'Today',
      reason: message.trim(),
    },
    source: 'offline-fallback',
  };
}

export async function parseDisruptionMessage(message, state) {
  const ai = getClient();
  if (!ai) {
    return offlineFallbackParse(message, state);
  }

  const facultyRoster = state.faculty.map((f) => `${f.id}: ${f.name}`).join(', ');
  const roomRoster = state.rooms.map((r) => `${r.id}: ${r.name} (${r.type})`).join(', ');

  const prompt = `Parse this college timetable disruption report into strict JSON.
Message: "${message}"

Valid Faculty Roster: [${facultyRoster}]
Valid Room/Lab Roster: [${roomRoster}]
Valid Slots: S1 (10-11), S2 (11-12), S3 (12-1)

Rules:
- type must be "FACULTY_UNAVAILABLE", "ROOM_OUTAGE", or "LAB_OUTAGE".
- targetId MUST be one of the exact IDs from the rosters above, or null if not in the roster. NEVER invent an ID.
- timeRange should be formatted like "10-12", "11-12", "12-1", or "10-1".
- day should be "Today" unless specified otherwise.
- reason should be a brief 2-6 word summary.`;

  try {
    const response = await ai.models.generateContent({
      model: getModelName(),
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            type: { type: Type.STRING },
            targetName: { type: Type.STRING },
            targetId: { type: Type.STRING, nullable: true },
            timeRange: { type: Type.STRING },
            day: { type: Type.STRING },
            reason: { type: Type.STRING },
          },
          required: ['type', 'targetName', 'targetId', 'timeRange', 'day', 'reason'],
        },
      },
    });

    const rawText = response.text;
    const parsed = JSON.parse(rawText);
    return {
      parsed: validateAndNormalizeParsed(parsed, state),
      source: 'gemini',
    };
  } catch (err) {
    console.warn('Gemini parse fallback triggered:', err.message);
    return offlineFallbackParse(message, state);
  }
}

function offlineFallbackNotification(changes, disruption) {
  if (!changes || changes.length === 0) {
    return `No classes were affected by ${disruption.targetName}'s unavailability (${disruption.timeRange}).`;
  }

  const resolved = changes.filter((c) => c.resolved);
  const unresolved = changes.filter((c) => !c.resolved);
  const parts = [];

  if (resolved.length > 0) {
    const updates = resolved.map((c) =>
      c.status === 'MOVED'
        ? `${c.sectionId} ${c.subject} (${c.slotLabel}) moved to ${c.toName}`
        : `${c.sectionId} ${c.subject} (${c.slotLabel}) will be taken by ${c.toName}`
    );
    parts.push(`Timetable update: ${updates.join('; ')}.`);
  }

  if (unresolved.length > 0) {
    const pending = unresolved.map((c) => `${c.sectionId} ${c.subject} (${c.slotLabel})`);
    parts.push(`Pending coordinator action: ${pending.join(', ')} could not be reassigned automatically.`);
  }

  return parts.join(' ');
}

export async function generateStudentNotification(changes, disruption) {
  const ai = getClient();
  if (!ai) {
    return {
      message: offlineFallbackNotification(changes, disruption),
      source: 'offline-fallback',
    };
  }

  const confirmedFacts = changes.map((c) => ({
    section: c.sectionId,
    subject: c.subject,
    slot: c.slotLabel,
    status: c.status,
    from: c.fromName,
    to: c.toName,
    reason: c.reason,
  }));

  const prompt = `Write a short 1-2 sentence notification for college students based STRICTLY on these confirmed timetable changes.
Do NOT invent any names, rooms, or times not listed below.
Disruption: ${disruption.targetName} (${disruption.timeRange})
Confirmed Changes: ${JSON.stringify(confirmedFacts)}

Return JSON with a single field "notification".`;

  try {
    const response = await ai.models.generateContent({
      model: getModelName(),
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            notification: { type: Type.STRING },
          },
          required: ['notification'],
        },
      },
    });

    const parsed = JSON.parse(response.text);
    return {
      message: parsed.notification || offlineFallbackNotification(changes, disruption),
      source: 'gemini',
    };
  } catch (err) {
    console.warn('Gemini notification fallback triggered:', err.message);
    return {
      message: offlineFallbackNotification(changes, disruption),
      source: 'offline-fallback',
    };
  }
}

