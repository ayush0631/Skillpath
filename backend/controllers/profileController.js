import Profile from '../models/Profile.js';
import Roadmap from '../models/Roadmap.js';
import Progress from '../models/Progress.js';
import { generateRoadmapWithAI } from '../services/aiService.js';

// @desc    Create a new profile/goal and generate a roadmap for it
//          (users can have multiple goals, each with its own roadmap)
// @route   POST /api/profiles
// @access  Private
export const createProfile = async (req, res) => {
  const { learningGoal, currentLevel, weeklyHours } = req.body;

  const profile = await Profile.create({
    user: req.user._id,
    learningGoal,
    currentLevel,
    weeklyHours
  });

  const roadmapData = await generateRoadmapWithAI(learningGoal, currentLevel, weeklyHours);

  const roadmap = await Roadmap.create({
    user: req.user._id,
    profile: profile._id,
    ...roadmapData
  });

  const progress = await Progress.create({
    user: req.user._id,
    roadmap: roadmap._id,
    completedSteps: [],
    percentComplete: 0
  });

  res.status(201).json({ profile, roadmap, progress });
};

// @desc    Get user's most recently created profile (kept for backward compatibility)
// @route   GET /api/profiles/me
// @access  Private
export const getProfile = async (req, res) => {
  const profile = await Profile.findOne({ user: req.user._id }).sort({ createdAt: -1 });
  if (profile) {
    res.json({ profile });
  } else {
    res.status(404);
    throw new Error('Profile not found');
  }
};

// @desc    Get all of the user's profiles/goals
// @route   GET /api/profiles
// @access  Private
export const getProfiles = async (req, res) => {
  const profiles = await Profile.find({ user: req.user._id }).sort({ createdAt: -1 });
  res.json({ profiles });
};
