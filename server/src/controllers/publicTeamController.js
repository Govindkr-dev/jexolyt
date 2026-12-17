function text(value, limit) {
    return typeof value === "string" ? value.trim().slice(0, limit) : "";
}

function publicUrl(value) {
    const candidate = text(value, 1000);
    if (!candidate) return "";
    try {
        const url = new URL(candidate);
        return ["http:", "https:"].includes(url.protocol) ? url.href : "";
    } catch {
        return "";
    }
}

function normalizeEmail(value) {
    const email = text(value, 320).toLowerCase();
    return email.includes("@") ? email : "";
}

function firstEmail(...values) {
    for (const value of values) {
        const email = normalizeEmail(value);
        if (email) return email;
    }
    return "";
}

function toPublicProfile(uid, profile, staff = {}) {
    const hasPublicProfile = Boolean(profile);
    const showDepartment = hasPublicProfile
        ? profile.showDepartment !== false
        : Boolean(text(staff.department, 100));
    const showExperience = hasPublicProfile
        ? profile.showExperience !== false
        : Boolean(text(staff.experience, 100));
    const leadershipRole = profile?.leadershipRole || staff.leadershipRole;
    const safeLeadershipRole = ["founder", "co_founder", "member"].includes(leadershipRole)
        ? leadershipRole
        : undefined;
    const departmentHead = profile?.accessRole === "department_head"
        || staff.accessRole === "department_head";

    return {
        uid,
        canOpenProfile: hasPublicProfile,
        name: text(profile?.name || staff.name, 100) || "ROTEEK Team Member",
        professionalTitle: text(profile?.professionalTitle || staff.designation || staff.role, 100) || "Team Member",
        bio: text(profile?.bio || staff.about, 1000),
        primaryCategory: text(profile?.primaryCategory, 100) || "other-professional",
        profileImageUrl: hasPublicProfile && profile.showPhoto === false
            ? ""
            : publicUrl(profile?.profileImageUrl),
        portfolioUrl: publicUrl(profile?.portfolioUrl || staff.portfolioUrl),
        department: showDepartment ? text(profile?.department || staff.department, 100) : "",
        showDepartment,
        experience: showExperience ? text(profile?.experience || staff.experience, 100) : "",
        showExperience,
        featured: profile?.featured === true || staff.featured === true,
        ...(safeLeadershipRole ? { leadershipRole: safeLeadershipRole } : {}),
        ...(profile?.isFounder === true || staff.isFounder === true ? { isFounder: true } : {}),
        ...(departmentHead ? { accessRole: "department_head" } : {})
    };
}

function toAcceptedApplicationProfile(id, application) {
    const skills = typeof application.skills === "string"
        ? application.skills.split(/[,\n]/).map(skill => text(skill, 100)).filter(Boolean).slice(0, 40)
        : [];
    return {
        uid: id,
        canOpenProfile: false,
        name: text(application.name, 100) || "ROTEEK Team Member",
        professionalTitle: text(application.role, 100) || "Network Professional",
        bio: "",
        primaryCategory: "other-professional",
        profileImageUrl: "",
        portfolioUrl: publicUrl(application.portfolio),
        department: "",
        showDepartment: false,
        experience: "",
        showExperience: false,
        featured: false,
        skills
    };
}

