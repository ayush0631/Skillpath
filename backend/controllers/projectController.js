import SavedProject from '../models/SavedProject.js';
import Profile from '../models/Profile.js';
import Roadmap from '../models/Roadmap.js';
import { generateProjectRecommendations } from '../services/aiService.js';

// @desc    Get AI project recommendations for a specific goal (or the user's
//          most recent goal if no roadmapId is given)
// @route   GET /api/projects/recommendations?roadmapId=...
// @access  Private
export const getRecommendations = async (req, res) => {
  const { roadmapId } = req.query;

  let level = 'beginner';
  let goal;

  if (roadmapId) {
    const roadmap = await Roadmap.findOne({ _id: roadmapId, user: req.user._id });
    if (roadmap) {
      level = roadmap.level;
      goal = roadmap.goal;
    }
  }

  if (!goal) {
    // Fall back to the most recently created profile for backward compatibility
    const profile = await Profile.findOne({ user: req.user._id }).sort({ createdAt: -1 });
    if (profile) {
      level = profile.currentLevel;
      goal = profile.learningGoal;
    }
  }

  const projects = await generateProjectRecommendations(level, goal);
  res.json({ projects });
};

// @desc    Save a project to profile
// @route   POST /api/projects/save
// @access  Private
export const saveProject = async (req, res) => {
  const { title, description, difficulty, techStack, estimatedTime } = req.body;

  const project = await SavedProject.create({
    user: req.user._id,
    title,
    description,
    difficulty,
    techStack,
    estimatedTime
  });

  res.status(201).json({ project });
};

// @desc    Get user's saved projects
// @route   GET /api/projects/saved
// @access  Private
export const getSavedProjects = async (req, res) => {
  const projects = await SavedProject.find({ user: req.user._id });
  res.json({ projects });
};
