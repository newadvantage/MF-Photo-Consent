/**
 * MF Photo Outreach — dashboard for the client sheet
 * "Photography - MF Landscape & Design / Luxury Pools By MF"
 *
 * Turns the existing client sheet into the outreach dashboard: adds the
 * tracking columns, builds each client's personalized consent-form link, sends
 * invites and reminders from your Gmail, and flags who is overdue for a nudge.
 *
 * Setup: Extensions > Apps Script, paste this file, Save, then run
 * setupDashboard once. See README.md in this folder.
 */

/* ============================== CONFIG ============================== */

var CONFIG = {
  // Where the consent form is hosted. Must match how you deploy index.html.
  formUrl: 'https://newadvantage.github.io/MF-Photo-Consent/',

  // Blind-copied on every invite and reminder, so you keep a sent record.
  bcc: 'thenewadvantage@gmail.com',

  // Shown to the client as the reply-to contact. Outreach is email only.
  contactEmail: 'marketing@mflandscapedesign.com',

  senderName: 'Matt',
  brandLandscape: 'MF Landscape & Design',
  brandPools: 'Luxury Pools by MF',

  // A client is flagged "Needs reminder" this many days after the last contact.
  reminderAfterDays: 5,

  // Stop nudging after this many reminders.
  maxReminders: 2
};

var STATUS = {
  notSent: 'Not sent',
  invited: 'Invite sent - awaiting reply',
  reminded: 'Reminder sent',
  confirmed: 'Confirmed',
  declined: 'Declined',
  completed: 'Shoot completed'
};

var STATUS_LIST = [
  STATUS.notSent, STATUS.invited, STATUS.reminded,
  STATUS.confirmed, STATUS.declined, STATUS.completed
];

// Columns this script adds to the client sheet, in order.
var COLS = [
  'GREETING', 'EMAIL', 'SESSION DATE', 'SESSION TIME', 'JOB REF',
  'FORM LINK', 'INVITE SENT', 'REMINDER SENT', 'REMINDERS',
  'STATUS', 'ACTION', 'NOTES'
];

// Columns from earlier versions of this script that are no longer part of the
// flow. setupDashboard deletes them — but only when empty, so no data is ever
// destroyed silently.
var RETIRED_COLS = ['PHONE'];

var DASHBOARD_SHEET = 'Dashboard';

/* ============================== MENU ============================== */

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('MF Photo')
    .addItem('Send invite to selected rows', 'sendInvitesToSelected')
    .addItem('Send reminder to selected rows', 'sendRemindersToSelected')
    .addSeparator()
    .addItem('Send reminders to everyone due', 'sendAllDueReminders')
    .addSeparator()
    .addItem('Preview email for selected row', 'previewSelected')
    .addItem('Refresh dashboard', 'refreshDashboard')
    .addItem('Set up / repair columns', 'setupDashboard')
    .addToUi();
}

/* ============================== SETUP ============================== */

/**
 * Adds any missing tracking columns, validation, formatting and the Dashboard
 * tab. Safe to re-run — it only fills in what is missing and never touches the
 * NAME / ADDRESS / READY / TYPE / TWILIGHT / DRONE columns you already keep.
 */
