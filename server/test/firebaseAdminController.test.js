const test = require("node:test");
const assert = require("node:assert/strict");
const {
    COLLECTIONS,
    createFirebaseRecord,
    sendStaffInvitationEmail,
    validateCreateInput,
    validateUpdateInput,
    validateWorkforceProfileUpdate,
    createFirebaseAdminHandlers
} = require("../src/controllers/firebaseAdminController");

const actor = { email: "owner@example.com", fullName: "ROTEEK Owner" };

function createProfileFirestore(seed) {
    const records = Object.fromEntries(Object.entries(seed).map(([name, values]) => [name, new Map(values)]));
    const reference = (collection, id) => ({
        collection,
        id,
        async get() {
            const data = records[collection]?.get(id);
            return { exists: Boolean(data), id, ref: this, data: () => data };
        }
    });
    const collectionReference = name => ({
        doc: id => reference(name, id),
        where(field, operator, value) {
            const filters = [[field, operator, value]];
            return {
                where(nextField, nextOperator, nextValue) {
                    filters.push([nextField, nextOperator, nextValue]);
                    return this;
                },
                limit() { return this; },
                async get() {
                    const docs = [...(records[name] || new Map())]
                        .filter(([, data]) => filters.every(([key, comparison, expected]) =>
                            comparison === "==" ? data[key] === expected
                                : comparison === "in" && expected.includes(data[key])
                        ))
                        .map(([id, data]) => ({ id, ref: reference(name, id), data: () => data }));
                    return { docs };
                }
            };
        }
    });
    const db = {
        collection: collectionReference,
        batch() {
            const operations = [];
            return {
                set(ref, data, options) { operations.push({ type: "set", ref, data, options }); },
                update(ref, data) { operations.push({ type: "update", ref, data }); },
                delete(ref) { operations.push({ type: "delete", ref }); },
                async commit() {
                    operations.forEach(({ type, ref, data, options }) => {
                        const collection = records[ref.collection] || (records[ref.collection] = new Map());
                        if (type === "delete") collection.delete(ref.id);
                        else if (type === "update" || options?.merge) collection.set(ref.id, { ...collection.get(ref.id), ...data });
                        else collection.set(ref.id, data);
                    });
                }
            };
        },
        async recursiveDelete(ref) {
            records[ref.collection]?.delete(ref.id);
        }
    };
    return { db, records };
}

test("Firebase admin collections map only supported workspace sections", () => {
    assert.equal(COLLECTIONS.tasks, "staffTasks");
    assert.equal(COLLECTIONS.leave, "leaveRequests");
    assert.equal(COLLECTIONS.members, "members");
    assert.equal(COLLECTIONS.unknown, undefined);
});

test("staff invitations are normalized and begin as employee invitations", () => {
    const invitation = validateCreateInput("invitations", {
        email: "STAFF@example.com",
        name: "Team member",
        department: "Technology",
        designation: "Developer",
        accessRole: "employee"
    }, actor);
    assert.equal(invitation.id, "staff@example.com");
    assert.equal(invitation.data.email, "staff@example.com");
    assert.equal(invitation.data.accessRole, "employee");
    assert.equal(invitation.data.status, "pending");
    assert.equal(invitation.data.invitedByEmail, actor.email);
});

test("staff invitations send a verified-email login link through the configured email provider", async () => {
    let request;
    await sendStaffInvitationEmail({
        email: "staff@example.com",
        name: "Team member",
        department: "Technology",
        designation: "Developer"
    }, {
        env: {
            RESEND_API_KEY: "test-key",
            RESEND_FROM_EMAIL: "ROTEEK <team@example.com>"
        },
        fetchImpl: async (url, options) => {
            request = { url, options };
            return { ok: true };
        }
    });

    assert.equal(request.url, "https://api.resend.com/emails");
    const body = JSON.parse(request.options.body);
    assert.deepEqual(body.to, ["staff@example.com"]);
    assert.match(body.text, /https:\/\/roteek\.web\.app\/pages\/login\.html/);
    assert.equal(request.options.headers.Authorization, "Bearer test-key");
});

