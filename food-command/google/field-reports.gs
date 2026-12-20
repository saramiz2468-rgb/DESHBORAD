/**
 * FOOD COMMAND | FIELD REPORTS – Google Apps Script
 *
 * Creates five identical Google Forms, one per kitchen, all writing to ONE
 * Google Sheet. The kitchen is fixed by the form itself, so a reporter
 * cannot change it. Each kitchen's responses land in a tab named with the
 * kitchen id (north, center, center_branch, jerusalem, south); FOOD COMMAND
 * reads those tab names when importing.
 *
 * Use only with an organizational Google account approved by information
 * security. Do not enter classified or operational information.
 *
 * How to run:
 *   1. script.google.com → New project → paste this file.
 *   2. Choose the function setupFieldReports → Run → approve permissions.
 *   3. Open the "config" tab of the new spreadsheet (link in the run log):
 *      copy each form_url into FOOD COMMAND → דיווחי שטח → חיבור Google.
 * The script stores no passwords or keys.
 */

var KITCHENS = [
  ['north', 'צפון'],
  ['center', 'מרכז'],
  ['center_branch', 'שלוחת מרכז'],
  ['jerusalem', 'ירושלים'],
  ['south', 'דרום']
];
var AREAS = ['חדר אוכל', 'מטבח חם', 'מטבח קר', 'מחסן מזון', 'חדר קירור והקפאה', 'אזור שטיפת כלים', 'אזור הגשה', 'תשתיות ומבנה', 'אחר'];
var TYPES = ['תקלה בציוד', 'תקלה במקרר או במקפיא', 'בעיית חשמל', 'בעיית מים ואינסטלציה', 'בעיית ניקיון ותברואה', 'מחסור במזון או בציוד', 'בעיית כוח אדם', 'איכות המזון', 'מפגע בטיחותי', 'אחר'];
var PRIORITY = ['רגילה', 'בינונית', 'גבוהה'];

function setupFieldReports() {
  var ss = SpreadsheetApp.create('FOOD COMMAND | FIELD REPORTS – תשובות');
  var config = [];
  KITCHENS.forEach(function (k) {
    var id = k[0], name = k[1];
    var form = FormApp.create('FOOD COMMAND | FIELD REPORT – ' + name);
    form.setTitle('דיווח תקלה או מפגע במטבח – ' + name)
      .setDescription('נתקלתם בתקלה או בבעיה במטבח? סרקו, דווחו והדיווח יועבר ישירות למערכת ניהול ההסעדה.\n' +
        'מטבח: ' + name + '\n' +
        'אין להזין מידע מסווג, מידע מבצעי או פרטים אישיים רגישים.')
      .setCollectEmail(false)
      .setAllowResponseEdits(false)
      .setShowLinkToRespondAgain(true)
      .setConfirmationMessage('תודה! הדיווח התקבל ויועבר לטיפול.');
    form.addListItem().setTitle('אזור התקלה').setChoiceValues(AREAS).setRequired(true);
    form.addListItem().setTitle('סוג הבעיה').setChoiceValues(TYPES).setRequired(true);
    form.addMultipleChoiceItem().setTitle('רמת דחיפות').setChoiceValues(PRIORITY).setRequired(true);
    form.addParagraphTextItem().setTitle('תיאור התקלה').setHelpText('מה קרה, איפה בדיוק, ומה כבר נעשה').setRequired(true);
    form.addTextItem().setTitle('שם המדווח (לא חובה)');
    form.setDestination(FormApp.DestinationType.SPREADSHEET, ss.getId());
    SpreadsheetApp.flush();
    var sheet = findSheetForForm_(ss, form.getId());
    if (sheet) sheet.setName(id);
    config.push([id, name, form.getPublishedUrl(), form.getEditUrl(), form.getId()]);
  });
  var cfg = ss.insertSheet('config');
  cfg.getRange(1, 1, 1, 5).setValues([['kitchen_id', 'kitchen_name', 'form_url', 'edit_url', 'form_id']]);
  cfg.getRange(2, 1, config.length, 5).setValues(config);
  ss.getSheets().forEach(function (s) {
    if (s.getName() !== 'config' && KITCHENS.every(function (k) { return k[0] !== s.getName(); }) && s.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(s);
  });
  Logger.log('Spreadsheet: ' + ss.getUrl());
  config.forEach(function (r) { Logger.log(r[1] + ' (' + r[0] + '): ' + r[2]); });
}

function findSheetForForm_(ss, formId) {
  var sheets = ss.getSheets();
  for (var i = 0; i < sheets.length; i++) {
    var url = sheets[i].getFormUrl();
    if (url && url.indexOf(formId) !== -1) return sheets[i];
  }
  return null;
}
