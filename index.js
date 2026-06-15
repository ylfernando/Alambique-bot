// Minimal bootstrap: delegate to backend/index.js
try {
  require('./backend/index');
} catch (err) {
  console.error('Failed to start backend:', err);
  process.exit(1);
}