test("staff invitation email failures are explicit and leave a retryable invitation", async () => {
    await assert.rejects(sendStaffInvitationEmail({
        email: "staff@example.com",
        name: "Team member",
        department: "Technology",
        designation: "Developer"
    }, { env: {} }), /email service is not configured/i);

    const stored = {};
    const reference = {
        id: "staff@example.com",
        async get() { return { exists: Boolean(stored.email), id: this.id, data: () => stored }; },
        async create(data) { Object.assign(stored, data); },
        async update(data) { Object.assign(stored, data); }
    };
    const db = { collection: () => ({ doc: () => reference }) };
    const record = await createFirebaseRecord(db, "invitations", {
        email: "staff@example.com",
        name: "Team member",
        department: "Technology",
        designation: "Developer"
    }, actor, async () => { throw new Error("Email provider unavailable."); });

    assert.equal(record.emailStatus, "failed");
    assert.equal(stored.status, "pending");
});

test("Firebase creation rejects unsupported roles and malformed assignments", () => {
    assert.throws(() => validateCreateInput("invitations", {
        email: "staff@example.com",
        name: "Team member",
        department: "Technology",
        designation: "Developer",
        accessRole: "super_admin"
    }, actor), /employee role/i);
    assert.throws(() => validateCreateInput("tasks", {
        title: "Build dashboard",
        description: "",
        department: "Unknown",
        assigneeEmail: "staff@example.com",
        startDate: "2025-03-01",
        deadline: "2025-03-10"
    }, actor), /supported department/i);
    assert.throws(() => validateCreateInput("resources", {
        title: "Docs",
        department: "all",
        url: "javascript:alert(1)"
    }, actor), /valid HTTPS/i);
    assert.throws(() => validateCreateInput("tasks", {
        title: "Build dashboard",
        department: "Technology",
        assigneeEmail: "staff@example.com",
        startDate: "2025-02-29",
        deadline: "2025-03-10"
    }, actor), /valid YYYY-MM-DD/i);
});

test("project and announcement inputs enforce supported departments and bounds", () => {
    assert.throws(() => validateCreateInput("projects", {
        title: "Project",
        department: "Technology",
        memberEmails: [],
        progress: 101
    }, actor), /between 1 and 50/i);
    const announcement = validateCreateInput("announcements", {
        title: "Company update",
        message: "A short update",
        department: "all"
    }, actor);
    assert.equal(announcement.data.department, "all");
    assert.equal(announcement.data.createdByEmail, actor.email);
    assert.throws(() => validateCreateInput("projects", {
        title: "Project",
        department: "Technology",
        memberEmails: ["staff@example.com"],
        deadline: "2025-02-30"
    }, actor), /valid YYYY-MM-DD/i);
});

test("staff updates cannot escalate to Super Admin or modify unapproved fields", () => {
    assert.throws(() => validateUpdateInput("staff", { accessRole: "super_admin" }), /supported staff access role/i);
    assert.throws(() => validateUpdateInput("staff", { email: "attacker@example.com" }), /supported staff profile fields/i);
    assert.equal(validateUpdateInput("staff", { active: false }).active, false);
});

test("workforce profile edits validate fields and safe external links", () => {
    const update = validateWorkforceProfileUpdate("staff", {
        name: "Team member",
        title: "Designer",
        department: "Technology",
        about: "Designs accessible experiences.",
        skills: "Figma, Research",
        portfolioUrl: "https://portfolio.example.com",
        photoUrl: "",
        phone: ""
    });

    assert.deepEqual(update.skills, ["Figma", "Research"]);
    assert.equal(update.portfolioUrl, "https://portfolio.example.com/");
    assert.equal(update.photoUrl, "");
    assert.equal(validateWorkforceProfileUpdate("staff", {
        name: "Team member",
        title: "Designer",
        department: "Creative"
    }).department, "Creative");
    assert.throws(() => validateWorkforceProfileUpdate("member", {
        name: "Member",
        title: "Designer",
        department: "Art",
        portfolioUrl: "javascript:alert(1)"
    }), /valid HTTP or HTTPS URL/i);
    assert.throws(() => validateWorkforceProfileUpdate("member", {
        name: "Member",
        title: "Designer",
        accountStatus: "approved"
    }), /unsupported fields/i);
});

