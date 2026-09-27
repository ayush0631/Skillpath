import Roadmap from '../models/Roadmap.js';
import Progress from '../models/Progress.js';
import Profile from '../models/Profile.js';
import { generateRoadmapWithAI } from '../services/aiService.js';

// @desc    Get user's most recently created roadmap (kept for backward compatibility)
// @route   GET /api/roadmaps/me
// @access  Private
export const getMyRoadmap = async (req, res) => {
  const roadmap = await Roadmap.findOne({ user: req.user._id }).sort({ createdAt: -1 });
  if (roadmap) {
    res.json({ roadmap });
  } else {
    res.status(404);
    throw new Error('Roadmap not found');
  }
};

// @desc    Get all roadmaps (one per goal) belonging to the user
// @route   GET /api/roadmaps
// @access  Private
export const getMyRoadmaps = async (req, res) => {
  const roadmaps = await Roadmap.find({ user: req.user._id }).sort({ createdAt: -1 });
  res.json({ roadmaps });
};

// @desc    Get a single roadmap by id (must belong to the requesting user)
// @route   GET /api/roadmaps/:id
// @access  Private
export const getRoadmapById = async (req, res) => {
  const roadmap = await Roadmap.findOne({ _id: req.params.id, user: req.user._id });
  if (roadmap) {
    res.json({ roadmap });
  } else {
    res.status(404);
    throw new Error('Roadmap not found');
  }
};

// @desc    Regenerate a roadmap manually. If roadmapId is provided, only that
//          specific goal's roadmap is regenerated; otherwise falls back to the
//          most recently created roadmap for backward compatibility.
// @route   POST /api/roadmaps/regenerate
// @access  Private
export const regenerateRoadmap = async (req, res) => {
  const { goal, level, weeklyHours, roadmapId } = req.body;

  if (!goal || !level) {
    res.status(400);
    throw new Error('Goal and level required to regenerate');
  }

  const roadmapData = await generateRoadmapWithAI(goal, level, weeklyHours || 5);

  let roadmap = roadmapId
    ? await Roadmap.findOne({ _id: roadmapId, user: req.user._id })
    : await Roadmap.findOne({ user: req.user._id }).sort({ createdAt: -1 });

  if (roadmap) {
    roadmap.goal = roadmapData.goal;
    roadmap.level = roadmapData.level;
    roadmap.weeklyHours = roadmapData.weeklyHours;
    roadmap.steps = roadmapData.steps;
    roadmap.estimatedDuration = roadmapData.estimatedDuration;
    roadmap.aiGenerated = roadmapData.aiGenerated;
    await roadmap.save();
  } else {
    roadmap = await Roadmap.create({ user: req.user._id, ...roadmapData });
  }

  // Reset progress for this specific roadmap
  let progress = await Progress.findOne({ user: req.user._id, roadmap: roadmap._id });
  if (progress) {
    progress.completedSteps = [];
    progress.percentComplete = 0;
    await progress.save();
  } else {
    progress = await Progress.create({ user: req.user._id, roadmap: roadmap._id });
  }

  res.json({ roadmap, progress });
};


export const deleteRoadmap = async (req, res) => {
  const roadmap = await Roadmap.findOne({ _id: req.params.id, user: req.user._id });

  if (!roadmap) {
    res.status(404);
    throw new Error('Roadmap not found');
  }

  await Promise.all([
    Progress.deleteMany({ user: req.user._id, roadmap: roadmap._id }),
    Profile.deleteOne({ _id: roadmap.profile, user: req.user._id }),
    Roadmap.deleteOne({ _id: roadmap._id }),
  ]);

  res.json({ message: 'Goal deleted', roadmapId: roadmap._id });
};