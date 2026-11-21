import crypto from 'crypto';

import sendEmail from '../utils/sendEmail.js';
import User from '../models/User.js';
import generateToken, { cookieOptions } from '../utils/generateToken.js';
import { isValidEmail, isValidPassword, normalizeEmail } from '../utils/validators.js';

// @desc    Register a new user
// @route   POST /api/auth/register
// @access  Public
export const registerUser = async (req, res) => {
  const { name, email, password } = req.body;

  if (!name || !email || !password) {
    res.status(400);
    throw new Error('Please add all fields');
  }

  if (typeof email !== 'string') {
    res.status(400);
    throw new Error('Invalid email format');
  }

  const normalizedEmail = normalizeEmail(email);

  if (!isValidEmail(normalizedEmail)) {
    res.status(400);
    throw new Error('Invalid email format');
  }

  if (!isValidPassword(password)) {
    res.status(400);
    throw new Error('Password must be between 8 and 72 characters');
  }

  const userExists = await User.findOne({ email: normalizedEmail });

  if (userExists) {
    res.status(400);
    throw new Error('User already exists');
  }

  const user = await User.create({
    name,
    email: normalizedEmail,
    password
  });

  if (user) {
    generateToken(res, user._id, user.tokenVersion);
    res.status(201).json({
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role
      }
    });
  } else {
    res.status(400);
    throw new Error('Invalid user data');
  }
};

// @desc    Auth user & get token
// @route   POST /api/auth/login
// @access  Public
export const loginUser = async (req, res) => {
  const { email, password } = req.body;

  if (typeof email !== 'string' || typeof password !== 'string') {
    res.status(400);
    throw new Error('Please provide email and password');
  }

  const user = await User.findOne({ email: normalizeEmail(email) });
  if (user && !user.isActive) {
    res.status(401);
    throw new Error('Your account has been disabled by an admin');
  }

  if (user && (await user.matchPassword(password))) {
    generateToken(res, user._id, user.tokenVersion);
    res.json({
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role
      }
    });
  } else {
    res.status(401);
    throw new Error('Invalid email or password');
  }
};

// @desc    Logout user / clear cookie
// @route   POST /api/auth/logout
// @access  Public
export const logoutUser = (req, res) => {
  res.clearCookie('jwt', cookieOptions());
  res.status(200).json({ message: 'Logged out successfully' });
};

// @desc    Get current logged in user
// @route   GET /api/auth/me
// @access  Private
export const getMe = async (req, res) => {
  // req.user is set by the protect middleware
  res.status(200).json({
    user: {
      _id: req.user._id,
      name: req.user.name,
      email: req.user.email,
      role: req.user.role
    }
  });
};

// @desc    Request password reset link
// @route   POST /api/auth/forgot-password
// @access  Public
export const forgotPassword = async (req, res) => {
  const { email } = req.body;

  if (typeof email !== 'string') {
    res.status(400);
    throw new Error('Please provide your email');
  }

  const user = await User.findOne({ email: normalizeEmail(email) });

  // Same response and timing whether or not the account exists
  res.json({ message: 'If an account with that email exists, a reset link has been sent.' });

  if (!user || !user.isActive) return;

  try {
    const resetToken = crypto.randomBytes(32).toString('hex');
    user.passwordResetToken = crypto.createHash('sha256').update(resetToken).digest('hex');
    user.passwordResetExpires = new Date(Date.now() + 15 * 60 * 1000);
    await user.save();

    const resetUrl = `${process.env.CLIENT_URL || 'http://localhost:5173'}/reset-password/${resetToken}`;
    await sendEmail({
      to: user.email,
      subject: 'Reset your SkillPath AI password',
      text: `Use this link to reset your password (valid for 15 minutes):\n${resetUrl}\n\nIf you didn't request this, ignore this email.`,
      html: `<p>Use this link to reset your password (valid for 15 minutes):</p><p><a href="${resetUrl}">Reset password</a></p><p>If you didn't request this, ignore this email.</p>`
    });
  } catch (err) {
    console.error('Password reset email failed:', err.message);
  }
};

// @desc    Reset password using token
// @route   POST /api/auth/reset-password/:token
// @access  Public
export const resetPassword = async (req, res) => {
  const { password } = req.body;

  if (!isValidPassword(password)) {
    res.status(400);
    throw new Error('Password must be between 8 and 72 characters');
  }

  const hashedToken = crypto.createHash('sha256').update(req.params.token).digest('hex');

  const user = await User.findOne({
    passwordResetToken: hashedToken,
    passwordResetExpires: { $gt: new Date() }
  });

  if (!user) {
    res.status(400);
    throw new Error('Reset link is invalid or has expired');
  }

  user.password = password;
  user.passwordResetToken = undefined;
  user.passwordResetExpires = undefined;
  user.tokenVersion += 1; // signs out all existing sessions
  await user.save();

  res.json({ message: 'Password reset successful. Please sign in.' });
};