test("owner profile edits sync member details to the public profile", async () => {
    const { db, records } = createProfileFirestore({
        members: [["member-uid", { name: "Old name", email: "member@example.com" }]],
        publicProfiles: [["member-uid", { name: "Old name", publishState: "public" }]]
    });
    const handlers = createFirebaseAdminHandlers(() => db, async () => {});
    let responseBody;

    await handlers.updateWorkforceProfile({
        user: { role: "super_admin", email: actor.email },
        params: { type: "member", id: "member-uid" },
        body: {
            name: "Updated name",
            title: "Illustrator",
            department: "Creative",
            about: "Updated introduction",
            experience: "3 years",
            skills: "Illustration, Branding",
            tools: "Figma",
            photoUrl: "",
            portfolioUrl: "https://portfolio.example.com",
            phone: "",
            instagramUrl: "",
            youtubeUrl: "",
            linkedinUrl: "",
            githubUrl: ""
        }
    }, {
        set() { return this; },
        json(body) { responseBody = body; }
    }, error => { throw error; });

    assert.equal(responseBody.success, true);
    assert.equal(records.members.get("member-uid").name, "Updated name");
    assert.equal(records.members.get("member-uid").professionalTitle, "Illustrator");
    assert.equal(records.publicProfiles.get("member-uid").bio, "Updated introduction");
    assert.equal(records.publicProfiles.get("member-uid").publishState, "public");
});

test("owner profile edits sync team and public profile fields without changing publication state", async () => {
    const { db, records } = createProfileFirestore({
        team: [["staff@example.com", {
            uid: "staff-uid",
            name: "Old name",
            designation: "Designer",
            department: "Technology"
        }]],
        staffDirectory: [["staff@example.com", { name: "Old name" }]],
        publicProfiles: [["staff-uid", { name: "Old name", publishState: "private" }]]
    });
    const handlers = createFirebaseAdminHandlers(() => db, async () => {});
    let responseBody;

    await handlers.updateWorkforceProfile({
        user: { role: "super_admin", email: actor.email },
        params: { type: "staff", id: "staff@example.com" },
        body: {
            name: "Updated name",
            title: "Illustrator",
            department: "Creative",
            about: "Updated introduction",
            experience: "",
            skills: "Illustration",
            tools: "",
            photoUrl: "",
            portfolioUrl: "",
            phone: "",
            instagramUrl: "https://instagram.com/artist",
            youtubeUrl: "",
            linkedinUrl: "",
            githubUrl: ""
        }
    }, {
        set() { return this; },
        json(body) { responseBody = body; }
    }, error => { throw error; });

    assert.equal(responseBody.success, true);
    assert.equal(records.team.get("staff@example.com").designation, "Illustrator");
    assert.equal(records.staffDirectory.get("staff@example.com").department, "Creative");
    assert.equal(records.publicProfiles.get("staff-uid").professionalTitle, "Illustrator");
    assert.equal(records.publicProfiles.get("staff-uid").publishState, "private");
    assert.deepEqual(records.publicProfiles.get("staff-uid").socialLinks, [
        { label: "Instagram", url: "https://instagram.com/artist" }
    ]);
});

test("deleting a team profile also hides its accepted application", async () => {
    const { db, records } = createProfileFirestore({
        team: [["staff@example.com", { uid: "staff-uid", name: "Staff member" }]],
        staffDirectory: [["staff@example.com", { email: "staff@example.com" }]],
        publicProfiles: [["staff-uid", { name: "Staff member", publishState: "public" }]],
        applications: [["accepted-app", { email: "STAFF@example.com", status: "accepted" }]]
    });
    const handlers = createFirebaseAdminHandlers(() => db, async () => {});
    let responseBody;

    await handlers.deleteWorkforceProfile({
        user: { role: "super_admin", email: actor.email },
        params: { type: "staff", id: "staff@example.com" }
    }, {
        set() { return this; },
        json(body) { responseBody = body; },
        status(code) { this.statusCode = code; return this; }
    }, error => { throw error; });

    assert.equal(responseBody.success, true);
    assert.equal(records.team.has("staff@example.com"), false);
    assert.equal(records.staffDirectory.has("staff@example.com"), false);
    assert.equal(records.publicProfiles.has("staff-uid"), false);
    assert.equal(records.applications.get("accepted-app").profileDeleted, true);
    assert.match(responseBody.message, /sign-in was not deleted/i);
});

test("deleting a network member recursively removes nested profile data", async () => {
    const { db, records } = createProfileFirestore({
        members: [["member-uid", { email: "member@example.com" }]],
        publicProfiles: [["member-uid", { publishState: "public" }]]
    });
    const handlers = createFirebaseAdminHandlers(() => db, async () => {});
    let responseBody;

    await handlers.deleteWorkforceProfile({
        user: { role: "super_admin", email: actor.email },
        params: { type: "member", id: "member-uid" }
    }, {
        set() { return this; },
        json(body) { responseBody = body; },
        status(code) { this.statusCode = code; return this; }
    }, error => { throw error; });

    assert.equal(responseBody.success, true);
    assert.equal(records.members.has("member-uid"), false);
    assert.equal(records.publicProfiles.has("member-uid"), false);
});

