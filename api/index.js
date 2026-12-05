require('dotenv').config();
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const cookieParser = require('cookie-parser');
const User = require('./models/User');

const app = express();
const salt = bcrypt.genSaltSync(10);

const PORT = process.env.PORT || 4000;
const SECRET = process.env.JWT_SECRET;
const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:3002';

// Middleware
app.use(cors({ credentials: true, origin: CLIENT_URL }));
app.use(express.json());
app.use(cookieParser()); // Fixed: called as a function

// Database Connection
mongoose
  .connect(process.env.MONGODB_URI)
  .then(() => console.log('Connected to MongoDB'))
  .catch((err) => console.error('MongoDB connection error:', err));

// Register
app.post('/register', async (req, res) => {
  const { username, password } = req.body;
  try {
    const userDoc = await User.create({
      username,
      password: bcrypt.hashSync(password, salt),
    });
    res.json({ id: userDoc._id, username: userDoc.username });
  } catch (e) {
    res.status(400).json({ error: e.message || 'Registration failed' });
  }
});

// Login
app.post('/login', async (req, res) => {
  const { username, password } = req.body;
  try {
    const userDoc = await User.findOne({ username });
    
    // Null check: prevents server crash if username doesn't exist
    if (!userDoc) {
      return res.status(400).json('Wrong Credentials');
    }

    const passOk = bcrypt.compareSync(password, userDoc.password);
    if (passOk) {
      jwt.sign({ username, id: userDoc._id }, SECRET, {}, (err, token) => {
        if (err) return res.status(500).json('Error signing token');
        res.cookie('token', token, { httpOnly: true }).json({
          id: userDoc._id,
          username,
        });
      });
    } else {
      res.status(400).json('Wrong Credentials');
    }
  } catch (e) {
    res.status(500).json('Server error');
  }
});

// Profile
app.get('/profile', (req, res) => {
  const { token } = req.cookies;
  if (!token) {
    return res.status(401).json('Not authenticated');
  }

  jwt.verify(token, SECRET, {}, (err, info) => {
    if (err) return res.status(403).json('Invalid token');
    res.json(info);
  });
});

// Logout
app.post('/logout', (req, res) => {
  res.cookie('token', '', { httpOnly: true }).json('ok');
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
