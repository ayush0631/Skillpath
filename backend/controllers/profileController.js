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

  // 1. Always create a new Profile so a user can hold multiple learning goals
  //    at once (one profile per goal), instead of overwriting the existing one.
  const profile = await Profile.create({
    user: req.user._id,
    learningGoal,
    currentLevel,
    weeklyHours
  });

  // 2. Generate a roadmap via AI for this specific goal
  const roadmapData = await generateRoadmapWithAI(learningGoal, currentLevel, weeklyHours);

  // 3. Always create a new Roadmap tied to this profile/goal
  const roadmap = await Roadmap.create({
    user: req.user._id,
    profile: profile._id,
    ...roadmapData
  });

  // 4. Create a fresh Progress record tied to this specific roadmap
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