function setupDashboard() {
  var sheet = clientSheet_();
  var head = headerRow_(sheet);

  // 0. Drop retired columns first, so the map below reflects the final layout.
  var keptRetired = removeRetiredColumns_(sheet, head);
  var map = headerMap_(sheet, head);

  // 1. Append missing columns.
  var lastCol = sheet.getLastColumn();
  COLS.forEach(function (name) {
    if (map[name]) return;
    lastCol += 1;
    sheet.getRange(head, lastCol).setValue(name);
    map[name] = lastCol;
  });

  // 2. Header styling, matching the sheet's existing centered header row.
  var headRange = sheet.getRange(head, 1, 1, sheet.getLastColumn());
  headRange.setFontWeight('bold').setHorizontalAlignment('center')
    .setVerticalAlignment('middle').setWrap(true);
  sheet.setFrozenRows(head);

  var first = head + 1;
  var last = lastClientRow_(sheet, map);
  var rows = last - first + 1;
  if (rows < 1) {
    SpreadsheetApp.getUi().alert('No client rows found under the header.');
    return;
  }

  // 3. Formula columns.
  writeFormLinkFormulas_(sheet, map, first, last);
  writeActionFormulas_(sheet, map, first, last);

  // 4. Status dropdown, defaulting blanks to "Not sent".
  var statusRange = sheet.getRange(first, map['STATUS'], rows, 1);
  statusRange.setDataValidation(
    SpreadsheetApp.newDataValidation()
      .requireValueInList(STATUS_LIST, true)
      .setAllowInvalid(false)
      .build()
  );
  var statusVals = statusRange.getValues();
  for (var i = 0; i < statusVals.length; i++) {
    if (statusVals[i][0] === '' && sheet.getRange(first + i, map['NAME']).getValue() !== '') {
      statusVals[i][0] = STATUS.notSent;
    }
  }
  statusRange.setValues(statusVals);

  // 5. Number formats.
  sheet.getRange(first, map['SESSION DATE'], rows, 1).setNumberFormat('yyyy-mm-dd');
  sheet.getRange(first, map['SESSION TIME'], rows, 1).setNumberFormat('hh:mm');
  sheet.getRange(first, map['INVITE SENT'], rows, 1).setNumberFormat('yyyy-mm-dd');
  sheet.getRange(first, map['REMINDER SENT'], rows, 1).setNumberFormat('yyyy-mm-dd');
  sheet.getRange(first, map['REMINDERS'], rows, 1).setNumberFormat('0');

  // 6. Colour rules.
  applyConditionalFormatting_(sheet, map, first, rows);

  // 7. Column widths for the wordy ones.
  sheet.setColumnWidth(map['GREETING'], 110);
  sheet.setColumnWidth(map['EMAIL'], 210);
  sheet.setColumnWidth(map['FORM LINK'], 260);
  sheet.setColumnWidth(map['STATUS'], 190);
  sheet.setColumnWidth(map['ACTION'], 130);
  sheet.setColumnWidth(map['NOTES'], 260);

  buildDashboardSheet_();

  if (keptRetired.length) {
    SpreadsheetApp.getUi().alert(
      'Kept ' + keptRetired.join(', ') + '\n\n' +
      'That column is no longer used, but it still holds data so it was left ' +
      'alone rather than deleted. Clear it and re-run this if you want it gone.'
    );
  }

  SpreadsheetApp.getActive().toast(
    'Columns ready for ' + rows + ' rows. Add client emails, then use the MF Photo menu.',
    'Set up', 8
  );
}

/**
 * Deletes columns this script no longer uses. A column holding any data is
 * left in place and its name returned, so an accidental rename can never cost
 * you a column of client details.
 */
function removeRetiredColumns_(sheet, head) {
  var kept = [];

  RETIRED_COLS.forEach(function (name) {
    var col = headerMap_(sheet, head)[name];   // re-read: indices shift on delete
    if (!col) return;

    var lastRow = sheet.getLastRow();
    var hasData = false;
    if (lastRow > head) {
      var values = sheet.getRange(head + 1, col, lastRow - head, 1).getDisplayValues();
      hasData = values.some(function (r) { return String(r[0]).trim() !== ''; });
    }

    if (hasData) {
      kept.push(name);
    } else {
      sheet.deleteColumn(col);
    }
  });

  return kept;
}