test("task reviews and HR approvals accept only known decisions", () => {
    assert.equal(validateUpdateInput("tasks", {
        action: "revision",
        actorEmail: actor.email,
        feedback: "Please add the requested details."
    }).status, "revision_required");
    assert.throws(() => validateUpdateInput("tasks", {
        action: "cancel",
        actorEmail: actor.email
    }), /approve, reject, or request revision/i);
    assert.equal(validateUpdateInput("leave", {
        status: "approved",
        actorEmail: actor.email
    }).status, "approved");
    assert.throws(() => validateUpdateInput("corrections", {
        status: "pending",
        actorEmail: actor.email
    }), /approved or rejected/i);
});

test("completing a project also completes its progress", () => {
    assert.equal(validateUpdateInput("projects", { status: "completed" }).progress, 100);
    assert.throws(() => validateUpdateInput("projects", {
        status: "completed",
        progress: 90
    }), /100% progress/i);
});

test("Firebase record routes reject non-Super Admins before accessing Firebase", async () => {
    const previousProjectId = process.env.FIREBASE_PROJECT_ID;
    process.env.FIREBASE_PROJECT_ID = "govindkr-dev";
    let firestoreRequested = false;
    let statusCode;
    let responseBody;
    const handlers = createFirebaseAdminHandlers(() => {
        firestoreRequested = true;
        throw new Error("Firestore must not be accessed.");
    }, async () => {});

    try {
        await handlers.list(
            { user: { role: "admin" }, params: { module: "tasks" }, query: {} },
            {
                status(code) {
                    statusCode = code;
                    return this;
                },
                json(body) {
                    responseBody = body;
                    return this;
                }
            },
            error => { throw error; }
        );
    } finally {
        if (previousProjectId === undefined) delete process.env.FIREBASE_PROJECT_ID;
        else process.env.FIREBASE_PROJECT_ID = previousProjectId;
    }

    assert.equal(statusCode, 403);
    assert.equal(responseBody.success, false);
    assert.equal(firestoreRequested, false);
});

