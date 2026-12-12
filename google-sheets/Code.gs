/**
 * Food Science Hub - Google Sheets sync endpoint.
 *
 * Reads and writes ONLY the whitelisted fields below. Columns that are not
 * listed here are never read and never returned, so extra private columns
 * in this workbook stay private. Do not add fields to the whitelist
 * without thinking about who can call this web app.
 *
 * Setup: see README.md in this folder. The PIN lives in Script Properties
 * (Project Settings > Script Properties > PIN), never in this code.
 */

var PROGRESS_HEADERS = [
  'LinkedIn URL', 'Name', 'Company', 'Title', 'Wave', 'Priority',
  'Ankit status', 'Ankit date', 'Priya status', 'Priya date', 'Notes'
];

// Jobs tab = fetched-jobs database (seeded jobs are already
// relevance-gated; veg and non-veg rows are both stored, and the veg
// label is a view filter in the app). Deduped by Listing URL.
var JOBS_HEADERS = [
  'Title', 'Company', 'Location', 'Board/Source', 'Posted date',
  'Salary', 'Veg label', 'VETASSESS tier', 'Entry-level', 'Agency',
  'Listing URL', 'Date fetched', 'Ankit status', 'Priya status', 'Notes',
  // Rich true-copy card fields (appended right; original order kept).
  // fullDescription text is deliberately NOT synced through the sheet
  // (every GET would grow by ~500KB); snippet + key points carry the
  // card and the full text stays in Job Applications.
  'Snippet', 'Key points', 'Duty score', 'Duty label', 'Duty matched',
  'VETASSESS label', 'VETASSESS note', 'VETASSESS duties', 'Sponsorship',
  'Experience reason', 'Meat reason', 'Veg friendly',
  'Full description saved', 'Description chars', 'Description fetched',
  'Saved in space', 'Expired', 'Experience level'
];

// Whitelist: output field -> accepted header names (lowercase).
var PERSON_FIELDS = {
  name: ['name'],
  company: ['company'],
  title: ['title', 'job title'],
  linkedinUrl: ['linkedin url', 'linkedin', 'url'],
  wave: ['wave'],
  priority: ['priority'],
  ankitStatus: ['ankit status'],
  ankitDate: ['ankit date'],
  priyaStatus: ['priya status'],
  priyaDate: ['priya date']
};

// Whitelist only. The 'link' / 'date added' aliases keep an old-shape
// Jobs tab (Link / Date added headers) readable; new tabs use
// 'Listing URL' / 'Date fetched'.
var JOB_FIELDS = {
  title: ['title', 'job title'],
  company: ['company'],
  location: ['location'],
  board: ['board/source', 'board', 'source'],
  postedDate: ['posted date', 'posted'],
  salary: ['salary'],
  vegLabel: ['veg label', 'veg'],
  vetassessTier: ['vetassess tier'],
  entryLevel: ['entry-level', 'entry level'],
  agency: ['agency'],
  link: ['listing url', 'link', 'url', 'job link'],
  dateFetched: ['date fetched', 'date added'],
  ankitStatus: ['ankit status'],
  priyaStatus: ['priya status'],
  notes: ['notes'],
  snippet: ['snippet'],
  keyPoints: ['key points'],
  dutyScore: ['duty score'],
  dutyLabel: ['duty label'],
  dutyMatched: ['duty matched'],
  vetassessLabel: ['vetassess label'],
  vetassessNote: ['vetassess note'],
  vetassessDuties: ['vetassess duties'],
  sponsorship: ['sponsorship'],
  experienceReason: ['experience reason'],
  meatReason: ['meat reason'],
  isVegFriendly: ['veg friendly'],
  hasFullDescription: ['full description saved'],
  descriptionChars: ['description chars'],
  descriptionFetchedAt: ['description fetched'],
  savedInSpace: ['saved in space'],
  isExpired: ['expired'],
  experienceLevel: ['experience level']
};

/* ---------------- entry points ---------------- */

function doGet(e) {
  try {
    var people = readPeople_();
    var jobs = readJobs_();
    return jsonOut_({
      ok: true,
      people: people,
      jobs: jobs,
      updatedAt: new Date().toISOString()
    });
  } catch (err) {
    return jsonOut_({ ok: false, error: String(err && err.message || err) });
  }
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
    var body = {};
    try {
      body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    } catch (parseErr) {
      return jsonOut_({ ok: false, error: 'bad json' });
    }

    var expectedPin = PropertiesService.getScriptProperties().getProperty('PIN');
    if (!expectedPin || String(body.pin || '') !== String(expectedPin)) {
      return jsonOut_({ ok: false, error: 'unauthorised' });
    }

    if (body.action === 'progress') return jsonOut_(handleProgress_(body));
    if (body.action === 'jobStatus') return jsonOut_(handleJobStatus_(body));
    if (body.action === 'addJob') return jsonOut_(handleAddJob_(body));
    return jsonOut_({ ok: false, error: 'unknown action' });
  } catch (err) {
    return jsonOut_({ ok: false, error: String(err && err.message || err) });
  } finally {
    try { lock.releaseLock(); } catch (ignored) {}
  }
}

