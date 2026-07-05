const resultPanel = document.getElementById('resultPanel');
const complaintList = document.getElementById('complaintList');
const issueForm = document.getElementById('issueForm');
const gpsButton = document.getElementById('gpsButton');
const locationInput = document.getElementById('locationInput');
const imageInput = document.getElementById('imageInput');

async function loadComplaints() {
  try {
    const response = await fetch('/api/complaints');
    const complaints = await response.json();
    renderComplaints(complaints);
  } catch (error) {
    complaintList.innerHTML = '<li class="list-group-item">Unable to load complaints right now.</li>';
  }
}

function renderComplaints(complaints) {
  complaintList.innerHTML = '';
  if (!complaints.length) {
    complaintList.innerHTML = '<li class="list-group-item">No complaints yet. Submit one from this dashboard.</li>';
    return;
  }

  complaints.slice().reverse().forEach((item) => {
    const listItem = document.createElement('li');
    listItem.className = 'list-group-item d-flex justify-content-between align-items-center';
    listItem.innerHTML = `<span>#${item.id} • ${item.savedAnalysis?.detectedIssue || item.category} • ${item.location}</span><span class="badge bg-warning text-dark">${item.status}</span>`;
    complaintList.appendChild(listItem);
  });
}

imageInput.addEventListener('change', () => {
  const file = imageInput.files[0];
  if (file) {
    resultPanel.innerHTML = `<div class="alert alert-info">Image selected: ${file.name}. AI detection is ready.</div>`;
  }
});

gpsButton.addEventListener('click', () => {
  if (navigator.geolocation) {
    navigator.geolocation.getCurrentPosition((position) => {
      locationInput.value = `${position.coords.latitude.toFixed(4)}, ${position.coords.longitude.toFixed(4)}`;
      resultPanel.innerHTML = '<div class="alert alert-success">GPS location captured successfully.</div>';
    });
  }
});

issueForm.addEventListener('submit', async (event) => {
  event.preventDefault();

  const file = imageInput.files[0];
  if (!file) {
    resultPanel.innerHTML = '<div class="alert alert-danger">Please upload an image before submitting.</div>';
    return;
  }

  const location = locationInput.value || 'Unknown location';
  resultPanel.innerHTML = '<div class="alert alert-info">Analyzing the image with the AI microservice...</div>';

  try {
    const formData = new FormData();
    formData.append('image', file);

    const detectionResponse = await fetch('/api/ai/detect', {
      method: 'POST',
      body: formData
    });

    const detection = await detectionResponse.json();
    if (!detectionResponse.ok) {
      throw new Error(detection.error || 'Detection failed');
    }

    if (detection.requiresManualReview || !detection.detectedIssue || detection.confidence < 0.7) {
      resultPanel.innerHTML = `
        <div class="alert alert-warning">
          <h5 class="fw-bold">Manual review required</h5>
          <p class="mb-1">${detection.suggestedComplaint || 'No civic issue detected. Please upload a clearer image.'}</p>
          <p class="mb-0">Please verify the issue category manually before creating a complaint.</p>
        </div>
      `;
      return;
    }

    const complaintResponse = await fetch('/api/complaints', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        location,
        category: detection.detectedIssue,
        severity: detection.severity,
        description: detection.suggestedComplaint,
        analysis: detection,
        gpsLocation: location,
        imageName: file.name
      })
    });

    const complaint = await complaintResponse.json();

    resultPanel.innerHTML = `
      <div class="alert alert-success">
        <h5 class="fw-bold">Detected Issue</h5>
        <p class="mb-1"><strong>Category:</strong> ${detection.detectedIssue}</p>
        <p class="mb-1"><strong>Confidence:</strong> ${(detection.confidence * 100).toFixed(1)}%</p>
        <p class="mb-1"><strong>Severity:</strong> ${detection.severity}</p>
        <p class="mb-1"><strong>Bounding Boxes:</strong> ${detection.boundingBoxes.length}</p>
        <p class="mb-0"><strong>Description:</strong> ${detection.suggestedComplaint}</p>
        <p class="mt-2 mb-0"><strong>Routing:</strong> ${location}</p>
        <p class="mt-2 mb-0"><strong>Complaint ID:</strong> ${complaint.id}</p>
        ${detection.processedImage ? `<img src="${detection.processedImage}" alt="Processed detection" class="img-fluid mt-3 rounded" />` : ''}
      </div>
    `;

    loadComplaints();
  } catch (error) {
    resultPanel.innerHTML = `<div class="alert alert-danger">${error.message || 'Unable to submit the complaint. Please try again.'}</div>`;
  }
});

loadComplaints();
