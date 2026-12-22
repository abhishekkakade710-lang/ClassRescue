import { getState } from './_lib/store.js';

export default function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', ['GET']);
    return res.status(405).json({ error: `Method ${req.method} not allowed` });
  }
  const state = getState();
  return res.status(200).json({
    version: state.version,
    notifications: state.notifications,
  });
}

