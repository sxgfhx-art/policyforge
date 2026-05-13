const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '..', 'data');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

function readJSON(file) {
  const fp = path.join(DATA_DIR, file);
  try { return JSON.parse(fs.readFileSync(fp, 'utf8')); } catch (e) { return null; }
}

function writeJSON(file, data) {
  const fp = path.join(DATA_DIR, file);
  fs.writeFileSync(fp, JSON.stringify(data, null, 2), 'utf8');
}

let _users = null;
function users() {
  if (!_users) _users = readJSON('users.json') || [];
  return _users;
}
function saveUsers() { writeJSON('users.json', _users); }

let _scans = null;
function scans() {
  if (!_scans) _scans = readJSON('scans.json') || [];
  return _scans;
}
function saveScans() { writeJSON('scans.json', _scans); }

let _shops = null;
function shops() {
  if (!_shops) _shops = readJSON('shops.json') || [];
  return _shops;
}
function saveShops() { writeJSON('shops.json', _shops); }

function nextId(items) {
  if (items.length === 0) return 1;
  return Math.max(...items.map(i => i.id || 0)) + 1;
}

module.exports = { users, saveUsers, scans, saveScans, shops, saveShops, nextId };
