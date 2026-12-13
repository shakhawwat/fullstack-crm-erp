(function () {
  'use strict';

  // Unified single-app deployment: frontend and backend share one origin.
  // All API requests are relative to the same Node.js application.
  window.MLT_API_BASE = '/api';
})();
