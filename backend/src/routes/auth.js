const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const prisma = require('../db');

const router = express.Router();

router.post('/register', async (req, res) => {
  try {
    const { email, password, plan_type = 'free' } = req.body;

    const existingUser = await prisma.user.findUnique({ where: { email } });
    if (existingUser) return res.status(400).json({ detail: 'Email already registered' });

    const hashedPassword = await bcrypt.hash(password, 10);
    
    const newUser = await prisma.user.create({
      data: { email, password: hashedPassword, plan_type }
    });

    // Generate API key and secret
    const apiKey = `ak_${crypto.randomBytes(12).toString('hex')}`;
    const secret = `sk_${crypto.randomBytes(18).toString('hex')}`;
    const secretHash = await bcrypt.hash(secret, 10);

    await prisma.api_key.create({
      data: {
        key: apiKey,
        secret_hash: secretHash,
        user_id: newUser.id
      }
    });

    res.json({
      api_key: apiKey,
      secret: secret,
      user_id: newUser.id
    });
  } catch (error) {
    res.status(500).json({ detail: `Registration failed: ${error.message}` });
  }
});

router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) return res.status(401).json({ detail: 'Invalid credentials' });

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) return res.status(401).json({ detail: 'Invalid credentials' });

    const token = jwt.sign(
      { user_id: user.id },
      process.env.JWT_SECRET || 'secret',
      { expiresIn: '7d' }
    );

    res.json({
      access_token: token,
      token_type: 'bearer',
      user: {
        id: user.id,
        email: user.email,
        plan_type: user.plan_type
      }
    });
  } catch (error) {
    res.status(500).json({ detail: `Login failed: ${error.message}` });
  }
});

module.exports = router;
