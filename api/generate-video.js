import supabase from './_supabase.js';

const DEFAULT_TEXT_VIDEO =
  'https://videos.pexels.com/video-files/856224/856224-hd_1280_720_25fps.mp4';
const DEFAULT_TEXT_THUMB =
  'https://images.pexels.com/photos/2085998/pexels-photo-2085998.jpeg?auto=compress&cs=tinysrgb&h=480';
const DEFAULT_IMAGE_VIDEO =
  'https://videos.pexels.com/video-files/7661645/7661645-hd_1280_720_25fps.mp4';
const DEFAULT_IMAGE_THUMB =
  'https://images.pexels.com/photos/1117210/pexels-photo-1117210.jpeg?auto=compress&cs=tinysrgb&h=480';
const DEFAULT_PREVIEW_VIDEO =
  'https://videos.pexels.com/video-files/2620043/2620043-hd_1280_720_30fps.mp4';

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

    if (req.method === 'POST') {
      const { mode, prompt, style, duration, motionPrompt, imageData, templateId } = req.body;
      if (!prompt || !style || !duration || !mode) {
        return res.status(400).json({ error: 'Missing fields' });
      }
      if (mode === 'image' && !imageData) {
        return res.status(400).json({ error: 'Missing image data' });
      }

      const { data: profileData, error: profileError } = await supabase
        .from('user_profiles_v2')
        .select('*')
        .eq('user_id', authData.user.id)
        .maybeSingle();
      if (profileError) throw profileError;

      let profile = profileData;
      if (!profile) {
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
        profile = inserted;
      }

      const isOwner = profile.role === 'owner';
      const unlimitedPlan = profile.unlimited_plan === true;
      const creditsCost = mode === 'image' ? 7 : 5;

      if (!isOwner && !unlimitedPlan && (profile.credits ?? 0) < creditsCost) {
        return res.status(400).json({ error: 'Insufficient credits', code: 'INSUFFICIENT_CREDITS' });
      }

      const payload = {
        user_id: authData.user.id,
        type: mode === 'image' ? 'image-to-video' : 'text-to-video',
        prompt,
        motion_prompt: motionPrompt || null,
        style,
        duration,
        status: 'processing',
        thumbnail_url: mode === 'image' ? DEFAULT_IMAGE_THUMB : DEFAULT_TEXT_THUMB,
        video_url: mode === 'image' ? DEFAULT_IMAGE_VIDEO : DEFAULT_TEXT_VIDEO,
        source_image_url: mode === 'image' ? imageData : null,
        credits_used: isOwner || unlimitedPlan ? 0 : creditsCost,
      };

      const { data: insertedVideo, error: insertError } = await supabase
        .from('videos')
        .insert(payload)
        .select()
        .single();
      if (insertError) throw insertError;

      const { error: renderError } = await supabase.from('video_renders').insert({
        video_id: insertedVideo.id,
        stage: 'queued',
        preview_url: DEFAULT_PREVIEW_VIDEO,
        final_url: insertedVideo.video_url,
      });
      if (renderError) throw renderError;

      const { error: usageError } = await supabase.from('usage_events').insert({
        user_id: authData.user.id,
        video_id: insertedVideo.id,
        template_id: templateId || null,
        credits_used: isOwner || unlimitedPlan ? 0 : creditsCost,
        mode,
      });
      if (usageError) throw usageError;

      if (!isOwner && !unlimitedPlan) {
        const { error: updateError } = await supabase
          .from('user_profiles_v2')
          .update({ credits: Math.max(0, (profile.credits ?? 0) - creditsCost) })
          .eq('user_id', authData.user.id);
        if (updateError) throw updateError;
      }

      return res.status(201).json({ ...insertedVideo, stage: 'queued', preview_url: DEFAULT_PREVIEW_VIDEO });
    }

    res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('API error:', err);
    res.status(500).json({ error: err.message });
  }
}
