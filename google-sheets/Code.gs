/**
 * Food Science Hub - Google Sheets sync endpoint.
 *
 * Reads and writes ONLY the whitelisted fields below. Columns that are not
 * listed here are never read and never returned, so extra private columns
 * in this workbook stay private. Do not add fields to the whitelist
 * without thinking about who can call this web app.
 *
 * Email addresses are the one deliberate exception, and only on the
 * PIN-checked POST action "peopleEmails" below. The public GET never
 * reads or returns the People tab Email/Notes columns, so a GET (which
 * needs no PIN) stays email-free. Never move emails into doGet.
 *
 * Setup: see README.md in this folder. The PIN lives in Script Properties
 * (Project Settings > Script Properties > PIN), never in this code.
 */

var CONTACT_MARKS_HEADERS = [
  'LinkedIn URL', 'Name', 'Company',
  'Ankit emailed', 'Ankit emailed date', 'Ankit replied', 'Ankit replied date',
  'Priya emailed', 'Priya emailed date', 'Priya replied', 'Priya replied date'
];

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

// PIN-only whitelist for the "peopleEmails" POST action. This is the ONLY
// place the Email and Notes columns are read, and doPost checks the PIN
// before dispatching to it. Never use this spec in doGet.
var PEOPLE_EMAIL_FIELDS = {
  name: ['name'],
  company: ['company'],
  title: ['title', 'job title'],
  linkedinUrl: ['linkedin url', 'linkedin', 'url'],
  email: ['email', 'email address', 'work email'],
  notes: ['notes', 'note'],
  wave: ['wave']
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
    if (body.action === 'peopleEmails') return jsonOut_(handlePeopleEmails_());
    if (body.action === 'contactMark') return jsonOut_(handleContactMark_(body));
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


/* ---------------- PIN-only contact emails + marks ---------------- */

/**
 * PIN-checked (in doPost) read of every People row with its email.
 * General contacts with an email but no LinkedIn URL are included.
 * Marks come from the "Contact marks" tab when it exists.
 */
function handlePeopleEmails_() {
  var peopleSheet = sheetByName_('People');
  if (!peopleSheet || peopleSheet.getLastRow() < 2) {
    return { ok: true, action: 'peopleEmails', people: [], count: 0, withEmail: 0 };
  }
  var marks = readContactMarks_();
  var rows = readWhitelisted_(peopleSheet, PEOPLE_EMAIL_FIELDS, 'name');
  var withEmail = 0;
  var people = rows.map(function (r) {
    var email = String(r.email || '').trim();
    if (email) withEmail++;
    var mark = marks.byUrl[normaliseKey_(r.linkedinUrl)]
      || marks.byNameCompany[nameCompanyKey_(r.name, r.company)]
      || {};
    return {
      name: r.name || '',
      company: r.company || '',
      title: r.title || '',
      linkedinUrl: r.linkedinUrl || '',
      email: email,
      emailFlag: emailFlag_(r.notes, email),
      wave: r.wave || '',
      ankitEmailed: Boolean(mark.ankitEmailed),
      ankitEmailedDate: mark.ankitEmailedDate || '',
      ankitReplied: Boolean(mark.ankitReplied),
      ankitRepliedDate: mark.ankitRepliedDate || '',
      priyaEmailed: Boolean(mark.priyaEmailed),
      priyaEmailedDate: mark.priyaEmailedDate || '',
      priyaReplied: Boolean(mark.priyaReplied),
      priyaRepliedDate: mark.priyaRepliedDate || ''
    };
  });
  return {
    ok: true, action: 'peopleEmails',
    people: people, count: people.length, withEmail: withEmail
  };
}

/** Quality flag from the Notes keywords; blank when there is no email. */
function emailFlag_(notes, email) {
  if (!email) return '';
  var n = String(notes || '').toLowerCase();
  if (n.indexOf('stale') !== -1) return 'stale';
  if (n.indexOf('personal') !== -1) return 'personal';
  if (n.indexOf('work_other') !== -1 || n.indexOf('work other') !== -1) return 'work_other';
  if (n.indexOf('risky') !== -1) return 'risky';
  if (n.indexOf('verify') !== -1) return 'verify';
  if (n.indexOf('deliverable') !== -1 || n.indexOf('valid') !== -1) return 'deliverable';
  return '';
}

function nameCompanyKey_(name, company) {
  return normaliseKey_(name) + '|' + normaliseKey_(company);
}

function truthyCell_(value) {
  var v = String(value === null || value === undefined ? '' : value).trim().toLowerCase();
  return v === 'yes' || v === 'true' || v === '1' || v === 'x' || v === 'done';
}

/** Marks keyed by LinkedIn URL and by name+company; empty if no tab yet. */
function readContactMarks_() {
  var out = { byUrl: {}, byNameCompany: {} };
  var sheet = sheetByName_('Contact marks');
  if (!sheet || sheet.getLastRow() < 2) return out;
  var map = headerMap_(sheet);
  var lastCol = sheet.getLastColumn();
  var values = sheet.getRange(2, 1, sheet.getLastRow() - 1, lastCol).getValues();
  function cell(row, header) {
    return map[header] === undefined ? '' : cellToString_(row[map[header]]);
  }
  values.forEach(function (row) {
    var mark = {
      ankitEmailed: truthyCell_(cell(row, 'ankit emailed')),
      ankitEmailedDate: cell(row, 'ankit emailed date'),
      ankitReplied: truthyCell_(cell(row, 'ankit replied')),
      ankitRepliedDate: cell(row, 'ankit replied date'),
      priyaEmailed: truthyCell_(cell(row, 'priya emailed')),
      priyaEmailedDate: cell(row, 'priya emailed date'),
      priyaReplied: truthyCell_(cell(row, 'priya replied')),
      priyaRepliedDate: cell(row, 'priya replied date')
    };
    var url = normaliseKey_(cell(row, 'linkedin url'));
    if (url) out.byUrl[url] = mark;
    var nc = nameCompanyKey_(cell(row, 'name'), cell(row, 'company'));
    if (nc !== '|') out.byNameCompany[nc] = mark;
  });
  return out;
}

/**
 * PIN-checked write of one emailed/replied mark for Ankit or Priya.
 * Body: {person, linkedinUrl?, name?, company?, field, value, date?}.
 * Identity is the LinkedIn URL when given, else name+company (general
 * contacts). Creates the "Contact marks" tab if it does not exist.
 */
function handleContactMark_(body) {
  var person = normalisePerson_(body.person);
  if (!person) return { ok: false, error: 'unknown person' };
  var field = String(body.field || '').trim().toLowerCase();
  if (field !== 'emailed' && field !== 'replied') {
    return { ok: false, error: 'unknown field' };
  }
  var url = String(body.linkedinUrl || '').trim();
  var name = String(body.name || '').trim();
  var company = String(body.company || '').trim();
  if (!url && !(name && company)) {
    return { ok: false, error: 'missing linkedinUrl or name+company' };
  }
  var value = body.value === true || truthyCell_(body.value);
  var date = value ? String(body.date || today_()) : '';

  var sheet = ensureContactMarksSheet_();
  var map = headerMap_(sheet);
  var rowNum = url ? findRow_(sheet, map['linkedin url'], url) : -1;
  if (rowNum === -1 && name && company) {
    rowNum = findNameCompanyRow_(sheet, map, name, company);
  }
  if (rowNum === -1) {
    var newRow = blankRow_(sheet.getLastColumn());
    setCell_(newRow, map, 'linkedin url', url);
    setCell_(newRow, map, 'name', name);
    setCell_(newRow, map, 'company', company);
    sheet.appendRow(newRow);
    rowNum = sheet.getLastRow();
  } else {
    // Fill in identity cells that were blank (e.g. URL learned later).
    if (url && !cellToString_(sheet.getRange(rowNum, map['linkedin url'] + 1).getValue())) {
      sheet.getRange(rowNum, map['linkedin url'] + 1).setValue(url);
    }
    if (name && map['name'] !== undefined
        && !cellToString_(sheet.getRange(rowNum, map['name'] + 1).getValue())) {
      sheet.getRange(rowNum, map['name'] + 1).setValue(name);
    }
    if (company && map['company'] !== undefined
        && !cellToString_(sheet.getRange(rowNum, map['company'] + 1).getValue())) {
      sheet.getRange(rowNum, map['company'] + 1).setValue(company);
    }
  }
  var label = (person === 'ankit' ? 'Ankit ' : 'Priya ') + field;
  sheet.getRange(rowNum, map[label.toLowerCase()] + 1).setValue(value ? 'Yes' : '');
  sheet.getRange(rowNum, map[label.toLowerCase() + ' date'] + 1).setValue(date);
  return {
    ok: true, action: 'contactMark', row: rowNum,
    person: person, field: field, value: value, date: date
  };
}

function ensureContactMarksSheet_() {
  var sheet = ensureSheet_('Contact marks', CONTACT_MARKS_HEADERS);
  // If the tab already existed with some headers missing, append them.
  var map = headerMap_(sheet);
  var missing = CONTACT_MARKS_HEADERS.filter(function (h) {
    return map[h.toLowerCase()] === undefined;
  });
  if (missing.length > 0) {
    var startCol = sheet.getLastColumn() + 1;
    sheet.getRange(1, startCol, 1, missing.length).setValues([missing]);
  }
  return sheet;
}

function findNameCompanyRow_(sheet, map, name, company) {
  if (map['name'] === undefined || map['company'] === undefined
      || sheet.getLastRow() < 2) return -1;
  var target = nameCompanyKey_(name, company);
  var values = sheet.getRange(2, 1, sheet.getLastRow() - 1, sheet.getLastColumn()).getValues();
  for (var i = 0; i < values.length; i++) {
    var key = nameCompanyKey_(
      cellToString_(values[i][map['name']]),
      cellToString_(values[i][map['company']])
    );
    if (key === target) return i + 2;
  }
  return -1;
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
