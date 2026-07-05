const express = require('express');
const multer = require('multer');
const fs = require('fs');
const path = require('path');
const axios = require('axios');
const FormData = require('form-data');
const { saveUploadedFile, saveProcessedImageFromBase64, removeTempFile } = require('../utils/storage');

const router = express.Router();

const upload = multer({ dest: path.join(__dirname, '..', '..', 'uploads', 'tmp') });
const aiServiceUrl = process.env.AI_SERVICE_URL || 'http://127.0.0.1:8000/api/detect';

router.post('/detect', upload.single('image'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No image file uploaded.' });
    }

    const originalRecord = saveUploadedFile(req.file.path, 'originals');
    const formData = new FormData();
    formData.append('image', fs.createReadStream(req.file.path));

    const response = await axios.post(aiServiceUrl, formData, {
      headers: formData.getHeaders(),
      maxContentLength: Infinity,
      maxBodyLength: Infinity,
    });

    let processedRecord = null;
    if (response.data && response.data.processedImage) {
      processedRecord = saveProcessedImageFromBase64(response.data.processedImage);
    }

    removeTempFile(req.file.path);

    const payload = {
      ...response.data,
      originalImage: originalRecord?.publicPath || '',
      processedImage: processedRecord?.publicPath || ''
    };

    return res.json(payload);
  } catch (error) {
    console.error('AI service error:', error.message);
    return res.status(500).json({ error: 'AI detection service is unavailable. Please try again later.' });
  }
});

module.exports = router;
