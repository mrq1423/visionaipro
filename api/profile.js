import supabase from './_supabase.js';

const DEFAULT_CREDITS = 100;

async function ensureOwner() {
  const adminEmail = process.env.ADMIN_EMAIL;
  const adminPassword = process.env.ADMIN_PASSWORD;
  if (!adminEmail || !adminPassword) return;

  const { data: existingOwner, error: ownerError } = await supabase
    .from('user_profiles_v2')
    .select('id')
    .eq('role', 'owner')
    .maybeSingle();
  if (ownerError) throw ownerError;
  if (existingOwner) return;

  const { data: usersData, error: listError } = await supabase.auth.admin.listUsers({
    page: 1,
    perPage: 200,
  });
  if (listError) throw listError;

  let ownerUser = usersData?.users?.find((user) => user.email === adminEmail);
  if (!ownerUser) {
    const { data: created, error: createError } = await supabase.auth.admin.createUser({
      email: adminEmail,
      password: adminPassword,
      email_confirm: true,
    });
    if (createError) throw createError;
    ownerUser = created.user;
  }

  if (!ownerUser) return;

  const { error: insertError } = await supabase.from('user_profiles_v2').insert({
    user_id: ownerUser.id,
    email: adminEmail,
    credits: DEFAULT_CREDITS,
    role: 'owner',
    has_received_welcome_credits: true,
    unlimited_plan: true,
  });
  if (insertError) throw insertError;
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(204).end();

  try {
    await ensureOwner();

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

      if (data) return res.status(200).json(data);

      const { data: inserted, error: insertError } = await supabase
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
        .single();
      if (insertError) throw insertError;
      return res.status(200).json(inserted);
    }

    res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('API error:', err);
    res.status(500).json({ error: err.message });
  }
}
