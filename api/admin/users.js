import supabase from '../_supabase.js';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(204).end();

  try {
    const token = req.headers.authorization?.replace('Bearer ', '');
    if (!token) return res.status(401).json({ error: 'Unauthorized' });

    const { data: authData, error: authError } = await supabase.auth.getUser(token);
    if (authError || !authData?.user) return res.status(401).json({ error: 'Invalid token' });

    const { data: profile, error: profileError } = await supabase
      .from('user_profiles_v2')
      .select('*')
      .eq('user_id', authData.user.id)
      .single();
    if (profileError) throw profileError;

    if (profile.role !== 'owner') {
      return res.status(403).json({ error: 'Forbidden' });
    }

    if (req.method === 'GET') {
      const { data: users, error } = await supabase.from('user_profiles_v2').select('*');
      if (error) throw error;

      const { data: videos, error: videoError } = await supabase
        .from('videos')
        .select('user_id');
      if (videoError) throw videoError;

      const counts = videos.reduce((acc, video) => {
        acc[video.user_id] = (acc[video.user_id] || 0) + 1;
        return acc;
      }, {});

      const payload = users.map((user) => ({
        user_id: user.user_id,
        email: user.email,
        role: user.role,
        credits: user.credits ?? 0,
        total_jobs: counts[user.user_id] || 0,
        unlimited_plan: user.unlimited_plan === true,
      }));

      return res.status(200).json(payload);
    }

    res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('API error:', err);
    res.status(500).json({ error: err.message });
  }
}