function writeFormLinkFormulas_(sheet, map, first, last) {
  var A = function (col, row) { return colLetter_(map[col]) + row; };
  var formulas = [];
  for (var r = first; r <= last; r++) {
    var name = '$' + colLetter_(map['NAME']) + r;
    var addr = '$' + colLetter_(map['ADDRESS']) + r;
    var greet = A('GREETING', r);
    var type = A('TYPE', r);
    var date = A('SESSION DATE', r);
    var time = A('SESSION TIME', r);
    var ref = A('JOB REF', r);

    // TYPE codes: P = Pool, H = Hardscape, L = Landscape Design.
    var project = 'IF(UPPER(TRIM(' + type + '))="P","pool",' +
      'IF(UPPER(TRIM(' + type + '))="H","hardscape",' +
      'IF(UPPER(TRIM(' + type + '))="L","landscape","project")))';

    // The form greets by the name param, so send first + last when we have both.
    var fullName = 'IF(' + greet + '="",' + name + ',' + greet + '&" "&' + name + ')';

    formulas.push([
      '=IF(' + name + '="","",' +
      '"' + CONFIG.formUrl + '?name="&ENCODEURL(' + fullName + ')' +
      '&"&address="&ENCODEURL(' + addr + ')' +
      '&"&project="&ENCODEURL(' + project + ')' +
      '&IF(' + date + '="","","&date="&TEXT(' + date + ',"yyyy-mm-dd"))' +
      '&IF(' + time + '="","","&time="&TEXT(' + time + ',"HH:mm"))' +
      '&IF(' + ref + '="","","&ref="&ENCODEURL(' + ref + '))' +
      ')'
    ]);
  }
  sheet.getRange(first, map['FORM LINK'], formulas.length, 1).setFormulas(formulas);
}

function writeActionFormulas_(sheet, map, first, last) {
  var formulas = [];
  for (var r = first; r <= last; r++) {
    var name = '$' + colLetter_(map['NAME']) + r;
    var email = colLetter_(map['EMAIL']) + r;
    var status = colLetter_(map['STATUS']) + r;
    var invited = colLetter_(map['INVITE SENT']) + r;
    var reminded = colLetter_(map['REMINDER SENT']) + r;
    var count = colLetter_(map['REMINDERS']) + r;

    var lastContact = 'IF(' + reminded + '<>"",' + reminded + ',' + invited + ')';

    formulas.push([
      '=IF(' + name + '="","",' +
      'IF(OR(' + status + '="' + STATUS.confirmed + '",' +
      status + '="' + STATUS.declined + '",' +
      status + '="' + STATUS.completed + '"),"Done",' +
      'IF(' + email + '="","Add email",' +
      'IF(OR(' + status + '="",' + status + '="' + STATUS.notSent + '"),"Ready to invite",' +
      'IF(N(' + count + ')>=' + CONFIG.maxReminders + ',"No reply",' +
      'IF(TODAY()-' + lastContact + '>=' + CONFIG.reminderAfterDays + ',"Needs reminder",' +
      '"Waiting"))))))'
    ]);
  }
  sheet.getRange(first, map['ACTION'], formulas.length, 1).setFormulas(formulas);
}

function applyConditionalFormatting_(sheet, map, first, rows) {
  var statusRange = sheet.getRange(first, map['STATUS'], rows, 1);
  var actionRange = sheet.getRange(first, map['ACTION'], rows, 1);

  var rules = sheet.getConditionalFormatRules().filter(function (rule) {
    // Drop only this script's previous rules so re-running doesn't stack them.
    var ranges = rule.getRanges().map(function (rg) { return rg.getA1Notation(); });
    var mine = [statusRange.getA1Notation(), actionRange.getA1Notation()];
    return ranges.every(function (a1) { return mine.indexOf(a1) === -1; });
  });

  var paint = function (range, text, bg, fg) {
    rules.push(
      SpreadsheetApp.newConditionalFormatRule()
        .whenTextEqualTo(text)
        .setBackground(bg)
        .setFontColor(fg)
        .setRanges([range])
        .build()
    );
  };

  paint(statusRange, STATUS.notSent, '#f1f3f4', '#5f6368');
  paint(statusRange, STATUS.invited, '#fff2cc', '#7f6000');
  paint(statusRange, STATUS.reminded, '#fce5cd', '#7f3f00');
  paint(statusRange, STATUS.confirmed, '#d9ead3', '#274e13');
  paint(statusRange, STATUS.declined, '#f4cccc', '#990000');
  paint(statusRange, STATUS.completed, '#d0e2f3', '#1f3b57');

  paint(actionRange, 'Needs reminder', '#f4cccc', '#990000');
  paint(actionRange, 'Ready to invite', '#fff2cc', '#7f6000');
  paint(actionRange, 'No reply', '#e6cff2', '#4a148c');
  paint(actionRange, 'Add email', '#fce5cd', '#7f3f00');
  paint(actionRange, 'Waiting', '#f1f3f4', '#5f6368');
  paint(actionRange, 'Done', '#d9ead3', '#274e13');

  sheet.setConditionalFormatRules(rules);
}

