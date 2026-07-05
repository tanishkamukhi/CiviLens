const mongoose = require('mongoose');

const complaintSchema = new mongoose.Schema({
  location: String,
  category: String,
  severity: String,
  description: String,
  status: { type: String, default: 'Pending' },
  authority: String,
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Complaint', complaintSchema);
