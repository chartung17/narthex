// Background script (Manifest V3 event page).
//
// Firefox suspends this script when it is idle and wakes it for events, so
// do not keep state in module-level variables: persist it with
// browser.storage and re-read it when an event arrives. Register every event
// listener synchronously at the top level so Firefox can wake the script for it.
//
// Planned responsibilities (see the roadmap in README.md):
//   - refresh the cached liturgical calendar once a year
//   - apply the liturgical-color theme and update it at local midnight
//   - fire prayer reminders and day notices

browser.runtime.onInstalled.addListener(({ reason }) => {
  console.info(`Narthex installed (${reason}).`);
});
