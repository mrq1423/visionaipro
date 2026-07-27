import supabase from './_supabase.js';

const DEFAULT_VIDEO =
  'https://videos.pexels.com/video-files/7661645/7661645-hd_1280_720_25fps.mp4';
const DEFAULT_THUMB =
  'https://images.pexels.com/photos/1117210/pexels-photo-1117210.jpeg?auto=compress&cs=tinysrgb&h=480';
const DEFAULT_CREDITS = 50;

async function resetCreditsIfNeeded(profile) {
  if (!profile || profile.role === 'owner') return profile;
  const lastReset = profile.last_credit_reset ? new Date(profile.last_credit_reset).getTime() : 0;
  const now = Date.now();
  if (!lastReset || now - lastReset >= 24 * 60 * 60 * 1000) {
    const { data: updated, error } = await supabase
      .from('user_profiles')
      .update({ credits: DEFAULT_CREDITS, last_credit_reset: new Date().toISOString() })
      .eq('user_id', profile.user_id)
      .select()
      .single();
    if (error) throw error;
    return updated;
  }
  return profile;
}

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
      const { prompt, style, duration, motionPrompt, imageData } = req.body;
      if (!prompt || !style || !duration || !imageData) {
        return res.status(400).json({ error: 'Missing fields' });
      }

      const { data: profileData, error: profileError } = await supabase
        .from('user_profiles')
        .select('*')
        .eq('user_id', authData.user.id)
        .maybeSingle();
      if (profileError) throw profileError;

      const profile = await resetCreditsIfNeeded(profileData);
      const isOwner = profile?.role === 'owner';
      const creditsCost = 7;

      if (!isOwner && (profile?.credits ?? 0) < creditsCost) {
        return res.status(400).json({ error: 'Insufficient credits' });
      }

      const { data: inserted, error: insertError } = await supabase
        .from('videos')
        .insert({
          user_id: authData.user.id,
          type: 'image-to-video',
          prompt,
          motion_prompt: motionPrompt || null,
          style,
          duration,
          status: 'processing',
          thumbnail_url: DEFAULT_THUMB,
          video_url: DEFAULT_VIDEO,
          source_image_url: imageData,
          credits_used: isOwner ? 0 : creditsCost,
        })
        .select()
        .single();
      if (insertError) throw insertError;

      if (!isOwner) {
        const { error: creditError } = await supabase
          .from('user_profiles')
          .update({ credits: (profile?.credits ?? 0) - creditsCost })
          .eq('user_id', authData.user.id);
        if (creditError) throw creditError;
      }

      return res.status(201).json(inserted);
    }

    res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('API error:', err);
    res.status(500).json({ error: err.message });
  }
}
