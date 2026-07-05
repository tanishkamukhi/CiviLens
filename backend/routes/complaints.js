const express = require('express');
const router = express.Router();
const AnalysisResult = require('../models/AnalysisResult');

const complaints = [];

router.get('/', (req, res) => {
  res.json(complaints);
});

router.post('/', async (req, res) => {
  try {
    const complaint = {
      id: Date.now(),
      ...req.body,
      status: 'Pending',
      createdAt: new Date().toISOString(),
      savedAnalysis: req.body.analysis || null,
      metadata: {
        location: req.body.location || null,
        gpsLocation: req.body.gpsLocation || null,
        createdAt: new Date().toISOString()
      }
    };

    complaints.push(complaint);

    if (req.body.analysis) {
      await AnalysisResult.create({
        complaintId: String(complaint.id),
        originalImage: req.body.originalImage || '',
        processedImage: req.body.processedImage || '',
        detectedIssue: req.body.analysis.detectedIssue || null,
        confidence: req.body.analysis.confidence || 0,
        severity: req.body.analysis.severity || 'Low',
        boundingBoxes: req.body.analysis.boundingBoxes || [],
        suggestedComplaint: req.body.analysis.suggestedComplaint || '',
        location: req.body.location || '',
        gpsLocation: req.body.gpsLocation || '',
        timestamp: new Date()
      });
    }

    res.status(201).json(complaint);
  } catch (error) {
    console.error('Complaint persistence failed:', error.message);
    res.status(500).json({ error: 'Could not store complaint.' });
  }
});

module.exports = router;