test("Super Admin publishes and hides all active team profiles through Firebase Admin", async () => {
    const records = {
        team: new Map([
            ["staff@example.com", {
                uid: "staff-uid",
                name: "Team member",
                designation: "Designer",
                department: "Technology",
                active: true,
                phone: "+91 9876543210"
            }],
            ["inactive@example.com", {
                uid: "inactive-uid",
                name: "Former member",
                active: false
            }]
        ]),
        applications: new Map([
            ["accepted-application", {
                name: "Accepted applicant",
                email: "accepted@example.com",
                role: "Developer",
                skills: "JavaScript, React",
                status: "accepted"
            }],
            ["pending-application", {
                name: "Pending applicant",
                role: "Designer",
                status: "pending"
            }]
        ]),
        publicProfiles: new Map(),
        staffDirectory: new Map()
    };
    const makeReference = (collection, id) => ({
        collection,
        id,
        async get() {
            const data = records[collection].get(id);
            return { exists: Boolean(data), data: () => data };
        }
    });
    const db = {
        collection(name) {
            return {
                doc: id => makeReference(name, id),
                async get() {
                    return {
                        docs: [...records[name]].map(([id, data]) => ({
                            id,
                            data: () => data
                        }))
                    };
                },
                where(field, operator, value) {
                    return {
                        async get() {
                            return {
                                docs: [...records[name]]
                                    .filter(([, data]) => operator === "==" && data[field] === value)
                                    .map(([id, data]) => ({ id, data: () => data }))
                            };
                        }
                    };
                }
            };
        },
        batch() {
            const operations = [];
            return {
                set(reference, data, options) {
                    operations.push({ type: "set", reference, data, options });
                },
                update(reference, data) {
                    operations.push({ type: "update", reference, data });
                },
                async commit() {
                    operations.forEach(operation => {
                        const collection = records[operation.reference.collection];
                        const previous = collection.get(operation.reference.id);
                        if (operation.type === "update" && !previous) throw new Error("Missing record.");
                        collection.set(operation.reference.id, operation.options?.merge
                            ? { ...previous, ...operation.data }
                            : { ...(operation.type === "update" ? previous : {}), ...operation.data });
                    });
                }
            };
        }
    };
    const handlers = createFirebaseAdminHandlers(() => db, async () => {});
    let response;
    const res = {
        set() { return this; },
        json(body) { response = body; return this; },
        status(code) { this.statusCode = code; return this; }
    };
    const next = error => { if (error) throw error; };

    await handlers.setTeamWebsiteVisibility({
        user: { role: "super_admin" },
        body: { visible: true }
    }, res, next);

    assert.equal(response.success, true);
    assert.equal(response.staffCount, 1);
    assert.equal(response.applicationCount, 1);
    assert.equal(records.team.get("staff@example.com").showOnWebsite, true);
    assert.equal(records.team.get("inactive@example.com").showOnWebsite, false);
    assert.equal(records.applications.get("accepted-application").showOnWebsite, true);
    assert.equal(records.publicProfiles.get("staff-uid").publishState, "public");
    assert.equal(records.publicProfiles.get("staff-uid").phone, "");
    assert.equal(records.publicProfiles.get("accepted-application").name, "Accepted applicant");
    assert.equal(records.publicProfiles.has("inactive-uid"), false);

    await handlers.setTeamWebsiteVisibility({
        user: { role: "super_admin" },
        body: { visible: false }
    }, res, next);

    assert.equal(response.visible, false);
    assert.equal(records.team.get("staff@example.com").showOnWebsite, false);
    assert.equal(records.applications.get("accepted-application").showOnWebsite, false);
    assert.equal(records.publicProfiles.get("staff-uid").publishState, "private");
    assert.equal(records.publicProfiles.get("accepted-application").publishState, "private");

    records.applications.get("accepted-application").profileDeleted = true;
    await handlers.updateJoinApplicationStatus({
        user: { role: "super_admin" },
        params: { id: "accepted-application" },
        body: { status: "accepted" }
    }, res, next);

    assert.equal(response.status, "accepted");
    assert.equal(records.applications.get("accepted-application").showOnWebsite, true);
    assert.equal(records.applications.get("accepted-application").profileDeleted, false);
    assert.equal(records.publicProfiles.get("accepted-application").publishState, "public");
    assert.equal(records.publicProfiles.get("accepted-application").phone, "");
    assert.equal(records.team.get("accepted@example.com").active, true);
    assert.equal(records.team.get("accepted@example.com").acceptedApplicationId, "accepted-application");
    assert.equal(records.team.get("accepted@example.com").accessRole, "employee");
    assert.equal(records.staffDirectory.get("accepted@example.com").active, true);

    await handlers.updateJoinApplicationStatus({
        user: { role: "super_admin" },
        params: { id: "accepted-application" },
        body: { status: "rejected" }
    }, res, next);

    assert.equal(response.status, "rejected");
    assert.equal(records.team.get("accepted@example.com").active, false);
    assert.equal(records.staffDirectory.get("accepted@example.com").active, false);
    assert.equal(records.publicProfiles.get("accepted-application").publishState, "private");
});

test("staff profile updates do not pass review-only actor fields into profile validation", async () => {
    const previousProjectId = process.env.FIREBASE_PROJECT_ID;
    process.env.FIREBASE_PROJECT_ID = "govindkr-dev";
    const staff = { email: "staff@example.com", name: "Old name", department: "Technology", active: true };
    const reference = {
        id: "staff@example.com",
        async get() {
            return { exists: true, id: this.id, data: () => staff };
        }
    };
    const db = {
        collection(name) {
            if (name === "team") return { doc: () => reference };
            if (name === "staffDirectory") return { doc: () => ({ get: async () => ({ exists: false }) }) };
            throw new Error(`Unexpected collection: ${name}`);
        },
        batch() {
            return {
                update(target, update) { Object.assign(staff, update); },
                async commit() {}
            };
        }
    };
    const handlers = createFirebaseAdminHandlers(() => db, async () => {});
    let responseBody;

    try {
        await handlers.update({
            user: { role: "super_admin", email: actor.email, fullName: actor.fullName },
            params: { module: "staff", id: "staff@example.com" },
            body: { name: "Updated name" }
        }, {
            set() {},
            json(body) { responseBody = body; }
        }, error => { throw error; });
    } finally {
        if (previousProjectId === undefined) delete process.env.FIREBASE_PROJECT_ID;
        else process.env.FIREBASE_PROJECT_ID = previousProjectId;
    }

    assert.equal(responseBody.success, true);
    assert.equal(responseBody.record.name, "Updated name");
});