/* ---------------- reads ---------------- */

function readPeople_() {
  var progress = sheetByName_('Progress');
  if (progress && progress.getLastRow() > 1) {
    return readWhitelisted_(progress, PERSON_FIELDS, 'linkedinUrl');
  }
  // Fallback: identity fields only from the People tab, statuses blank.
  var peopleSheet = sheetByName_('People');
  if (!peopleSheet || peopleSheet.getLastRow() < 2) return [];
  var identityOnly = {
    name: PERSON_FIELDS.name,
    company: PERSON_FIELDS.company,
    title: PERSON_FIELDS.title,
    linkedinUrl: PERSON_FIELDS.linkedinUrl,
    wave: PERSON_FIELDS.wave,
    priority: PERSON_FIELDS.priority
  };
  return readWhitelisted_(peopleSheet, identityOnly, 'linkedinUrl').map(function (p) {
    p.ankitStatus = ''; p.ankitDate = '';
    p.priyaStatus = ''; p.priyaDate = '';
    if (p.wave === undefined) p.wave = '';
    if (p.priority === undefined) p.priority = '';
    return p;
  });
}

function readJobs_() {
  var jobsSheet = sheetByName_('Jobs');
  if (!jobsSheet || jobsSheet.getLastRow() < 2) return [];
  return readWhitelisted_(jobsSheet, JOB_FIELDS, 'link');
}

/**
 * Reads a sheet by header name and returns one object per data row,
 * containing only the whitelisted fields. Other columns are not touched.
 */
function readWhitelisted_(sheet, fieldSpec, keyField) {
  var lastRow = sheet.getLastRow();
  var lastCol = sheet.getLastColumn();
  if (lastRow < 2 || lastCol < 1) return [];
  var map = headerMap_(sheet);
  var colFor = {};
  Object.keys(fieldSpec).forEach(function (field) {
    colFor[field] = -1;
    for (var i = 0; i < fieldSpec[field].length; i++) {
      if (map[fieldSpec[field][i]] !== undefined) {
        colFor[field] = map[fieldSpec[field][i]];
        break;
      }
    }
  });
  var values = sheet.getRange(2, 1, lastRow - 1, lastCol).getValues();
  var out = [];
  values.forEach(function (row) {
    var obj = {};
    Object.keys(fieldSpec).forEach(function (field) {
      var c = colFor[field];
      obj[field] = c >= 0 ? cellToString_(row[c]) : '';
    });
    if (obj[keyField] || obj.name || obj.title) out.push(obj);
  });
  return out;
}

/* ---------------- writes ---------------- */

function handleProgress_(body) {
  var person = normalisePerson_(body.person);
  if (!person) return { ok: false, error: 'unknown person' };
  var url = String(body.linkedinUrl || '').trim();
  if (!url) return { ok: false, error: 'missing linkedinUrl' };

  var sheet = ensureSheet_('Progress', PROGRESS_HEADERS);
  var map = headerMap_(sheet);
  var urlCol = map['linkedin url'];
  var rowNum = findRow_(sheet, urlCol, url);
  if (rowNum === -1) {
    var newRow = blankRow_(sheet.getLastColumn());
    setCell_(newRow, map, 'linkedin url', url);
    setCell_(newRow, map, 'name', body.name || '');
    setCell_(newRow, map, 'company', body.company || '');
    setCell_(newRow, map, 'title', body.title || '');
    setCell_(newRow, map, 'wave', body.wave || '');
    setCell_(newRow, map, 'priority', body.priority || '');
    sheet.appendRow(newRow);
    rowNum = sheet.getLastRow();
  }
  var date = String(body.date || today_());
  sheet.getRange(rowNum, map[person + ' status'] + 1).setValue(String(body.status || ''));
  sheet.getRange(rowNum, map[person + ' date'] + 1).setValue(date);
  return { ok: true, action: 'progress', row: rowNum };
}

function handleJobStatus_(body) {
  var person = normalisePerson_(body.person);
  if (!person) return { ok: false, error: 'unknown person' };
  var job = body.job || {};
  var link = String(body.link || job.link || '').trim();
  if (!link) return { ok: false, error: 'missing link' };

  var sheet = ensureSheet_('Jobs', JOBS_HEADERS);
  var map = headerMap_(sheet);
  var rowNum = findJobRow_(sheet, map, link);
  if (rowNum === -1) {
    rowNum = appendJobRow_(sheet, map, jobFromBody_(body, job, link));
  }
  sheet.getRange(rowNum, map[person + ' status'] + 1).setValue(String(body.status || ''));
  return { ok: true, action: 'jobStatus', row: rowNum };
}

