# JEXLYT Firebase setup and release

The freelancer member portal, employee workspace, profiles, categories, portfolio, and Firebase admin dashboard use the Firebase project (`govindkr-dev`). The new MongoDB-backed admin workspace is a separate Node.js service; see [server/README.md](./server/README.md) for its setup and the current data-migration boundary. Firebase remains the source of truth for both the freelancer and staff workspaces.

## One-time Firebase Console checks

1. In Firebase Console, open the `govindkr-dev` project.
2. Under **Authentication → Sign-in method**, enable Email/Password, Google, and **Anonymous**. Anonymous sign-in gives public project-chat visitors a restricted identity; private client account records stay scoped to the signed-in user.
3. Under **Authentication → Settings → Authorized domains**, ensure `jexolyt.web.app` (the Hosting site mapped to the `jexolyt` target) and `govindkr-dev.firebaseapp.com` (the configured Firebase Auth domain) are listed. Add your custom website domain too, if you use one; add `localhost` only if you test from a local web server.
4. In Google Cloud Console → **APIs & Services → Credentials**, set **Websites (HTTP referrers)** application restrictions on every browser API key, including Firebase-created keys. Allow only the production origins in use: `https://jexolyt.web.app/*`, `https://govindkr-dev.firebaseapp.com/*`, `https://govindkr-dev.web.app/*`, and any custom website domain. Use a separate development key for localhost; do not add localhost to the production key. Keep API restrictions limited to the Firebase APIs the app uses, including **Identity Toolkit API** for Authentication and the required Firestore and Storage APIs. Test sign-in, Firestore, and Storage after changing restrictions. Opening the page from `file://` is not supported.
5. Under **Authentication → Templates**, review the email verification message. Firebase's built-in verification is a link, not an OTP.
6. Create or confirm the Firestore database in production mode. Do not use open/test rules.
7. In **Project settings → General → Your apps**, verify the web app configuration in `js/firebase-config.js`.
8. Confirm that the intended owner email is one of the allowlisted addresses in both `js/firebase-config.js` and `firestore.rules`. Admin access is determined by the Firestore rules, not by the page UI alone.

The Firebase `apiKey` in `js/firebase-config.js` is a public browser configuration value, not a service-account credential. It must be available to the browser and cannot be hidden with a frontend `.env` file. Secret scanners may flag it; protect it with the referrer and API restrictions above. Keep Firebase Admin service-account credentials only in server environment variables, never in frontend files.

## Deploy hosting and Firestore rules

From the project directory, with Firebase CLI installed and signed in:

```powershell
firebase login
firebase use govindkr-dev
firebase deploy --only firestore:rules,hosting
```

Deploying Firestore rules replaces the project's current rules. Review `firestore.rules` before publishing. The rules preserve the existing contact, application, team attendance/work-log, and CodeChat collection paths while adding member profiles, private client profiles, username reservations, categories, project portfolios, owner/member-scoped guest chat, expiring admin-support chat access, and department-scoped staff workspace collections. Set `FIREBASE_PROJECT_ID=govindkr-dev` and keep Firebase Admin service-account credentials in the Node server's private environment to enable Mongo-backed admin chat; never put service credentials in the website.

### Project-chat first-message email alert

The chat stores a visitor's messages in Firestore. The Node API privately emails only the first client message in each conversation to `govindsh.dev@gmail.com` by default. To enable delivery, create a Resend account and verify a sender domain you control. Configure these private server environment values (in Render's **Environment** settings for production, or `server/.env` locally):

- `RESEND_API_KEY`: the API key from Resend.
- `RESEND_FROM_EMAIL`: a sender on the verified domain, such as `JEXOLYT Chat <chat@your-domain.com>`.
- `SUPPORT_INBOX_EMAIL`: optional override for the default inbox.

Firebase Admin credentials are also required so the API can verify that the notification came from the owner of the chat and retrieve its first message. The visitor's name, mobile number, and first message are included in the email. Delivery status is not shown to the visitor.

The chat asks for the visitor's name and mobile number before their first message, then remembers them in that browser for later visits. It works for both anonymous visitors and people already signed in to Firebase. Each chat session ID is scoped to the current Firebase UID so signed-in users can create and reopen only their own new conversation. Admins can see the number beside the conversation and reply from the **Client project chat** shortcut in the admin panel. Deploy the updated Firestore rules before enabling this chat form; they validate the saved mobile number and allow the chat participant and authorized staff to exchange messages.

If the hosted chat signs in but shows **“Chat access was denied”** or **“Missing or insufficient permissions,”** deploy the current rules and frontend together:

```powershell
firebase deploy --only firestore:rules,hosting --project govindkr-dev
```

The current chat rules allow a signed-in visitor to check that a new, UID-scoped chat document does not exist before creating it, and safely handle Firebase tokens that have no owner/admin claims. This is required for visitors who sign in before opening chat; the older version worked only for anonymous users. A prior deployment made before these fixes will continue denying signed-in visitors' new conversations.

## Initialize professional categories

After deployment, sign in with an allowlisted owner account and open:

```text
https://jexolyt.web.app/pages/login.html
```

The owner dashboard seeds the 14 initial category documents once; existing category documents are not overwritten. New registrations and the public application form read active categories from Firestore. Use **Dashboard → Categories & Themes** to add/edit categories, manage their active state, and configure their colors. Deactivate rather than delete categories already used by member profiles.

