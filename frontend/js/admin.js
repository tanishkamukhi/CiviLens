async function loadAdminResults() {
  const container = document.getElementById('adminResults');
  try {
    const res = await fetch('/api/complaints');
    const complaints = await res.json();
    if (!complaints.length) {
      container.innerHTML = '<div class="col-12"><div class="glass-card p-4">No stored analysis results yet.</div></div>';
      return;
    }

    container.innerHTML = complaints.map((item) => `
      <div class="col-lg-6">
        <div class="glass-card p-4 h-100">
          <h5 class="fw-bold">#${item.id} • ${item.savedAnalysis?.detectedIssue || item.category || 'Unknown'}</h5>
          <p class="text-muted mb-2">${item.description || item.savedAnalysis?.suggestedComplaint || 'No description'}</p>
          <p class="mb-1"><strong>Confidence:</strong> ${(item.savedAnalysis?.confidence || 0) * 100}%</p>
          <p class="mb-1"><strong>Severity:</strong> ${item.savedAnalysis?.severity || item.severity || 'Low'}</p>
          <p class="mb-1"><strong>Location:</strong> ${item.location || 'N/A'}</p>
          <p class="mb-1"><strong>Status:</strong> ${item.status}</p>
          ${item.savedAnalysis?.processedImage ? `<img src="${item.savedAnalysis.processedImage}" class="img-fluid mt-3 rounded" alt="Processed result" />` : ''}
        </div>
      </div>
    `).join('');
  } catch (error) {
    container.innerHTML = '<div class="col-12"><div class="glass-card p-4">Unable to load analysis results.</div></div>';
  }
}

loadAdminResults();