function buildTeamWebsiteProfile(uid, staff = {}, profile = {}, application = {}) {
    const department = text(profile.department || staff.department, 100);
    const experience = text(profile.experience || staff.experience, 100);
    const rawSkills = Array.isArray(profile.skills) && profile.skills.length
        ? profile.skills
        : Array.isArray(staff.skills) && staff.skills.length
            ? staff.skills
            : typeof application.skills === "string"
                ? application.skills.split(/[,\n]/)
                : [];
    const skills = rawSkills
        .map(skill => text(skill, 100))
        .filter(Boolean)
        .slice(0, 40);
    const profileImageUrl = publicUrl(profile.profileImageUrl || staff.photoUrl);
    const existingSocialLinks = Array.isArray(profile.socialLinks) ? profile.socialLinks : [];
    const socialLinks = existingSocialLinks
        .map(link => ({ label: text(link?.label, 50), url: publicUrl(link?.url) }))
        .filter(link => link.label && link.url);
    if (!socialLinks.length) {
        [
            ["Instagram", staff.instagramUrl],
            ["YouTube", staff.youtubeUrl],
            ["LinkedIn", staff.linkedinUrl],
            ["GitHub", staff.githubUrl]
        ].forEach(([label, url]) => {
            const safeLink = publicUrl(url);
            if (safeLink) socialLinks.push({ label, url: safeLink });
        });
    }
    const leadershipRole = ["founder", "co_founder", "member"].includes(profile.leadershipRole)
        ? profile.leadershipRole
        : ["founder", "co_founder", "member"].includes(staff.leadershipRole)
            ? staff.leadershipRole
            : undefined;
    const categoryByDepartment = {
        Technology: "software-developer",
        "Video Editing & Design": "video-editor",
        "Digital Marketing": "digital-marketer",
        Operations: "other-professional",
        "Website Maintenance": "software-developer"
    };

    return {
        uid,
        username: text(profile.username, 30) || uid.toLowerCase().replace(/[^a-z0-9._-]/g, "-").slice(0, 30),
        name: text(profile.name || staff.name || application.name, 100) || "ROTEEK Team Member",
        professionalTitle: text(profile.professionalTitle || staff.designation || staff.role || application.role, 100) || "Team Member",
        bio: text(profile.bio || staff.about, 2000),
        primaryCategory: text(profile.primaryCategory, 100) || categoryByDepartment[department] || "other-professional",
        department,
        experience,
        skills,
        socialLinks: socialLinks.slice(0, 12),
        portfolioUrl: publicUrl(profile.portfolioUrl || staff.portfolioUrl || application.portfolio),
        personalEmail: "",
        showPersonalEmail: false,
        showDepartment: Boolean(department),
        showExperience: Boolean(experience),
        instagramId: text(profile.instagramId || staff.instagramId, 100),
        instagramFollowers: text(profile.instagramFollowers || staff.instagramFollowers, 50),
        youtubeName: text(profile.youtubeName || staff.youtubeName, 100),
        youtubeUrl: publicUrl(profile.youtubeUrl || staff.youtubeUrl),
        youtubeSubscribers: text(profile.youtubeSubscribers || staff.youtubeSubscribers, 50),
        linkedinUrl: publicUrl(profile.linkedinUrl || staff.linkedinUrl),
        githubUrl: publicUrl(profile.githubUrl || staff.githubUrl),
        tools: (Array.isArray(profile.tools) && profile.tools.length ? profile.tools : staff.tools || [])
            .map(tool => text(tool, 100))
            .filter(Boolean)
            .slice(0, 40),
        profileType: text(profile.profileType || staff.profileType, 50) || "general",
        profileImageUrl,
        isPublic: true,
        showSkills: skills.length > 0,
        showSocialLinks: socialLinks.length > 0,
        showProjects: profile.showProjects === true,
        showPhoto: Boolean(profileImageUrl),
        education: [],
        certifications: [],
        showEducation: false,
        showCertifications: false,
        featured: profile.featured === true || staff.featured === true || leadershipRole === "co_founder",
        publishState: "public",
        ...(leadershipRole ? { leadershipRole } : {}),
        isFounder: profile.isFounder === true || staff.isFounder === true || leadershipRole === "founder",
        phone: "",
        showPhone: false
    };
}

