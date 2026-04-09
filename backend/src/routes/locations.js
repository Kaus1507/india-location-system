const express = require('express');
const prisma = require('../db');
const requireApiKey = require('../middleware/auth');

const router = express.Router();

router.get('/villages', requireApiKey, async (req, res) => {
  const startTime = Date.now();
  try {
    const { q, state_id, district_id, sub_district_id, limit = 50, offset = 0 } = req.query;

    const where = {};
    
    if (q) {
      where.name = { contains: q, mode: 'insensitive' };
    }
    if (sub_district_id) {
      where.sub_district_id = parseInt(sub_district_id);
    } else if (district_id) {
      where.sub_district = { district_id: parseInt(district_id) };
    } else if (state_id) {
      where.sub_district = { district: { state_id: parseInt(state_id) } };
    }

    const [villages, total_count] = await Promise.all([
      prisma.village.findMany({
        where,
        take: parseInt(limit),
        skip: parseInt(offset),
        include: {
          sub_district: {
            include: {
              district: {
                include: { state: true }
              }
            }
          }
        },
        orderBy: { name: 'asc' }
      }),
      prisma.village.count({ where })
    ]);

    // Flattening mapped results slightly to match old API format
    const data = villages.map(v => ({
      id: v.id,
      name: v.name,
      code: v.code,
      sub_district_id: v.sub_district?.id,
      sub_district_name: v.sub_district?.name,
      district_id: v.sub_district?.district?.id,
      district_name: v.sub_district?.district?.name,
      state_id: v.sub_district?.district?.state?.id,
      state_name: v.sub_district?.district?.state?.name
    }));

    const responseTime = Date.now() - startTime;

    // Async log
    prisma.api_log.create({
      data: {
        api_key_id: req.apiKey.id,
        user_id: req.user.id,
        endpoint: '/api/v1/locations/villages',
        response_time: responseTime,
        status_code: 200
      }
    }).catch(e => console.error('Failed to log API usage:', e.message));

    res.json({
      data,
      count: data.length,
      total: total_count,
      limit: parseInt(limit),
      offset: parseInt(offset),
      response_time_ms: responseTime
    });

  } catch (error) {
    res.status(500).json({ detail: `Query failed: ${error.message}` });
  }
});

router.get('/village/:code', requireApiKey, async (req, res) => {
  try {
    const village = await prisma.village.findUnique({
      where: { code: req.params.code },
      include: {
        sub_district: {
          include: {
            district: {
              include: {
                state: {
                  include: { country: true }
                }
              }
            }
          }
        }
      }
    });

    if (!village) return res.status(404).json({ detail: 'Village not found' });

    res.json(village);
  } catch (error) {
    res.status(500).json({ detail: `Lookup failed: ${error.message}` });
  }
});

module.exports = router;
