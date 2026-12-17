const test = require("node:test");
const assert = require("node:assert/strict");
const {
    buildPublicTeam,
    buildTeamWebsiteProfile,
    createPublicTeamHandler
} = require("../src/controllers/publicTeamController");

function document(id, data) {
    return { id, data: () => data };
}

test("admin publishing creates a safe public profile from staff records", () => {
    const profile = buildTeamWebsiteProfile("staff-uid", {
        name: "Team member",
        designation: "Designer",
        department: "Video Editing & Design",
        phone: "+91 9876543210",
        address: "Private address",
        skills: ["Figma"],
        photoUrl: "https://images.example.com/team.png"
    });

    assert.equal(profile.name, "Team member");
    assert.equal(profile.professionalTitle, "Designer");
    assert.equal(profile.publishState, "public");
    assert.equal(profile.personalEmail, "");
    assert.equal(profile.phone, "");
    assert.equal(profile.primaryCategory, "video-editor");
    assert.equal("address" in profile, false);
    assert.equal("accessRole" in profile, false);
});

test("public team includes every active staff record and excludes inactive staff", () => {
    const team = buildPublicTeam([
        document("active@example.com", {
            uid: "active-uid",
            name: "Active teammate",
            designation: "Designer",
            department: "Creativity",
            email: "private@example.com",
            phone: "+91 9876543210"
        }),
        document("inactive@example.com", {
            uid: "inactive-uid",
            name: "Inactive teammate",
            active: false
        })
    ], []);

    assert.equal(team.length, 1);
    assert.equal(team[0].name, "Active teammate");
    assert.equal(team[0].professionalTitle, "Designer");
    assert.equal(team[0].uid, "active-uid");
    assert.equal(team[0].canOpenProfile, false);
    assert.equal("email" in team[0], false);
    assert.equal("phone" in team[0], false);
});

test("public team shows active staff and accepted applicants without individual visibility approval", () => {
    const team = buildPublicTeam([
        document("visible@example.com", { uid: "visible", name: "Visible", active: true }),
        document("hidden@example.com", { uid: "hidden", name: "Hidden", active: true, showOnWebsite: false })
    ], [], [
        document("visible-app", { name: "Accepted", status: "accepted" }),
        document("hidden-app", { name: "Hidden accepted", status: "accepted", showOnWebsite: false }),
        document("inactive-app", { name: "Not yet accepted", status: "pending" })
    ]);

    assert.deepEqual(team.map(member => member.name), ["Visible", "Hidden", "Accepted", "Hidden accepted"]);
});

test("public team prefers published profile details and only returns safe public fields", () => {
    const team = buildPublicTeam([
        document("staff@example.com", {
            uid: "staff-uid",
            name: "Staff name",
            designation: "Developer",
            department: "Technology",
            accessRole: "admin",
            phone: "+91 9876543210"
        })
    ], [
        document("staff-uid", {
            name: "Public name",
            professionalTitle: "Frontend Developer",
            bio: "Builds public-facing web experiences.",
            primaryCategory: "software-developer",
            profileImageUrl: "https://images.example.com/staff.png",
            showPhoto: true,
            showDepartment: false,
            showExperience: false,
            publishState: "public",
            personalEmail: "private@example.com"
        })
    ]);

    assert.equal(team.length, 1);
    assert.deepEqual(team[0], {
        uid: "staff-uid",
        canOpenProfile: true,
        name: "Public name",
        professionalTitle: "Frontend Developer",
        bio: "Builds public-facing web experiences.",
        primaryCategory: "software-developer",
        profileImageUrl: "https://images.example.com/staff.png",
        portfolioUrl: "",
        department: "",
        showDepartment: false,
        experience: "",
        showExperience: false,
        featured: false
    });
});

test("public team includes opted-in Network Member profiles without contact details", () => {
    const team = buildPublicTeam([], [
        document("network-member-uid", {
            name: "Network member",
            professionalTitle: "Graphic Designer",
            primaryCategory: "graphic-designer",
            publishState: "public",
            personalEmail: "private@example.com",
            phone: "+91 9876543210"
        })
    ]);

    assert.equal(team.length, 1);
    assert.equal(team[0].name, "Network member");
    assert.equal(team[0].professionalTitle, "Graphic Designer");
    assert.equal(team[0].canOpenProfile, true);
    assert.equal("email" in team[0], false);
    assert.equal("personalEmail" in team[0], false);
    assert.equal("phone" in team[0], false);
});