## Member onboarding

1. A professional registers and selects a Firestore category.
2. Email/password accounts can sign in without email verification. Google accounts use Firebase's Google sign-in.
3. The member completes their profile and waits for approval.
4. An owner opens the Dashboard → Team → Member profile approvals and approves, rejects, or suspends the account. The same table can feature members in the public directory.
5. Approved members can sign in to [pages/member-dashboard.html](./pages/member-dashboard.html), edit profile visibility, upload profile/project images, and create/delete projects. Firebase Authentication, Firestore, and Storage rules protect each member's data; uploads and publishing require approval. Public profiles appear only after the member enables public visibility.
6. Owners can review all member projects in **Dashboard → Projects**, feature selected projects, or make projects private.
7. Members can add education and certifications to their public profile with independent visibility settings. Project cover images can be uploaded with the project form.
8. Owners can review category, member, and project moderation activity in **Dashboard → Activity**. Suspending/rejecting a member also hides their public profile and forces their projects private.

## Employee workspace

The staff portal is [pages/staff-dashboard.html](./pages/staff-dashboard.html). It uses the existing Firebase Auth `team/{email}` records and preserves attendance and work-log history. An active staff record opens the portal after sign-in; staff access is separate from freelancer approval in `members/{uid}`.

1. In **Firebase Admin → Team**, add a staff email, name, department, designation, and least-privilege access role. Existing staff can be assigned a department and role using **Save access**. Existing team documents without an access role are treated as employees until explicitly assigned.
2. The access roles are `employee`, `team_leader`, `department_head`, and `admin`; `super_admin` remains the owner-email allowlist. Department heads and team leaders are scoped to their assigned department. The frontend hides management actions by role, and `firestore.rules` independently checks active staff status, role, and department.
3. Department managers can create tasks and projects, publish department announcements, share resource links, review task submissions and leave requests, and create employee invitations for their own department. Invitations grant only the `employee` role. The invited person must sign in with the invited, email-verified Google account; the login flow then accepts the invitation and creates the staff record. The Firebase Admin page does not send an invitation email, so share the sign-in instructions with the employee separately.
4. The workspace stores tasks in `staffTasks`, projects in `staffProjects`, leave requests in `leaveRequests`, attendance corrections in `attendanceCorrections`, direct messages in `teamMessages`, announcements in `teamAnnouncements`, resources in `teamResources`, per-staff preferences in `teamPreferences`, and support requests in `supportTickets`. Employee project reads are limited to projects listing their email in `memberEmails`; department managers can see projects only in their assigned department. Private records are filtered and authorized by Firestore rules. Department directory data is a limited projection in `staffDirectory`; it does not expose emergency contacts or private profile fields.
5. Existing active `team/{email}` records receive their limited directory projection the next time an owner opens **Firebase Admin → Team**. The team dashboard continues to show existing attendance/work-log records. New portal records start empty and are populated through the live Firebase forms; the UI does not seed fake assignments or performance values.
6. Deploy the reviewed Firestore rules before using these features in production:

```powershell
firebase deploy --only firestore:rules --project govindkr-dev
```

Role/department assignment, task and leave workflows, direct messages, announcements, and employee invitations will be denied by the current production rules until this deployment succeeds. Do not use client-side visibility as a substitute for deploying the access rules.

## Storage

Profile-photo and project-cover upload/removal are implemented, but the configured bucket `govindkr-dev.firebasestorage.app` currently returns 404 because Firebase Storage has not been initialized for this project. In Firebase Console, open **Build → Storage → Get started**, create the bucket using the configured bucket name if prompted, and select its production location. The bucket location is permanent, so choose it carefully. Then deploy the rules, which require an approved member account for uploads:

```powershell
firebase deploy --only storage --project govindkr-dev
```

Until Storage is initialized and those rules are deployed, photo and project-cover uploads will fail. The member dashboard reports bucket/rules errors and cancels an upload that does not finish within 90 seconds instead of leaving it in an endless uploading state. This project setup requires a production bucket; Firebase may require a billing-plan change. Review the pricing prompt before confirming.

## Branded email OTP

Email/password registration currently does not send an email-verification message. A JEXLYT-branded one-time code is not available from the client-only Firebase SDK and must not be generated or verified in browser code. To add OTP safely, the project owner must provide:

- A sender domain they control and can authenticate with DNS records (SPF, DKIM, and DMARC).
- An email delivery provider/account (for example, Resend or SendGrid) and its server-side API credentials.
- Approval to deploy a trusted backend endpoint (such as Firebase Functions) that creates expiring, rate-limited codes and verifies them securely.

Inbox placement cannot be guaranteed; domain authentication and sender reputation reduce spam risk. Never put provider credentials in this static website or commit them to the repository.

## Current scope

Implemented in the Firebase portals: freelancer registration and approval, profile and portfolio management, and the staff workspace with live task/project, attendance/work-log, leave, department, messaging, announcement, resource, support, notification, and profile views. The separate Node.js/MongoDB admin workspace is documented in [server/README.md](./server/README.md).

Before production sign-in and uploads work, complete the Firebase Console/API key/Storage checks above. A complete independent production privacy/accessibility audit remains to be done. The public Firebase web configuration is not a secret; keep any future privileged service-account credentials out of the website and repository.
