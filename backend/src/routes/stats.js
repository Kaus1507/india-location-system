const express = require('express');
const prisma = require('../db');
const requireApiKey = require('../middleware/auth');

const router = express.Router();

router.get('/', requireApiKey, async (req, res) => {
  try {
    const [countries, states, districts, sub_districts, villages] = await Promise.all([
      prisma.country.count(),
      prisma.state.count(),
      prisma.district.count(),
      prisma.sub_district.count(),
      prisma.village.count()
    ]);

    // Prisma doesn't have an easy "group by state, count village" that traverses multiple relationships directly
    // So we use $queryRaw for complex joins equivalent to the Python logic
    const topStates = await prisma.$queryRaw`
      SELECT s.name as state, COUNT(v.id) as village_count
      FROM state s
      LEFT JOIN district d ON s.id = d.state_id
      LEFT JOIN sub_district sd ON d.id = sd.district_id
      LEFT JOIN village v ON sd.id = v.sub_district_id
      GROUP BY s.id, s.name
      ORDER BY village_count DESC
      LIMIT 10
    `;

    // Map BigInt to Numbers for JSON stringify since prisma $queryRaw returns BigInt for counts
    const serializedTopStates = topStates.map(row => ({
      ...row,
      village_count: Number(row.village_count)
    }));

    res.json({
      countries,
      states,
      districts,
      sub_districts,
      villages,
      top_states: serializedTopStates
    });
  } catch (error) {
    res.status(500).json({ detail: `Failed to fetch stats: ${error.message}` });
  }
});

module.exports = router;
