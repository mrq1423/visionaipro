import supabase from '../_supabase.js';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(204).end();

  try {
    if (req.method === 'POST') {
      const { eventType, metadata } = req.body;
      if (!eventType) return res.status(400).json({ error: 'Missing eventType' });

      const token = req.headers.authorization?.replace('Bearer ', '');
      let userId = null;
      if (token) {
        const { data: authData } = await supabase.auth.getUser(token);
        userId = authData?.user?.id ?? null;
      }

      const { error } = await supabase.from('analytics_events').insert({
        event_type: eventType,
        metadata: metadata || null,
        user_id: userId,
      });
      if (error) throw error;

      return res.status(201).json({ ok: true });
    }

    res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('API error:', err);
    res.status(500).json({ error: err.message });
  }
}
