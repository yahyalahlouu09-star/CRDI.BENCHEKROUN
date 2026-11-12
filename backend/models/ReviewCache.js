import mongoose from 'mongoose';

/**
 * Dernière copie des avis Google de l'établissement, telle que renvoyée par l'API (aucune modification).
 * Les règles Google Business Profile API limitent la conservation à 30 jours : index TTL sur `expiresAt`.
 * Chaque synchronisation réussie remplace entièrement la copie (un avis retiré de Google disparaît).
 */
const reviewSchema = new mongoose.Schema(
  {
    reviewId: { type: String, required: true, maxlength: 200 },
    reviewerName: { type: String, default: null, maxlength: 200 },
    isAnonymous: { type: Boolean, default: false },
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, default: null, maxlength: 10_000 },
    createTime: { type: Date, required: true },
    updateTime: { type: Date, default: null },
    reply: { type: String, default: null, maxlength: 10_000 },
    replyTime: { type: Date, default: null },
  },
  { _id: false },
);

const cacheSchema = new mongoose.Schema({
  location: { type: String, required: true, unique: true, maxlength: 120 },
  averageRating: { type: Number, default: null, min: 0, max: 5 },
  totalReviewCount: { type: Number, default: 0, min: 0 },
  reviews: { type: [reviewSchema], default: [] },
  fetchedAt: { type: Date, required: true },
  expiresAt: { type: Date, required: true },
});

cacheSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export default mongoose.model('ReviewCache', cacheSchema, 'review_cache');
