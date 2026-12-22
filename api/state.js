import { getState, updateAdminAvailability } from './_lib/store.js';

export default function handler(req, res) {
  if (req.method === 'GET') {
    return res.status(200).json(getState());
  }

  if (req.method === 'PATCH') {
    const { entityType, id, freeSlots } = req.body || {};
    if (!entityType || !id || !Array.isArray(freeSlots)) {
      return res.status(400).json({ error: 'entityType, id, and freeSlots[] are required.' });
    }
    const updated = updateAdminAvailability({ entityType, id, freeSlots });
    if (!updated) {
      return res.status(404).json({ error: `${entityType} ${id} not found.` });
    }
    return res.status(200).json(updated);
  }

  res.setHeader('Allow', ['GET', 'PATCH']);
  return res.status(405).json({ error: `Method ${req.method} not allowed` });
}

