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

  const user = req.user._id;
  const project = new SavedProject({ user, title, description, difficulty, techStack, estimatedTime });
  await project.validate();

  const identity = { user, title: project.title, description: project.description };
  project.bookmarkKey = JSON.stringify([String(user), project.title, project.description]);
  await SavedProject.init();

  // Reuse bookmarks created before bookmarkKey was introduced, too.
  const existing = await SavedProject.findOne(identity).sort({ _id: 1 });
  if (existing) return res.json({ project: existing });

  try {
    await project.save();
  } catch (error) {
    if (error.code !== 11000 || !error.keyPattern?.bookmarkKey) throw error;
    const saved = await SavedProject.findOne(identity).sort({ _id: 1 });
    if (!saved) throw error;
    return res.json({ project: saved });
  }
  res.status(201).json({ project: project.toObject({ useProjection: true }) });
};

// @desc    Get user's saved projects
// @route   GET /api/projects/saved
// @access  Private
export const getSavedProjects = async (req, res) => {
  const saved = await SavedProject.find({ user: req.user._id }).sort({ _id: 1 });
  const seen = new Set();
  const projects = saved.filter(({ title, description }) => {
    const key = JSON.stringify([title, description]);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  res.json({ projects });
};