/* ============================== SENDING ============================== */

function sendInvitesToSelected() {
  sendToSelection_('invite');
}

function sendRemindersToSelected() {
  sendToSelection_('reminder');
}

function sendToSelection_(kind) {
  var ui = SpreadsheetApp.getUi();
  var sheet = clientSheet_();
  var map = headerMap_(sheet, headerRow_(sheet));
  var rows = selectedClientRows_(sheet, map);

  if (!rows.length) {
    ui.alert('Select a cell in each client row you want to ' + kind + ', then try again.');
    return;
  }
  send_(rows, kind);
}

/**
 * Sends a reminder to every row the ACTION column flags as due — no selecting.
 */
function sendAllDueReminders() {
  var sheet = clientSheet_();
  var map = headerMap_(sheet, headerRow_(sheet));
  var first = headerRow_(sheet) + 1;
  var last = lastClientRow_(sheet, map);

  var actions = sheet.getRange(first, map['ACTION'], last - first + 1, 1).getDisplayValues();
  var due = [];
  for (var i = 0; i < actions.length; i++) {
    if (actions[i][0] === 'Needs reminder') due.push(first + i);
  }

  if (!due.length) {
    SpreadsheetApp.getUi().alert(
      'Nobody is due. A client is flagged ' + CONFIG.reminderAfterDays +
      ' days after the last contact, up to ' + CONFIG.maxReminders + ' reminders.'
    );
    return;
  }
  send_(due, 'reminder');
}

/**
 * The one place mail actually goes out. Confirms first, skips rows it can't
 * send, and writes the outcome back to the sheet.
 */
function send_(rows, kind) {
  var ui = SpreadsheetApp.getUi();
  var sheet = clientSheet_();
  var map = headerMap_(sheet, headerRow_(sheet));

  var ready = [];
  var skipped = [];
  rows.forEach(function (r) {
    var d = rowData_(sheet, map, r);
    if (!d.name) return;
    if (!d.email) { skipped.push(d.name + ' — no email address'); return; }
    if (kind === 'reminder' && d.status === STATUS.notSent) {
      skipped.push(d.name + ' — never invited, send an invite first');
      return;
    }
    if (d.status === STATUS.declined) { skipped.push(d.name + ' — declined'); return; }
    if (d.status === STATUS.completed) { skipped.push(d.name + ' — shoot already done'); return; }
    ready.push(d);
  });

  if (!ready.length) {
    ui.alert('Nothing to send.\n\n' + (skipped.join('\n') || 'No client rows in the selection.'));
    return;
  }

  var names = ready.map(function (d) { return '  • ' + d.name + '  <' + d.email + '>'; }).join('\n');
  var question = 'Send ' + (kind === 'invite' ? 'the invitation' : 'a reminder') +
    ' to ' + ready.length + ' client' + (ready.length === 1 ? '' : 's') + '?\n\n' + names +
    '\n\nBCC: ' + CONFIG.bcc +
    (skipped.length ? '\n\nSkipping:\n' + skipped.join('\n') : '');

  if (ui.alert('Confirm send', question, ui.ButtonSet.OK_CANCEL) !== ui.Button.OK) return;

  var sent = 0;
  var failed = [];
  var today = new Date();

  ready.forEach(function (d) {
    try {
      var mail = composeEmail_(d, kind);
      GmailApp.sendEmail(d.email, mail.subject, mail.text, {
        htmlBody: mail.html,
        bcc: CONFIG.bcc,
        name: CONFIG.senderName + ', ' + CONFIG.brandLandscape,
        replyTo: CONFIG.contactEmail
      });

      if (kind === 'invite') {
        sheet.getRange(d.row, map['INVITE SENT']).setValue(today);
        sheet.getRange(d.row, map['STATUS']).setValue(STATUS.invited);
      } else {
        sheet.getRange(d.row, map['REMINDER SENT']).setValue(today);
        sheet.getRange(d.row, map['REMINDERS']).setValue((Number(d.reminders) || 0) + 1);
        sheet.getRange(d.row, map['STATUS']).setValue(STATUS.reminded);
      }
      sent += 1;
    } catch (err) {
      failed.push(d.name + ' — ' + err.message);
    }
  });

  SpreadsheetApp.flush();
  refreshDashboard();

  var report = 'Sent ' + sent + ' ' + (kind === 'invite' ? 'invitation' : 'reminder') +
    (sent === 1 ? '' : 's') + '.';
  if (skipped.length) report += '\n\nSkipped:\n' + skipped.join('\n');
  if (failed.length) report += '\n\nFailed:\n' + failed.join('\n');
  ui.alert('Done', report, ui.ButtonSet.OK);
}

