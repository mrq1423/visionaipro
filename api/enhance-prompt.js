export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(204).end();

  try {
    if (req.method === 'POST') {
      const { prompt, style } = req.body;
      if (!prompt) return res.status(400).json({ error: 'Missing prompt' });

      const enhancedPrompt = `Cinematic shot of ${prompt}, atmospheric lighting, ${
        style || 'cinematic'
      } mood, slow motion, shallow depth of field, ultra realistic, 4k, film style, dramatic color grading.`;

      return res.status(200).json({ enhancedPrompt });
    }

    res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('API error:', err);
    res.status(500).json({ error: err.message });
  }
}
