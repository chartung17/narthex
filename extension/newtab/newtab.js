// New tab page. Placeholder until Phase 3 (see README.md).

const today = new Date();

document.getElementById('today').textContent = today.toLocaleDateString(undefined, {
  weekday: 'long',
  year: 'numeric',
  month: 'long',
  day: 'numeric',
});
