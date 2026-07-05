const mongoose = require('mongoose');

const analysisResultSchema = new mongoose.Schema({
  complaintId: { type: String, required: true },
  originalImage: { type: String, default: '' },
  processedImage: { type: String, default: '' },
  detectedIssue: { type: String, default: null },
  confidence: { type: Number, default: 0 },
  severity: { type: String, default: 'Low' },
  boundingBoxes: { type: Array, default: [] },
  suggestedComplaint: { type: String, default: '' },
  location: { type: String, default: '' },
  gpsLocation: { type: String, default: '' },
  timestamp: { type: Date, default: Date.now }
});

module.exports = mongoose.model('AnalysisResult', analysisResultSchema);