/** Shows exactly what would go out for the selected row, without sending. */
function previewSelected() {
  var ui = SpreadsheetApp.getUi();
  var sheet = clientSheet_();
  var map = headerMap_(sheet, headerRow_(sheet));
  var rows = selectedClientRows_(sheet, map);

  if (!rows.length) {
    ui.alert('Select a cell in a client row first.');
    return;
  }

  var d = rowData_(sheet, map, rows[0]);
  var kind = (d.status === STATUS.notSent || d.status === '') ? 'invite' : 'reminder';
  var mail = composeEmail_(d, kind);

  ui.alert(
    'Preview — ' + kind,
    'To: ' + (d.email || '(no email on this row)') +
    '\nBcc: ' + CONFIG.bcc +
    '\nSubject: ' + mail.subject +
    '\n\n' + mail.text,
    ui.ButtonSet.OK
  );
}

/* ============================== EMAIL COPY ============================== */

function composeEmail_(d, kind) {
  var when = sessionPhrase_(d);
  var subject = kind === 'invite'
    ? 'May we photograph your ' + d.project + '?'
    : 'Following up — photographing your ' + d.project;

  var lines = [];
  lines.push('Hi ' + d.greeting + ',');
  lines.push('');

  if (kind === 'invite') {
    lines.push(
      'Your ' + d.project + ' came out beautifully, and we\'d love to feature it in our ' +
      'portfolio and advertising. ' +
      (when
        ? 'We\'re proposing a photo session on ' + when + ' — the whole visit takes about ' +
          '1–2 hours and you won\'t need to do a thing besides a quick tidy-up and unlocked gates.'
        : 'The whole visit takes about 1–2 hours and you won\'t need to do a thing besides a ' +
          'quick tidy-up and unlocked gates.')
    );
    lines.push('');
    lines.push('Everything to know, plus the consent form, is here (about 2 minutes):');
  } else {
    lines.push(
      'Just circling back on photographing your ' + d.project + '. No rush at all — if the ' +
      'timing doesn\'t work, a quick note back is plenty and we\'ll leave it there.'
    );
    lines.push('');
    lines.push(
      when
        ? 'We still have ' + when + ' penciled in. The form takes about 2 minutes:'
        : 'The form takes about 2 minutes and lets you pick a time that suits you:'
    );
  }

  lines.push(d.link);
  lines.push('');
  lines.push('Once you confirm, you can add the appointment straight to your calendar. ' +
    'Questions? Just reply to this email.');
  lines.push('');
  lines.push('— ' + CONFIG.senderName + ', ' + CONFIG.brandLandscape + ' · ' + CONFIG.brandPools);

  var text = lines.join('\n');
  var html = lines
    .map(function (line) {
      if (line === d.link) {
        return '<p><a href="' + line + '">' + line + '</a></p>';
      }
      return line === '' ? '' : '<p>' + escapeHtml_(line) + '</p>';
    })
    .filter(function (p) { return p !== ''; })
    .join('\n');

  return { subject: subject, text: text, html: html };
}

function sessionPhrase_(d) {
  if (!d.date) return '';
  var tz = SpreadsheetApp.getActive().getSpreadsheetTimeZone();
  var phrase = Utilities.formatDate(d.date, tz, 'EEEE, MMMM d');
  if (d.time) phrase += ' at ' + Utilities.formatDate(d.time, tz, 'h:mm a');
  return phrase;
}

/* ============================== DASHBOARD TAB ============================== */

function refreshDashboard() {
  buildDashboardSheet_();
  SpreadsheetApp.getActive().toast('Dashboard refreshed.', 'MF Photo', 4);
}

