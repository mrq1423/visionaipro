import supabase from './_supabase.js';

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

    if (req.method === 'POST') {
      const { amount } = req.body;
      const { data: profile, error } = await supabase
        .from('user_profiles')
        .select('credits, role')
        .eq('user_id', authData.user.id)
        .single();
      if (error) throw error;

      if (profile.role === 'owner') {
        return res.status(200).json(profile);
      }

      const newCredits = (profile?.credits ?? 0) + Number(amount || 0);
      const { data: updated, error: updateError } = await supabase
        .from('user_profiles')
        .update({ credits: newCredits })
        .eq('user_id', authData.user.id)
        .select()
        .single();
      if (updateError) throw updateError;
      return res.status(200).json(updated);
    }

    res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('API error:', err);
    res.status(500).json({ error: err.message });
  }
}