function handleAddJob_(body) {
  var job = body.job || {};
  var link = String(job.link || '').trim();
  var sheet = ensureSheet_('Jobs', JOBS_HEADERS);
  var map = headerMap_(sheet);
  if (link && findJobRow_(sheet, map, link) !== -1) {
    return { ok: true, action: 'addJob', duplicate: true };
  }
  var rowNum = appendJobRow_(sheet, map, jobFromBody_({}, job, link));
  return { ok: true, action: 'addJob', row: rowNum };
}

function jobFromBody_(body, job, link) {
  function pick(field) {
    var v = body[field] !== undefined && body[field] !== '' ? body[field] : job[field];
    return v === undefined || v === null ? '' : v;
  }
  return {
    title: pick('title'),
    company: pick('company'),
    location: pick('location'),
    board: pick('board'),
    postedDate: pick('postedDate'),
    salary: pick('salary'),
    vegLabel: pick('vegLabel'),
    vetassessTier: pick('vetassessTier'),
    entryLevel: pick('entryLevel'),
    agency: pick('agency'),
    link: link,
    dateFetched: pick('dateFetched') || pick('dateAdded') || today_(),
    notes: pick('notes'),
    snippet: pick('snippet')
  };
}

/** Match a job by Listing URL, falling back to the old Link header. */
function findJobRow_(sheet, map, link) {
  var cols = [map['listing url'], map['link']];
  for (var i = 0; i < cols.length; i++) {
    if (cols[i] === undefined) continue;
    var rowNum = findRow_(sheet, cols[i], link);
    if (rowNum !== -1) return rowNum;
  }
  return -1;
}

function appendJobRow_(sheet, map, job) {
  var row = blankRow_(sheet.getLastColumn());
  setCell_(row, map, 'title', job.title);
  setCell_(row, map, 'company', job.company);
  setCell_(row, map, 'location', job.location);
  setCell_(row, map, 'board/source', job.board);
  setCell_(row, map, 'posted date', job.postedDate);
  setCell_(row, map, 'salary', job.salary);
  setCell_(row, map, 'veg label', job.vegLabel);
  setCell_(row, map, 'vetassess tier', job.vetassessTier);
  setCell_(row, map, 'entry-level', job.entryLevel);
  setCell_(row, map, 'agency', job.agency);
  // New header, plus old-shape fallbacks so an unmigrated tab still works.
  setCell_(row, map, 'listing url', job.link);
  setCell_(row, map, 'link', job.link);
  setCell_(row, map, 'date fetched', job.dateFetched);
  setCell_(row, map, 'date added', job.dateFetched);
  setCell_(row, map, 'notes', job.notes);
  setCell_(row, map, 'snippet', job.snippet);
  sheet.appendRow(row);
  return sheet.getLastRow();
}

/* ---------------- helpers ---------------- */

function sheetByName_(name) {
  return SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name);
}

function ensureSheet_(name, headers) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(name);
  if (!sheet) sheet = ss.insertSheet(name);
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    sheet.setFrozenRows(1);
  }
  return sheet;
}

/** Map of lowercase trimmed header name -> 0-based column index. */
function headerMap_(sheet) {
  var lastCol = Math.max(sheet.getLastColumn(), 1);
  var headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
  var map = {};
  headers.forEach(function (h, i) {
    var key = String(h || '').trim().toLowerCase();
    if (key && map[key] === undefined) map[key] = i;
  });
  return map;
}

/** 1-based row number whose cell in colIndex (0-based) matches value, or -1. */
function findRow_(sheet, colIndex, value) {
  if (colIndex === undefined || colIndex < 0 || sheet.getLastRow() < 2) return -1;
  var target = normaliseKey_(value);
  var cells = sheet.getRange(2, colIndex + 1, sheet.getLastRow() - 1, 1).getValues();
  for (var i = 0; i < cells.length; i++) {
    if (normaliseKey_(cells[i][0]) === target) return i + 2;
  }
  return -1;
}

function normaliseKey_(value) {
  return String(value || '').trim().toLowerCase().replace(/\/+$/, '');
}

function normalisePerson_(person) {
  var p = String(person || '').trim().toLowerCase();
  return (p === 'ankit' || p === 'priya') ? p : '';
}

function blankRow_(width) {
  var row = [];
  for (var i = 0; i < width; i++) row.push('');
  return row;
}

function setCell_(row, map, header, value) {
  if (map[header] !== undefined) row[map[header]] = value;
}

function cellToString_(value) {
  if (value === null || value === undefined) return '';
  if (Object.prototype.toString.call(value) === '[object Date]') {
    return Utilities.formatDate(value, Session.getScriptTimeZone(), 'yyyy-MM-dd');
  }
  return String(value);
}

function today_() {
  return Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
}

function jsonOut_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