function buildDashboardSheet_() {
  var ss = SpreadsheetApp.getActive();
  var client = clientSheet_();
  var map = headerMap_(client, headerRow_(client));
  var first = headerRow_(client) + 1;
  var last = lastClientRow_(client, map);

  var sheet = ss.getSheetByName(DASHBOARD_SHEET);
  if (!sheet) sheet = ss.insertSheet(DASHBOARD_SHEET, 0);
  sheet.clear();

  var q = function (col) {
    return "'" + client.getName() + "'!" + colLetter_(map[col]) + first +
      ':' + colLetter_(map[col]) + last;
  };

  sheet.getRange('B2').setValue('MF Photo Outreach').setFontSize(16).setFontWeight('bold');
  sheet.getRange('B3').setValue('Live counts from the ' + client.getName() + ' tab.')
    .setFontColor('#5f6368');

  var rows = [
    ['Clients on the list', '=COUNTA(' + q('NAME') + ')'],
    ['Missing an email address', '=COUNTIF(' + q('ACTION') + ',"Add email")'],
    ['', ''],
    ['Ready to invite', '=COUNTIF(' + q('ACTION') + ',"Ready to invite")'],
    ['Waiting on a reply', '=COUNTIF(' + q('ACTION') + ',"Waiting")'],
    ['NEEDS REMINDER', '=COUNTIF(' + q('ACTION') + ',"Needs reminder")'],
    ['Reminders exhausted — no reply', '=COUNTIF(' + q('ACTION') + ',"No reply")'],
    ['', ''],
    ['Invites sent', '=COUNTA(' + q('INVITE SENT') + ')'],
    ['Confirmed', '=COUNTIF(' + q('STATUS') + ',"' + STATUS.confirmed + '")'],
    ['Declined', '=COUNTIF(' + q('STATUS') + ',"' + STATUS.declined + '")'],
    ['Shoot completed', '=COUNTIF(' + q('STATUS') + ',"' + STATUS.completed + '")']
  ];

  sheet.getRange(5, 2, rows.length, 2).setValues(rows);
  sheet.getRange(5, 2, rows.length, 1).setFontWeight('bold');
  sheet.getRange(10, 2, 1, 2).setFontColor('#990000');  // NEEDS REMINDER row
  sheet.getRange(5, 3, rows.length, 1).setHorizontalAlignment('left');

  var help = 5 + rows.length + 2;
  sheet.getRange(help, 2).setValue('How to use').setFontWeight('bold').setFontSize(12);
  [
    ['1.', 'Fill in EMAIL on the client tab — nothing sends without it. ' +
           'GREETING is the first name ("Jane"); blank falls back to the NAME column.'],
    ['2.', 'Set SESSION DATE and SESSION TIME if you are proposing one. ' +
           'A time of 15:00 or later shows the client the twilight note.'],
    ['3.', 'Select the rows you want, then MF Photo > Send invite to selected rows.'],
    ['4.', 'The ACTION column tells you who needs what. ' +
           'MF Photo > Send reminders to everyone due handles the nudges in one go.'],
    ['5.', 'Set STATUS to Confirmed when a signed form arrives, or Declined if they pass.'],
    ['', ''],
    ['Note', 'Reminders go out ' + CONFIG.reminderAfterDays + ' days after the last contact, ' +
             'up to ' + CONFIG.maxReminders + '. Change reminderAfterDays / maxReminders ' +
             'at the top of the script.'],
    ['Note', 'Every invite and reminder is BCC\'d to ' + CONFIG.bcc + '.']
  ].forEach(function (pair, i) {
    sheet.getRange(help + 1 + i, 2).setValue(pair[0]).setFontWeight('bold');
    sheet.getRange(help + 1 + i, 3).setValue(pair[1]).setWrap(true);
  });

  sheet.setColumnWidth(1, 24);
  sheet.setColumnWidth(2, 250);
  sheet.setColumnWidth(3, 520);
  sheet.setHiddenGridlines(true);
}

/* ============================== HELPERS ============================== */

