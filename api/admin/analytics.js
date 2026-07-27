import supabase from '../_supabase.js';

const CREDIT_VALUE = 0.25;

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
      const { count: totalVideos } = await supabase
        .from('videos')
        .select('*', { count: 'exact', head: true });

      const now = new Date();
      const daysAgo = (days) => new Date(now.getTime() - days * 24 * 60 * 60 * 1000).toISOString();

      const { data: recentVideos } = await supabase
        .from('videos')
        .select('user_id, created_at')
        .gte('created_at', daysAgo(30));

      const activeDaily = new Set(
        recentVideos?.filter((v) => new Date(v.created_at) >= new Date(daysAgo(1))).map((v) => v.user_id)
      ).size;
      const activeWeekly = new Set(
        recentVideos?.filter((v) => new Date(v.created_at) >= new Date(daysAgo(7))).map((v) => v.user_id)
      ).size;
      const activeMonthly = new Set(recentVideos?.map((v) => v.user_id)).size;

      const { data: usageEvents } = await supabase.from('usage_events').select('*');
      const creditsConsumed = (usageEvents || []).reduce((sum, ev) => sum + (ev.credits_used || 0), 0);

      const templateCounts = {};
      (usageEvents || []).forEach((ev) => {
        if (!ev.template_id) return;
        templateCounts[ev.template_id] = (templateCounts[ev.template_id] || 0) + 1;
      });

      const { data: templates } = await supabase.from('prompt_templates').select('*');
      const templateUsage = Object.entries(templateCounts)
        .map(([id, count]) => ({
          name: templates?.find((t) => t.id === Number(id))?.name || 'Template',
          count,
        }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 5);

      const dailySeriesMap = {};
      (recentVideos || []).forEach((video) => {
        const date = video.created_at.slice(0, 10);
        dailySeriesMap[date] = (dailySeriesMap[date] || 0) + 1;
      });
      const dailySeries = Object.entries(dailySeriesMap)
        .map(([date, total]) => ({ date, total }))
        .sort((a, b) => (a.date > b.date ? 1 : -1));

      const { data: recentUsers } = await supabase
        .from('user_profiles_v2')
        .select('user_id, email');

      const usageByUser = (recentVideos || []).reduce((acc, video) => {
        acc[video.user_id] = acc[video.user_id] || { count: 0, last: null };
        acc[video.user_id].count += 1;
        acc[video.user_id].last = video.created_at;
        return acc;
      }, {});

      const recentUsersPayload = (recentUsers || []).map((user) => ({
        email: user.email,
        videos: usageByUser[user.user_id]?.count || 0,
        lastSeen: usageByUser[user.user_id]?.last || null,
      }));

      return res.status(200).json({
        totalVideos: totalVideos || 0,
        activeDaily,
        activeWeekly,
        activeMonthly,
        creditsConsumed,
        revenueEstimate: creditsConsumed * CREDIT_VALUE,
        templateUsage,
        dailySeries,
        recentUsers: recentUsersPayload,
      });
    }

    res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('API error:', err);
    res.status(500).json({ error: err.message });
  }
}