function buildPublicTeam(teamDocs, profileDocs, applicationDocs = [], memberDocs = []) {
    const publicProfiles = profileDocs
        .map(document => ({ ...document.data(), uid: document.id }))
        .filter(profile => profile.publishState === "public");
    const profilesByUid = new Map(publicProfiles.map(profile => [profile.uid, profile]));
    const memberEmailsByUid = new Map(memberDocs
        .map(document => [document.id, firstEmail(document.data()?.email)])
        .filter(([, email]) => email));
    const profilesByEmail = new Map();
    const profileUidsByEmail = new Map();
    publicProfiles.forEach(profile => {
        const email = firstEmail(profile.email, profile.personalEmail, memberEmailsByUid.get(profile.uid));
        if (!email) return;
        if (!profilesByEmail.has(email)) profilesByEmail.set(email, profile);
        const profileUids = profileUidsByEmail.get(email) || [];
        profileUids.push(profile.uid);
        profileUidsByEmail.set(email, profileUids);
    });
    const teamUids = new Set(teamDocs
        .map(document => document.data()?.uid)
        .filter(uid => typeof uid === "string" && uid));
    const teamEmails = new Set(teamDocs.map(document => {
        const staff = document.data() || {};
        return firstEmail(staff.email, document.id);
    }).filter(Boolean));
    const activeTeamUids = new Set();
    const seenEmails = new Set();
    const seenUids = new Set();
    const members = [];

    teamDocs.forEach(document => {
        const staff = document.data() || {};
        if (staff.active === false) return;

        const uid = typeof staff.uid === "string" ? staff.uid : "";
        const email = firstEmail(staff.email, document.id);
        if ((email && seenEmails.has(email)) || (uid && seenUids.has(uid))) return;
        const profile = profilesByUid.get(uid) || profilesByEmail.get(email);
        const profileUid = profile?.uid || uid;
        if (uid) activeTeamUids.add(uid);
        if (email) {
            seenEmails.add(email);
            (profileUidsByEmail.get(email) || []).forEach(profileUidForEmail => seenUids.add(profileUidForEmail));
        }
        if (uid) seenUids.add(uid);
        if (profileUid) seenUids.add(profileUid);
        members.push(toPublicProfile(profileUid, profile, staff));
    });

    applicationDocs.forEach(document => {
        const application = document.data() || {};
        const email = firstEmail(application.email);
        if (application.status !== "accepted"
            || application.profileDeleted === true
            || (email && (teamEmails.has(email) || seenEmails.has(email)))
            || teamUids.has(document.id)
            || activeTeamUids.has(document.id)
            || profilesByUid.has(document.id)
            || seenUids.has(document.id)) return;
        members.push(toAcceptedApplicationProfile(document.id, application));
        if (email) seenEmails.add(email);
        seenUids.add(document.id);
    });

    publicProfiles.forEach(profile => {
        const email = firstEmail(profile.email, profile.personalEmail, memberEmailsByUid.get(profile.uid));
        if (teamUids.has(profile.uid)
            || activeTeamUids.has(profile.uid)
            || seenUids.has(profile.uid)
            || (email && seenEmails.has(email))) return;
        members.push(toPublicProfile(profile.uid, profile));
        if (email) seenEmails.add(email);
        seenUids.add(profile.uid);
    });

    return members;
}

function createPublicTeamHandler(getFirestore) {
    return async (req, res, next) => {
        try {
            const db = getFirestore();
            const [teamSnapshot, profileSnapshot, applicationSnapshot, memberSnapshot] = await Promise.all([
                db.collection("team").get(),
                db.collection("publicProfiles").where("publishState", "==", "public").get(),
                db.collection("applications").where("status", "==", "accepted").get(),
                db.collection("members").get()
            ]);
            return res.json({
                success: true,
                team: buildPublicTeam(
                    teamSnapshot.docs,
                    profileSnapshot.docs,
                    applicationSnapshot.docs,
                    memberSnapshot.docs
                )
            });
        } catch (error) {
            return next(error);
        }
    };
}

module.exports = { buildPublicTeam, buildTeamWebsiteProfile, createPublicTeamHandler };
