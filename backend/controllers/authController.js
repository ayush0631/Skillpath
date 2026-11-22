import crypto from 'crypto';

import sendEmail from '../utils/sendEmail.js';
import User from '../models/User.js';
import generateToken, { cookieOptions } from '../utils/generateToken.js';
import { isValidEmail, isValidPassword, normalizeEmail } from '../utils/validators.js';

const sendVerificationEmail = async (user) => {
  try {
    const token = crypto.randomBytes(32).toString('hex');
    user.emailVerificationToken = crypto.createHash('sha256').update(token).digest('hex');
    user.emailVerificationExpires = new Date(Date.now() + 24 * 60 * 60 * 1000);
    await user.save();

    const url = `${process.env.CLIENT_URL || 'http://localhost:5173'}/verify-email/${token}`;
    await sendEmail({
      to: user.email,
      subject: 'Verify your SkillPath AI email',
      text: `Confirm your email to activate your account (valid for 24 hours):\n${url}\n\nIf you didn't sign up, ignore this email.`,
      html: `<p>Confirm your email to activate your account (valid for 24 hours):</p><p><a href="${url}">Verify email</a></p><p>If you didn't sign up, ignore this email.</p>`
    });
  } catch (err) {
    console.error('Verification email failed:', err.message);
  }
};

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

  await sendVerificationEmail(user);

  res.status(201).json({
    message: 'Account created. Please check your email to verify your account.'
  });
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
    if (!user.emailVerified) {
      res.status(403);
      throw new Error('Please verify your email before signing in');
    }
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
  user.tokenVersion += 1;
  user.emailVerified = true;
  await user.save();

  res.json({ message: 'Password reset successful. Please sign in.' });
};

// @route   POST /api/auth/verify-email/:token
// @access  Public
export const verifyEmail = async (req, res) => {
  const hashedToken = crypto.createHash('sha256').update(req.params.token).digest('hex');

  const user = await User.findOne({
    emailVerificationToken: hashedToken,
    emailVerificationExpires: { $gt: new Date() }
  });

  if (!user) {
    res.status(400);
    throw new Error('Verification link is invalid or has expired');
  }

  user.emailVerified = true;
  user.emailVerificationToken = undefined;
  user.emailVerificationExpires = undefined;
  await user.save();

  res.json({ message: 'Email verified. You can now sign in.' });
};

// @route   POST /api/auth/resend-verification
// @access  Public
export const resendVerification = async (req, res) => {
  const { email } = req.body;

  if (typeof email !== 'string') {
    res.status(400);
    throw new Error('Please provide your email');
  }

  const user = await User.findOne({ email: normalizeEmail(email) });

  res.json({ message: 'If that account exists and is not verified, a new link has been sent.' });

  if (user && user.isActive && !user.emailVerified) {
    await sendVerificationEmail(user);
  }
};