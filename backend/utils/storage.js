const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const uploadsRoot = path.join(__dirname, '..', '..', 'uploads');
const originalsDir = path.join(uploadsRoot, 'originals');
const processedDir = path.join(uploadsRoot, 'processed');

function ensureDirectories() {
  [uploadsRoot, originalsDir, processedDir].forEach((dir) => {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  });
}

function getFileName(ext = 'jpg') {
  return `${Date.now()}-${crypto.randomBytes(4).toString('hex')}.${ext}`;
}

function saveUploadedFile(tempFilePath, subdir = 'originals') {
  ensureDirectories();
  const ext = path.extname(tempFilePath) || '.jpg';
  const targetName = getFileName(ext.replace('.', ''));
  const targetPath = path.join(subdir === 'processed' ? processedDir : originalsDir, targetName);
  fs.copyFileSync(tempFilePath, targetPath);
  return {
    fileName: targetName,
    filePath: targetPath,
    publicPath: `/uploads/${subdir}/${targetName}`
  };
}

function saveProcessedImageFromBase64(base64Data) {
  ensureDirectories();
  const matches = base64Data.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (!matches) {
    return null;
  }

  const ext = matches[1].split('/')[1] || 'jpg';
  const buffer = Buffer.from(matches[2], 'base64');
  const targetName = getFileName(ext);
  const targetPath = path.join(processedDir, targetName);
  fs.writeFileSync(targetPath, buffer);

  return {
    fileName: targetName,
    filePath: targetPath,
    publicPath: `/uploads/processed/${targetName}`
  };
}

function removeTempFile(filePath) {
  if (filePath && fs.existsSync(filePath)) {
    fs.unlinkSync(filePath);
  }
}

module.exports = {
  ensureDirectories,
  saveUploadedFile,
  saveProcessedImageFromBase64,
  removeTempFile
};
