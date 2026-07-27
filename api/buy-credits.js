import supabase from './_supabase.js';

const PLANS = {
  starter: { credits: 500, unlimited: false },
  pro: { credits: 2000, unlimited: false },
  unlimited: { credits: 0, unlimited: true },
};

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(204).end();

  try {
    if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

    const token = req.headers.authorization?.replace('Bearer ', '');
    if (!token) return res.status(401).json({ error: 'Unauthorized' });

    const { data: authData, error: authError } = await supabase.auth.getUser(token);
    if (authError || !authData?.user) return res.status(401).json({ error: 'Invalid token' });

    const { planId, paymentReference } = req.body;
    if (!planId || !PLANS[planId]) {
      return res.status(400).json({ error: 'Invalid plan' });
    }

    if (!paymentReference) {
      return res.status(400).json({ error: 'Missing payment reference' });
    }

    const { data: profile, error: profileError } = await supabase
      .from('user_profiles_v2')
      .select('*')
      .eq('user_id', authData.user.id)
      .single();
    if (profileError) throw profileError;

    const plan = PLANS[planId];
    const updates = {
      credits: plan.unlimited ? profile.credits : (profile.credits ?? 0) + plan.credits,
      unlimited_plan: plan.unlimited,
    };

    const { data: updated, error: updateError } = await supabase
      .from('user_profiles_v2')
      .update(updates)
      .eq('user_id', authData.user.id)
      .select()
      .single();
    if (updateError) throw updateError;

    return res.status(200).json(updated);
  } catch (err) {
    console.error('API error:', err);
    res.status(500).json({ error: err.message });
  }
}
