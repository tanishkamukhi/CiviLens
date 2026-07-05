const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { OAuth2Client } = require('google-auth-library');

const users = [];
const JWT_SECRET = process.env.JWT_SECRET || 'civilens-secret';
const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

const createToken = (user) => jwt.sign({ id: user.id, email: user.email, role: user.role }, JWT_SECRET, { expiresIn: '7d' });

const serializeUser = (user) => ({ id: user.id, name: user.name, email: user.email, role: user.role });

router.get('/google-config', (req, res) => {
  res.json({ clientId: process.env.GOOGLE_CLIENT_ID || null });
});

router.post('/register', async (req, res) => {
  const { name, email, password } = req.body;
  if (!name || !email || !password) {
    return res.status(400).json({ message: 'All fields are required' });
  }

  const existing = users.find((user) => user.email === email);
  if (existing) {
    return res.status(409).json({ message: 'User already exists' });
  }

  const hashedPassword = await bcrypt.hash(password, 10);
  const user = { id: Date.now(), name, email, password: hashedPassword, role: 'citizen' };
  users.push(user);

  const token = createToken(user);
  res.status(201).json({ token, user: serializeUser(user) });
});

router.post('/login', async (req, res) => {
  const { email, password } = req.body;
  const user = users.find((entry) => entry.email === email);
  if (!user) {
    return res.status(401).json({ message: 'Invalid credentials' });
  }

  const valid = await bcrypt.compare(password, user.password);
  if (!valid) {
    return res.status(401).json({ message: 'Invalid credentials' });
  }

  const token = createToken(user);
  res.json({ token, user: serializeUser(user) });
});

router.post('/google', async (req, res) => {
  const { credential } = req.body;
  if (!credential) {
    return res.status(400).json({ message: 'Google credential is missing' });
  }

  try {
    const ticket = await googleClient.verifyIdToken({
      idToken: credential,
      audience: process.env.GOOGLE_CLIENT_ID,
    });

    const payload = ticket.getPayload();
    const email = payload?.email;
    const name = payload?.name || payload?.given_name || email?.split('@')[0] || 'Google User';

    if (!email) {
      return res.status(401).json({ message: 'Unable to read your Google profile' });
    }

    let user = users.find((entry) => entry.email === email);
    if (!user) {
      user = {
        id: Date.now(),
        name,
        email,
        password: null,
        role: 'citizen',
        googleId: payload?.sub,
      };
      users.push(user);
    } else if (!user.googleId) {
      user.googleId = payload?.sub;
    }

    const token = createToken(user);
    res.json({ token, user: serializeUser(user) });
  } catch (error) {
    console.error('Google auth error:', error.message);
    res.status(401).json({ message: 'Google authentication failed' });
  }
});

module.exports = router;
