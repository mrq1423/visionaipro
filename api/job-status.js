import supabase from './_supabase.js';

const PREVIEW_DELAY_MS = 12000;
const FINAL_DELAY_MS = 26000;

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
      const { id } = req.query;
      if (!id) return res.status(400).json({ error: 'Missing id' });

      const { data: job, error } = await supabase
        .from('videos')
        .select('*')
        .eq('id', id)
        .eq('user_id', authData.user.id)
        .single();
      if (error) throw error;

      const { data: renderData, error: renderError } = await supabase
        .from('video_renders')
        .select('*')
        .eq('video_id', job.id)
        .single();
      if (renderError) throw renderError;

      const created = new Date(job.created_at).getTime();
      const elapsed = Date.now() - created;
      let stage = renderData.stage || 'queued';

      if (elapsed > PREVIEW_DELAY_MS && stage === 'queued') {
        const { data: updated, error: updateError } = await supabase
          .from('video_renders')
          .update({ stage: 'preview', updated_at: new Date().toISOString() })
          .eq('video_id', job.id)
          .select()
          .single();
        if (updateError) throw updateError;
        stage = updated.stage;
      }

      if (elapsed > FINAL_DELAY_MS && job.status !== 'completed') {
        const { data: updatedJob, error: updateJobError } = await supabase
          .from('videos')
          .update({ status: 'completed', updated_at: new Date().toISOString() })
          .eq('id', job.id)
          .eq('user_id', authData.user.id)
          .select()
          .single();
        if (updateJobError) throw updateJobError;
        job.status = updatedJob.status;

        const { data: updatedRender, error: updateRenderError } = await supabase
          .from('video_renders')
          .update({ stage: 'final', updated_at: new Date().toISOString() })
          .eq('video_id', job.id)
          .select()
          .single();
        if (updateRenderError) throw updateRenderError;
        stage = updatedRender.stage;
      }

      return res.status(200).json({
        ...job,
        stage,
        preview_url: renderData.preview_url,
        final_url: renderData.final_url,
      });
    }

    res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('API error:', err);
    res.status(500).json({ error: err.message });
  }
}
