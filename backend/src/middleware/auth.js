const prisma = require('../db');

const requireApiKey = async (req, res, next) => {
  const apiKey = req.headers['x-api-key'];
  if (!apiKey) return res.status(401).json({ detail: 'API key required' });

  try {
    const keyData = await prisma.api_key.findUnique({
      where: { key: apiKey },
      include: { user: true }
    });

    if (!keyData) return res.status(401).json({ detail: 'Invalid API key' });

    req.user = keyData.user;
    req.apiKey = keyData;
    next();
  } catch (error) {
    res.status(500).json({ detail: 'Internal Server Error verifying key' });
  }
};

module.exports = requireApiKey;
