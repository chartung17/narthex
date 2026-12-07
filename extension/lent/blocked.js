import { normalizeSiteEntry } from '../lib/lent.js';

const messageEl = document.getElementById('lent-message');
const openSettingsBtn = document.getElementById('open-settings-btn');
const disableLentBtn = document.getElementById('disable-lent-btn');
const statusEl = document.getElementById('lent-status');

const params = new URLSearchParams(window.location.search);
const site = normalizeSiteEntry(params.get('site'));

if (site && messageEl) {
  messageEl.textContent = `You chose to give up ${site} for Lent.`;
}

if (openSettingsBtn) {
  openSettingsBtn.addEventListener('click', () => {
    browser.runtime.openOptionsPage();
  });
}

if (disableLentBtn) {
  disableLentBtn.addEventListener('click', async () => {
    disableLentBtn.disabled = true;
    try {
      await browser.storage.sync.set({ lentModeEnabled: false });
      await browser.runtime.sendMessage({ type: 'sync-lent-rules' }).catch(() => {});
      if (site) {
        window.location.replace(`https://${site}/`);
      } else if (statusEl) {
        statusEl.textContent = 'Lent mode has been turned off.';
      }
    } catch {
      if (statusEl) {
        statusEl.textContent = 'Could not update Lent mode settings.';
      }
      disableLentBtn.disabled = false;
    }
  });
}
