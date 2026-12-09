import mongoose from 'mongoose';

const progressSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    roadmap: { type: mongoose.Schema.Types.ObjectId, ref: 'Roadmap', required: true },
    completedSteps: [{ type: Number }], // Array of completed stepNumbers
    percentComplete: { type: Number, default: 0 },
    lastActive: { type: Date, default: null },
    streak: { type: Number, default: 0 }
  },
  { timestamps: true }
);

function calendarDay(date) {
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000;
}

function daysSinceCompletion(lastActive, now) {
  return lastActive ? calendarDay(now) - calendarDay(lastActive) : Infinity;
}

progressSchema.methods.recordCompletion = function (now = new Date()) {
  const days = daysSinceCompletion(this.lastActive, now);
  if (!this.streak || days > 1) {
    this.streak = 1;
  } else if (days === 1) {
    this.streak += 1;
  }
  this.lastActive = now;
};

progressSchema.set('toJSON', {
  transform(_doc, result) {
    if (daysSinceCompletion(result.lastActive, new Date()) > 1) result.streak = 0;
    return result;
  }
});

// Method to calculate percent complete
progressSchema.methods.updatePercent = async function() {
  const roadmap = await mongoose.model('Roadmap').findById(this.roadmap);
  if (!roadmap || roadmap.steps.length === 0) return 0;
  
  const total = roadmap.steps.length;
  const completed = this.completedSteps.length;
  this.percentComplete = (completed / total) * 100;
  return this.percentComplete;
};

const Progress = mongoose.model('Progress', progressSchema);
export default Progress;
