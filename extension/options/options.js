// Settings page. Placeholder until settings are needed (Phase 1 onward).

const { version } = browser.runtime.getManifest();
document.getElementById('version').textContent = `Version ${version}`;
