# cardiomatskoOS

A geographic directory of PhD pathways for cardiovascular engineering and related fields. Choose a university on the map, then open a degree pathway to explore its admissions steps and faculty. The smaller branches let you switch pathways or return to the university.

## Private workspace

Open [cardiomatskoOS](https://cardiomatsko-os.vercel.app) and sign in with an approved Google account. The two allowed identities share one workspace. The OS button opens account controls, data management, exports and agent access.

- Use **Manage data** to create, inspect, edit or delete records across all 17 collections. Use the inline editors to change a lab, pathway, university or guide section. Nested fields such as logo objects and faculty arrays use JSON. Deleting a referenced record requires removing or reassigning its links first.
- In a lab, open **Library** to attach a DOI, paper or resource. Star important links. Comment on a link or the lab itself. Search matches paper titles, URLs, notes and comments.
- Lab notes, Tracker progress, deadlines, tasks, favorites and tiers save automatically. Wait for **Synced** before closing the tab. The app checks for changes on focus and every 20 seconds while visible and idle. Close open editors to receive updates. A stale revision blocks a write. For unsynced notes, click **Unsynced** to retry or download a recovery copy. Review any differences before reapplying edits.
- **Download JSON** creates a complete data backup including images and private notes. Agent keys are excluded. **Restore JSON** validates a backup and replaces the current workspace after confirmation and a safety download. **Manage data → Export CSV** exports the selected table. Pathways, Tracker and Reach Out export the filtered view. Use JSON for a lossless restore.
- For earlier browser-only versions, sign in on the original origin and use **OS → Import browser data**, or select an older backup under **Restore JSON**. This merge preserves existing cloud fields. The old local copy remains on that browser.
- [Connect an MCP client and read the tool guide](AGENTS.md). Each secret grants access to the entire workspace within its chosen scope. Revocation and creation require the owner's Google login.

## Planning conversations

Open [Reach Out](https://cardiomatsko-os.vercel.app/#reach) for suggested spring 2028 review dates. Filter by university, month, status, saved targets or contact type. Check the official instructions for your application cycle and verify the recipient before using a draft. Some programs use a form. A hold means you should check permission first. The dates are suggestions and do not represent admissions deadlines or confirmed invitations.

Open a contact, edit the draft and choose **Save changes**. Use the copy controls to move text to your mail app. The planner sends no email. Once you have sent a message, set the actual date and follow-up date, then choose **Sent**. This moves the row to its follow-up date. **Tracker** keeps the original lab-level progress, notes and drafts separately.

## Development

Use Node 24.12+ and run `npm ci`, `npm run check` and `npm test`. The tests use the original seed and in-memory MCP transports. For the browser set `FIREBASE_WEB_KEY` in the ignored `.env.local` to the Firebase Web app's public API key. Run `npm run dev` and open [the local map](http://127.0.0.1:8081/). This server proxies authenticated requests to **production**. Changes affect the shared workspace. Use fixtures for isolated testing.

`npm run build` generates the ignored `public/` directory with the sign-in shell, client scripts, styles and state outlines. Serve this build through Vercel. The files under `dist/` include the historical directory data and are not a standalone deployment.

## Rankings and reading lists

Open [Rankings](https://cardiomatsko-os.vercel.app/#rankings) to compare the independent Agent Rankings and My Rankings for labs, schools or programs. Use the handle to drag, focus it and press the arrow keys, or enter the destination rank directly. Rank numbers refer to the complete list even while filtered. A new record appears at the bottom. The right column shows the other list's rank. Agent Rankings is an editable recommendation for this research direction, not a measure of academic quality or admission probability.

Select the book icon beside a lab for its papers, reading notes and interview questions. The reading list CSV includes linked comments. Personal data lives in the private workspace.

## Filtering the map

**Research tags** supports overlapping categories. Select multiple tags to require all of them on a single lab. You can do the same within lab rankings. Open the lab's **Research → Edit lab** form to change its tags. Manage the vocabulary through **OS → Manage data → Research tags**. Non-heart covers transferable work outside cardiology and can coexist with cardiac tags.


**University tier** groups schools by personal application priority. Gold marks Tier 1, blue marks Tier 2 and gray marks Tier 3. The starting tiers are subjective. Choose **Edit tiers** to change them across devices. Each school's ring reflects its own tier, even in a stack. The number on a stack counts all matching schools. Select it to open the full list.

**Cardiovascular work** rates the evidence available for each research group, separately from university tier and lab priority.

- **Direct** means a lab profile or recent project explicitly describes work on the heart, vessels or circulation. It includes collaborations.
- **Prior** means earlier work is documented but continuation needs confirmation.
- **Potential** identifies a possible extension of the lab's methods. The suggested project is an idea to discuss with a supervisor.

Every lab has an explanation and source in its Research tab. These labels describe the evidence reviewed for the directory. Projects, supervisors and funding can change. Map filters carry over into the school tree. Search across the full directory with Command-K or Ctrl-K.

## Coverage

- The initial directory has 41 university settings, 57 pathways and 108 research groups. Joint programs use a single representative campus marker. Markers with counts open lists of nearby universities.
- Some entries cover transferable engineering methods. Confirm the availability of a cardiovascular project, a supervisor and funding. Application dates are planning references from earlier cycles.
- Each of the 108 named researchers has a portrait and a dated [OpenAlex](https://openalex.org/) author snapshot. Each profile links to its portrait source and author record. Metrics are author-level counts from the linked record and may differ across databases. The Michigan INSIGHT-CPR project lists two people separately. The [Porterfield laboratory](https://medschool.cuanschutz.edu/bioengineering/research/the-porterfield-laboratory-for-cardiac-electrophysiology-innovation) is a group-only listing.
- Some labels identify a project, research center or research focus. Previous labels remain searchable. The data does not establish current availability or advising eligibility.

## Data and privacy

`dist/data.json` holds labs, programs and source links. Stable lab keys connect the directory to `dist/profiles.json` and to personal records. Portrait thumbnails are stored under `dist/portraits` by author ID. The profile source links identify the original publishers.

`dist/geo.json` contains campus points and state outlines projected with D3 geoAlbers at scale 1300 and translation [487.5, 305]. The outlines use the [US Atlas](https://github.com/topojson/us-atlas) distribution of Census Bureau boundaries. Its license is included in `dist/us-atlas-LICENSE.txt`.

The original seed is visible in this public repository. Personal records and subsequent changes live in private Firestore. Keep downloaded backups and keys out of source control.

## Backend and deployment

- Vercel runs TypeScript functions in `api/`. Set production-only `ATLAS_ACCOUNTS` to the two exact comma-separated owner addresses. The client build uses `FIREBASE_WEB_KEY`. Keep the account list, OIDC credentials and user tokens out of the client bundle. Use `vercel deploy --prod` from the linked project to deploy.
- [Firebase Google authentication](https://firebase.google.com/docs/auth/web/google-signin) provides the login. The server [verifies ID tokens](https://firebase.google.com/docs/auth/admin/verify-id-tokens), including signature, project, issuer, expiry, Google provider and verified email. A Google login outside the allowlist is denied workspace access. The web key only identifies the Firebase application.
- Firestore client rules deny all reads and writes. The production Vercel project uses [OIDC federation with Google Cloud](https://vercel.com/docs/oidc/gcp) and a project-specific datastore role. No service account private key is deployed. Changing the deployment team, project or domain requires updating the trust configuration, authorized domains and app URLs.
- The private store uses a four-document snapshot. Catalog and profile media are compressed separately. Firestore commits compare the head document's update time and write changed parts atomically. The current version caps uncompressed workspace JSON at 3.6 MB, with a separate 1.8 MB compressed limit per group. Prefer HTTPS links for new images and papers. The API rejects oversized writes. Use the backup before a storage migration.
- `scripts/seed.ts` converts the public starter data. The initial import uses create-only preconditions. Deployment does not reseed the database. Agent key hashes, names, scopes and expiry are stored separately. Only the issuing response contains the secret.