test("Super Admin provisioning assigns Co-Founder leadership to the public profile", async () => {
    const previousProjectId = process.env.FIREBASE_PROJECT_ID;
    process.env.FIREBASE_PROJECT_ID = "govindkr-dev";
    const writes = [];
    const db = {
        collection(name) {
            return { doc: id => ({ collection: name, id }) };
        },
        batch() {
            return {
                set(reference, data) { writes.push({ ...reference, data }); },
                async commit() {}
            };
        }
    };
    let createdUserInput;
    const firebaseAuth = {
        async getUserByEmail() {
            const error = new Error("User not found");
            error.code = "auth/user-not-found";
            throw error;
        },
        async createUser(input) { createdUserInput = input; return { uid: "cofounder-uid" }; },
        async setCustomUserClaims() {}
    };
    const handlers = createFirebaseAdminHandlers(() => db, async () => {}, () => firebaseAuth);
    let responseBody;

    try {
        await handlers.provisionStaff({
            user: { role: "super_admin", email: actor.email },
            body: {
                email: "cofounder@example.com",
                name: "Co-Founder",
                designation: "Product Lead",
                department: "Technology",
                leadershipRole: "co_founder"
            }
        }, {
            status() { return this; },
            json(body) { responseBody = body; }
        }, error => { throw error; });
    } finally {
        if (previousProjectId === undefined) delete process.env.FIREBASE_PROJECT_ID;
        else process.env.FIREBASE_PROJECT_ID = previousProjectId;
    }

    const publicProfile = writes.find(write => write.collection === "publicProfiles").data;
    assert.equal(responseBody.success, true);
    assert.equal(publicProfile.leadershipRole, "co_founder");
    assert.equal(publicProfile.accessRole, "employee");
    assert.equal(publicProfile.isFounder, false);
    assert.equal(publicProfile.featured, true);
    assert.equal(writes.find(write => write.collection === "team").data.leadershipRole, "co_founder");
    assert.match(createdUserInput.password, /^[A-Za-z0-9_-]{32}$/);
    assert.equal(responseBody.temporaryPassword, createdUserInput.password);
});

test("staff provisioning cannot assign the Founder role to another account", async () => {
    const previousProjectId = process.env.FIREBASE_PROJECT_ID;
    process.env.FIREBASE_PROJECT_ID = "govindkr-dev";
    let authRequested = false;
    let statusCode;
    let responseBody;
    const handlers = createFirebaseAdminHandlers(
        () => { throw new Error("Firestore must not be accessed."); },
        async () => {},
        () => { authRequested = true; }
    );

    try {
        await handlers.provisionStaff({
            user: { role: "super_admin", email: actor.email },
            body: {
                email: "someone@example.com",
                name: "Someone",
                designation: "Team Lead",
                department: "Technology",
                leadershipRole: "founder"
            }
        }, {
            status(code) { statusCode = code; return this; },
            json(body) { responseBody = body; }
        }, error => { throw error; });
    } finally {
        if (previousProjectId === undefined) delete process.env.FIREBASE_PROJECT_ID;
        else process.env.FIREBASE_PROJECT_ID = previousProjectId;
    }

    assert.equal(statusCode, 400);
    assert.equal(responseBody.success, false);
    assert.match(responseBody.message, /supported leadership role/i);
    assert.equal(authRequested, false);
});

test("staff provisioning cannot turn the primary Super Admin into an employee", async () => {
    const previousProjectId = process.env.FIREBASE_PROJECT_ID;
    process.env.FIREBASE_PROJECT_ID = "govindkr-dev";
    let authRequested = false;
    let statusCode;
    let responseBody;
    const handlers = createFirebaseAdminHandlers(
        () => { throw new Error("Firestore must not be accessed."); },
        async () => {},
        () => { authRequested = true; }
    );

    try {
        await handlers.provisionStaff({
            user: { role: "super_admin", email: actor.email },
            body: {
                email: "GOVINDSH.DEV@GMAIL.COM",
                name: "Founder",
                designation: "Founder",
                department: "Operations"
            }
        }, {
            status(code) { statusCode = code; return this; },
            json(body) { responseBody = body; }
        }, error => { throw error; });
    } finally {
        if (previousProjectId === undefined) delete process.env.FIREBASE_PROJECT_ID;
        else process.env.FIREBASE_PROJECT_ID = previousProjectId;
    }

    assert.equal(statusCode, 400);
    assert.equal(responseBody.success, false);
    assert.match(responseBody.message, /Super Admin is the Founder/i);
    assert.equal(authRequested, false);
});
