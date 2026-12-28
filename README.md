# AVIMS on Vercel + Google Workspace

The website (`web/`) is hosted on Vercel. The data, documents, files and email stay in Google Workspace,
run by the Apps Script project (`apps-script/`). The browser calls Apps Script directly.

## Before you start
- Back up the current Apps Script project and the "AVIMS Requests" sheet.
- Your Workspace admin must allow web apps with access set to **Anyone** (anonymous). If that option is missing, the site cannot connect.

## 1. Put the code on GitHub and Vercel
1. Create a **private** GitHub repository and upload the contents of this folder.
2. In Vercel: **Add New > Project**, import the repository, framework **Other**, and deploy.
3. Note your address, for example `https://avims.vercel.app`.

## 2. Update Apps Script (same project, so your data stays)
1. Replace `Code.gs` with `apps-script/Code.gs`.
2. Add a script file named `Api` with the contents of `apps-script/Api.gs`.
3. Project Settings > show `appsscript.json`, and compare it with `apps-script/appsscript.json`.
4. Project Settings > Script Properties:
   - `ADMIN_KEY`: a long secret of your own. Admin sign-in is refused while it is the default.
   - `SITE_URL`: your Vercel address. It is used in new QR codes and emails.
5. Run `setup()` once and approve the permissions.
6. **Deploy > Manage deployments > Edit > Version: New version.** Edit the existing deployment. A new one changes the address and breaks printed QR codes.
7. Copy the web app address ending in `/exec`.

`Index.html` in Apps Script is no longer used. Keep it until the new site is confirmed.

## 3. Connect them
In Vercel > Settings > Environment Variables, then **Redeploy**:

| Name | Value |
|---|---|
| `APPS_SCRIPT_URL` | the `/exec` address (required) |
| `SITE_URL` | your public address (needed for a custom domain) |
| `GA_ID` | optional, `G-XXXXXXXXXX`. Turns on the cookie consent banner |

Turn on **Analytics** in the Vercel project for cookieless visitor counts.

## 4. Before launch
- [ ] Fill in `site.config.json` with the office's real address, phone, email, hours and Data Protection Officer.
- [ ] Have the office (and its DPO or legal officer) review `web/privacy.html` and `web/terms.html`. They are drafts.
- [ ] Confirm there is a legal basis for collecting PhilSys ID numbers, and set a records retention period.
- [ ] In the admin area, check that footer "Terms" and "Privacy Policy" text does not conflict with the new pages.
- [ ] Sign in, make one test certificate per type, scan its QR code, and check the email arrives.
- [ ] Register one test family with a photo, and try the camera scanner on a phone.
- [ ] Scan an old printed QR code.

## Local build
`APPS_SCRIPT_URL=https://script.google.com/macros/s/ID/exec npm run build`, then serve `dist/`.

## Good to know
- Old QR codes still open the Apps Script verify page; new ones open `/verify` on your site.
- Request forms you write in the admin area are used as before. A privacy agreement box is added for visitors.
- Apps Script quotas (daily email, simultaneous runs) still apply.
- The sitemap lists the fixed pages. Request forms are created in your admin area, so they are not listed.