test("public team deduplicates staff and public member records by normalized email", () => {
    const team = buildPublicTeam([
        document("staff@example.com", {
            uid: "member-uid",
            name: "Staff account",
            email: "not-an-email",
            active: true
        }),
        document("duplicate-staff-record", {
            uid: "another-staff-uid",
            name: "Duplicate staff account",
            email: "staff@example.com",
            active: true
        })
    ], [
        document("member-uid", {
            name: "Public member profile",
            professionalTitle: "Designer",
            email: "invalid-profile-email",
            publishState: "public"
        }),
        document("legacy-member-uid", {
            name: "Duplicate public member profile",
            professionalTitle: "Designer",
            publishState: "public"
        })
    ], [], [
        document("member-uid", { email: " STAFF@example.com " }),
        document("legacy-member-uid", { email: "staff@example.com" })
    ]);

    assert.equal(team.length, 1);
    assert.equal(team[0].uid, "member-uid");
    assert.equal(team[0].name, "Public member profile");
    assert.equal(team[0].canOpenProfile, true);
    assert.equal("email" in team[0], false);
});

test("accepted Join Us applications appear without exposing applicant contact details", () => {
    const team = buildPublicTeam([], [], [
        document("accepted-application", {
            name: "Accepted applicant",
            email: "private@example.com",
            role: "UI/UX Designer",
            skills: "Figma, Research",
            portfolio: "https://portfolio.example.com",
            why: "Private application notes",
            status: "accepted"
        }),
        document("pending-application", {
            name: "Pending applicant",
            role: "Developer",
            status: "pending"
        })
    ]);

    assert.equal(team.length, 1);
    assert.equal(team[0].name, "Accepted applicant");
    assert.equal(team[0].professionalTitle, "UI/UX Designer");
    assert.equal(team[0].canOpenProfile, false);
    assert.equal(team[0].portfolioUrl, "https://portfolio.example.com/");
    assert.equal("email" in team[0], false);
    assert.equal("why" in team[0], false);
});

test("deleted application profiles are excluded from the public team", () => {
    const team = buildPublicTeam([], [], [
        document("removed-application", {
            name: "Removed applicant",
            email: "removed@example.com",
            status: "accepted",
            profileDeleted: true
        })
    ]);

    assert.deepEqual(team, []);
});

test("accepted applications already represented by a team record are not duplicated", () => {
    const team = buildPublicTeam([
        document("accepted@example.com", {
            uid: "accepted-application",
            email: "accepted@example.com",
            name: "Accepted applicant",
            designation: "Designer",
            active: true
        })
    ], [
        document("accepted-application", {
            name: "Accepted applicant",
            professionalTitle: "Designer",
            publishState: "public"
        })
    ], [
        document("accepted-application", {
            name: "Accepted applicant",
            email: "accepted@example.com",
            status: "accepted"
        })
    ]);

    assert.equal(team.length, 1);
    assert.equal(team[0].name, "Accepted applicant");
});

test("public team endpoint queries active staff and published profiles", async () => {
    const calls = [];
    const teamDocs = [document("staff@example.com", { name: "Staff", active: true })];
    const profileDocs = [];
    const applicationDocs = [];
    const memberDocs = [];
    const db = {
        collection(name) {
            calls.push(name);
            return {
                where(field, operation, value) {
                    calls.push([field, operation, value]);
                    return this;
                },
                async get() {
                    const docsByCollection = {
                        team: teamDocs,
                        publicProfiles: profileDocs,
                        applications: applicationDocs,
                        members: memberDocs
                    };
                    return { docs: docsByCollection[name] };
                }
            };
        }
    };
    const handler = createPublicTeamHandler(() => db);
    const response = {
        body: null,
        json(body) {
            this.body = body;
            return this;
        }
    };

    await handler({}, response, error => { throw error; });

    assert.deepEqual(calls, [
        "team",
        "publicProfiles",
        ["publishState", "==", "public"],
        "applications",
        ["status", "==", "accepted"],
        "members"
    ]);
    assert.equal(response.body.team[0].name, "Staff");
});
