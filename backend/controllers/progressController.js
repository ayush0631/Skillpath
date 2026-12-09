import Progress from '../models/Progress.js';

// @desc    Get user's most recently active progress record (kept for backward compatibility)
// @route   GET /api/progress/me
// @access  Private
export const getMyProgress = async (req, res) => {
  const progress = await Progress.findOne({ user: req.user._id }).sort({ updatedAt: -1 });
  if (progress) {
    res.json({ progress });
  } else {
    res.status(404);
    throw new Error('Progress record not found');
  }
};

// @desc    Get progress for a specific roadmap
// @route   GET /api/progress/:roadmapId
// @access  Private
export const getProgressByRoadmap = async (req, res) => {
  const progress = await Progress.findOne({ user: req.user._id, roadmap: req.params.roadmapId });
  if (progress) {
    res.json({ progress });
  } else {
    res.status(404);
    throw new Error('Progress record not found');
  }
};

async function applyStepChange(progress, stepNumber, completed) {
  if (completed) {
    // Add to array if not present
    if (!progress.completedSteps.includes(stepNumber)) {
      progress.completedSteps.push(stepNumber);
      progress.recordCompletion();
    }
  } else {
    // Remove from array
    progress.completedSteps = progress.completedSteps.filter(s => s !== stepNumber);
  }

  await progress.updatePercent();
  if (progress.__v === undefined) progress.$where = { __v: null };
  progress.increment();
  await progress.save();
}

// @route   PUT /api/progress/step
// @access  Private
export const updateStepProgress = async (req, res) => {
  const { stepNumber, completed, roadmapId } = req.body;

  let progress = roadmapId
    ? await Progress.findOne({ user: req.user._id, roadmap: roadmapId })
    : await Progress.findOne({ user: req.user._id }).sort({ updatedAt: -1 });

  const maxAttempts = 5;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    if (!progress) {
      res.status(404);
      throw new Error('Progress record not found');
    }

    try {
      await applyStepChange(progress, stepNumber, completed);
      return res.json({ progress });
    } catch (error) {
      if (error.name !== 'VersionError') throw error;
      if (attempt === maxAttempts) {
        return res.status(409).json({
          message: 'Progress changed during the update. Please retry.'
        });
      }
      progress = await Progress.findOne({ _id: progress._id, user: req.user._id });
    }
  }
};
