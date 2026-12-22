import { resetState } from './_lib/store.js';

export default function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({ error: `Method ${req.method} not allowed` });
  }
  const state = resetState();
  return res.status(200).json({ ok: true, state });
}

