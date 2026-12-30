import mongoose from 'mongoose';

// Response times of one route in one hour, as a histogram. All instances add to the same row.
const metricHourSchema = new mongoose.Schema({
  hour: { type: Date, required: true },
  route: { type: String, required: true },
  count: { type: Number, default: 0 },
  errorCount: { type: Number, default: 0 },
  buckets: { type: [Number], default: undefined },
});

metricHourSchema.index({ hour: 1, route: 1 }, { unique: true });
metricHourSchema.index({ hour: 1 }, { expireAfterSeconds: 14 * 86400 });

export const MetricHour = mongoose.model('MetricHour', metricHourSchema);
