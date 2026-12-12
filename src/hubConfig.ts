// Shared-list sync configuration.
//
// The hub can sync with a shared Google Sheet through an Apps Script web
// app, so progress is the same on both phones. Leave APPS_SCRIPT_URL
// empty in code: each phone pastes the web-app URL and PIN once in the
// app's sync settings, and they are stored only on that phone
// (localStorage "hub-sync-v1"). The PIN must never be committed to code.
export const APPS_SCRIPT_URL = "";
