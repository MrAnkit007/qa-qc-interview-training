// Shared-list sync configuration.
//
// The hub syncs with a shared Google Sheet through an Apps Script web
// app, so progress is the same on both phones. The web-app URL below is
// the deployed default (it is not a secret; reads return sanitised data
// only). Each phone still enters the PIN once in the app's sync
// Settings, and Settings can override the URL. The PIN is stored only
// on that phone (localStorage "hub-sync-v1") and must never be
// committed to code.
export const APPS_SCRIPT_URL =
  "https://script.google.com/macros/s/AKfycbzCwuJqiIr5ROS6HlDyGW7Fwwzd0LKOqP5Z4xagPiN1svVEPWsM72vp6DUgIlE76-l-Nw/exec";
