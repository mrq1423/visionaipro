import supabase from '../_supabase.js';

const DEFAULT_CREDITS = 100;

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

    if (req.method === 'GET') {
      const { data, error } = await supabase
        .from('user_profiles_v2')
        .select('*')
        .eq('user_id', authData.user.id)
        .maybeSingle();
      if (error) throw error;

      const profile = data
        ? data
        : (
            await supabase
              .from('user_profiles_v2')
              .insert({
                user_id: authData.user.id,
                email: authData.user.email,
                credits: DEFAULT_CREDITS,
                role: 'user',
                has_received_welcome_credits: true,
                unlimited_plan: false,
              })
              .select()
              .single()
          ).data;

      return res.status(200).json({
        credits: profile?.credits ?? DEFAULT_CREDITS,
        role: profile?.role ?? 'user',
        unlimitedPlan: Boolean(profile?.unlimited_plan),
        hasReceivedWelcomeCredits: Boolean(profile?.has_received_welcome_credits),
      });
    }

    res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('API error:', err);
    res.status(500).json({ error: err.message });
  }
}