/** The tab holding the client list — the one with NAME and ADDRESS headers. */
function clientSheet_() {
  var ss = SpreadsheetApp.getActive();
  var sheets = ss.getSheets();
  for (var i = 0; i < sheets.length; i++) {
    if (sheets[i].getName() === DASHBOARD_SHEET) continue;
    if (findHeaderRow_(sheets[i]) > 0) return sheets[i];
  }
  throw new Error('No tab found with NAME and ADDRESS headers.');
}

function findHeaderRow_(sheet) {
  var depth = Math.min(10, sheet.getLastRow());
  if (depth < 1) return 0;
  var values = sheet.getRange(1, 1, depth, Math.min(30, sheet.getLastColumn())).getDisplayValues();
  for (var r = 0; r < values.length; r++) {
    var row = values[r].map(function (v) { return String(v).trim().toUpperCase(); });
    if (row.indexOf('NAME') !== -1 && row.indexOf('ADDRESS') !== -1) return r + 1;
  }
  return 0;
}

function headerRow_(sheet) {
  var row = findHeaderRow_(sheet);
  if (!row) throw new Error('Could not find the header row (needs NAME and ADDRESS).');
  return row;
}

/** Header name (upper-cased, trimmed, footnote asterisks dropped) -> column index. */
function headerMap_(sheet, head) {
  var values = sheet.getRange(head, 1, 1, sheet.getLastColumn()).getDisplayValues()[0];
  var map = {};
  values.forEach(function (raw, i) {
    var key = String(raw).replace(/\*/g, '').trim().toUpperCase();
    if (key && !map[key]) map[key] = i + 1;
  });
  return map;
}

/**
 * Last real client row — stops before the legend rows at the bottom of the
 * sheet ("*BOLD = IMPORTANT" and friends).
 */
function lastClientRow_(sheet, map) {
  var head = headerRow_(sheet);
  var names = sheet.getRange(head + 1, map['NAME'], Math.max(sheet.getLastRow() - head, 1), 1)
    .getDisplayValues();
  var last = head;
  for (var i = 0; i < names.length; i++) {
    var v = String(names[i][0]).trim();
    if (!v || v.charAt(0) === '*') continue;
    last = head + 1 + i;
  }
  return last;
}

function selectedClientRows_(sheet, map) {
  var ranges = sheet.getActiveRangeList()
    ? sheet.getActiveRangeList().getRanges()
    : [sheet.getActiveRange()];
  var head = headerRow_(sheet);
  var last = lastClientRow_(sheet, map);
  var seen = {};
  var rows = [];

  ranges.forEach(function (range) {
    for (var r = range.getRow(); r < range.getRow() + range.getNumRows(); r++) {
      if (r <= head || r > last || seen[r]) continue;
      if (String(sheet.getRange(r, map['NAME']).getDisplayValue()).trim() === '') continue;
      seen[r] = true;
      rows.push(r);
    }
  });
  return rows;
}

function rowData_(sheet, map, row) {
  var get = function (col) {
    return map[col] ? sheet.getRange(row, map[col]).getValue() : '';
  };
  var name = String(get('NAME')).trim();
  var typeCode = String(get('TYPE')).trim().toUpperCase();
  // The client sheet keeps surnames, so "Hi Tubman" would read oddly — the
  // GREETING column holds the first name, falling back to NAME when blank.
  var greeting = String(get('GREETING')).trim();

  return {
    row: row,
    name: name,
    greeting: greeting || name,
    email: String(get('EMAIL')).trim(),
    address: String(get('ADDRESS')).trim(),
    project: typeCode === 'P' ? 'pool'
      : typeCode === 'H' ? 'hardscape'
      : typeCode === 'L' ? 'landscape'
      : 'project',
    date: get('SESSION DATE') instanceof Date ? get('SESSION DATE') : null,
    time: get('SESSION TIME') instanceof Date ? get('SESSION TIME') : null,
    link: String(sheet.getRange(row, map['FORM LINK']).getDisplayValue()).trim(),
    status: String(get('STATUS')).trim(),
    reminders: get('REMINDERS')
  };
}

function colLetter_(index) {
  var letter = '';
  while (index > 0) {
    var rem = (index - 1) % 26;
    letter = String.fromCharCode(65 + rem) + letter;
    index = Math.floor((index - 1) / 26);
  }
  return letter;
}

function escapeHtml_(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}
