// JSON API for the Vercel website. It replaces google.script.run.
// Only the names listed here can be called; each function keeps its own admin-key check.
const API_FUNCTIONS = [
  'adminDeleteWork', 'adminSignIn', 'adminSignOut', 'approvalInfo', 'cancelCertificate', 'checkMenu',
  'checkRegIds', 'decide', 'deleteFound', 'deleteHeader', 'deleteMenu', 'deleteRequest',
  'deleteSigner', 'deleteTool', 'deleteWork', 'exportDashTab', 'exportSettings', 'findCertificate',
  'findRegFamily', 'folderFiles', 'folderImage', 'folderImages', 'folderSave', 'getAdmin',
  'getAdminLogs', 'getCertificate', 'getDashData', 'getData', 'getMenuCode', 'getNow',
  'getPublicDash', 'getRegAddresses', 'getRegAdmin', 'getRegFamily', 'getReview', 'getSigners',
  'getTool', 'getVerify', 'importSettings', 'letterSigners', 'listRegAnimals', 'listRegFamilies',
  'listWorkNames', 'listWorks', 'loadWork', 'logoData', 'makeForm', 'moveMenu',
  'moveNav', 'moveTool', 'moveToolMenu', 'moveTop', 'myLetters', 'peekWork',
  'ping', 'previewRequest', 'purgeNow', 'regAdminOpen', 'regChangeKey', 'regDecide',
  'regDeleteAnimal', 'regDeleteMember', 'regNewFamilyId', 'regRegister', 'regSaveAnimal', 'regSaveMember',
  'regSaveOwner', 'regServe', 'renameTop', 'reopen', 'resetMenu', 'resubmitLetter',
  'saveAdmins', 'saveDash', 'saveDefault', 'saveHeader', 'saveIcons', 'saveKind',
  'saveMenu', 'saveMsgs', 'saveOrg', 'saveReqView', 'saveRows', 'saveSettings',
  'saveSigSetup', 'saveSigWord', 'saveSigner', 'saveSite', 'saveSiteSheet', 'saveSources',
  'saveTagSet', 'saveTool', 'saveWork', 'saveWorkSettings', 'searchAll', 'sendBack',
  'setDefaults', 'shareWork', 'startLetter', 'submitForm', 'submitLetter', 'testCertificate',
  'toggleCard', 'uploadWork', 'voteWork', 'getVerifyPage',
];

function doPost(e) {
  try {
    const req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const fn = String(req.fn || ''), args = Array.isArray(req.args) ? req.args : [];
    if (API_FUNCTIONS.indexOf(fn) < 0 || typeof globalThis[fn] !== 'function') throw new Error('Unknown request.');
    // The built-in key is public knowledge, so it is refused from the web until you set your own
    if (mainKey_() === DEFAULT_KEY && args.indexOf(DEFAULT_KEY) >= 0) {
      throw new Error('Admin sign-in is off until you set the ADMIN_KEY script property to your own secret key.');
    }
    const data = globalThis[fn].apply(null, args);
    return json_({ ok: true, data: data === undefined ? null : data });
  } catch (err) {
    console.error(err && err.stack || err);
    return json_({ ok: false, error: String((err && err.message) || err) });
  }
}

const json_ = o => ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);

// The admin's own Verify page layout (public, like the verify page itself)
function getVerifyPage() {
  return verifyTpl_() || DEFAULT_VERIFY;
}
