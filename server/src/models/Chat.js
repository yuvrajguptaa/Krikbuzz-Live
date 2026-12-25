import mongoose from 'mongoose';

const chatSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    userName: {
      type: String,
      required: true,
    },
    matchId: {
      type: String,
      required: true,
      index: true,
    },
    text: {
      type: String,
      required: true,
      maxlength: 500,
    },
    moderationStatus: {
      type: String,
      enum: ['approved', 'blocked'],
      default: 'approved',
      required: true,
    },
    moderationReason: {
      type: String,
      default: '',
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  }
);

chatSchema.index({ matchId: 1, createdAt: -1 });

export const Chat = mongoose.model('Chat', chatSchema);
