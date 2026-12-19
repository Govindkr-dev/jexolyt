const test = require("node:test");
const assert = require("node:assert/strict");
const { createStaffProfileImageHandlers } = require("../src/controllers/staffProfileImageController");

const PNG = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 0]);

function createResponse() {
    return {
        statusCode: 200,
        body: null,
        headers: {},
        status(code) {
            this.statusCode = code;
            return this;
        },
        json(body) {
            this.body = body;
            return this;
        },
        set(headers) {
            Object.assign(this.headers, headers);
            return this;
        },
        send(body) {
            this.body = body;
            return this;
        },
        end() {
            this.ended = true;
            return this;
        }
    };
}

function createHandlers({
    claims = { uid: "staff-uid", email: "staff@example.com", email_verified: true },
    profile = { uid: "staff-uid", active: true },
    publicProfiles = new Map()
} = {}) {
    const images = new Map();
    const db = {
        collection(name) {
            if (name === "team") {
                return {
                    doc: email => ({
                        get: async () => ({
                            exists: email === "staff@example.com" && Boolean(profile),
                            data: () => profile
                        })
                    })
                };
            }
            if (name === "teamProfileImages") {
                return {
                    doc: id => ({
                        get: async () => ({
                            exists: images.has(id),
                            data: () => images.get(id)
                        }),
                        set: async data => images.set(id, data),
                        delete: async () => images.delete(id)
                    })
                };
            }
            if (name === "publicProfiles") {
                return {
                    doc: uid => ({
                        get: async () => ({
                            exists: publicProfiles.has(uid),
                            data: () => publicProfiles.get(uid)
                        })
                    })
                };
            }
            throw new Error(`Unexpected Firestore collection: ${name}`);
        }
    };
    const handlers = createStaffProfileImageHandlers({
        verifyIdToken: async (token, checkRevoked) => {
            assert.equal(token, "valid-token");
            assert.equal(checkRevoked, true);
            return claims;
        },
        getFirestore: () => db
    });
    return { handlers, images, publicProfiles };
}

function request(body, contentType = "image/png", params = {}) {
    return {
        headers: {
            authorization: "Bearer valid-token",
            "content-type": contentType
        },
        body,
        params
    };
}

test("active staff can upload a small image to their own Firestore document", async () => {
    const { handlers, images } = createHandlers();
    const res = createResponse();
    await handlers.upload(request(PNG), res, error => { throw error; });

    assert.equal(res.statusCode, 201);
    assert.equal(res.body.success, true);
    assert.match(res.body.key, /^team-profiles\/staff-uid\/[\da-f-]{36}\.png$/i);
    assert.equal(res.body.url, `/api/staff/profile-images/staff-uid/${res.body.key.split("/").pop()}`);
    const imageId = res.body.key.split("/").pop().split(".")[0];
    assert.equal(images.get(imageId).uid, "staff-uid");
    assert.equal(images.get(imageId).contentType, "image/png");
    assert.deepEqual(Buffer.from(images.get(imageId).imageBase64, "base64"), PNG);
});

test("the configured Founder can upload without a team document", async () => {
    const { handlers, images } = createHandlers({
        claims: { uid: "founder-uid", email: "GOVINDSH.DEV@GMAIL.COM", email_verified: false },
        profile: null
    });
    const res = createResponse();
    const webp = Buffer.from("RIFFxxxxWEBPdata");
    await handlers.upload(request(webp, "image/webp"), res, error => { throw error; });

    assert.equal(res.statusCode, 201);
    assert.match(res.body.key, /^team-profiles\/founder-uid\/[\da-f-]{36}\.webp$/i);
    const imageId = res.body.key.split("/").pop().split(".")[0];
    assert.equal(images.get(imageId).uid, "founder-uid");
});

test("the configured Founder can upload for a target team profile", async () => {
    const { handlers, images } = createHandlers({
        claims: { uid: "founder-uid", email: "govindsh.dev@gmail.com", email_verified: false },
        profile: null
    });
    const res = createResponse();
    const req = request(PNG);
    req.headers["x-profile-uid"] = "staff-target-uid";
    await handlers.upload(req, res, error => { throw error; });

    assert.equal(res.statusCode, 201);
    assert.match(res.body.key, /^team-profiles\/staff-target-uid\/[\da-f-]{36}\.png$/i);
    assert.equal(res.body.url, `/api/staff/profile-images/staff-target-uid/${res.body.key.split("/").pop()}`);
    const imageId = res.body.key.split("/").pop().split(".")[0];
    assert.equal(images.get(imageId).uid, "staff-target-uid");
});

test("unverified non-Founder accounts cannot upload", async () => {
    const { handlers, images } = createHandlers({
        claims: { uid: "staff-uid", email: "staff@example.com", email_verified: false }
    });
    const res = createResponse();
    await handlers.upload(request(PNG), res, error => { throw error; });

    assert.equal(res.statusCode, 403);
    assert.equal(images.size, 0);
});

test("inactive and mismatched staff identities cannot upload", async () => {
    for (const profile of [
        { uid: "staff-uid", active: false },
        { uid: "another-uid", active: true }
    ]) {
        const { handlers, images } = createHandlers({ profile });
        const res = createResponse();
        await handlers.upload(request(PNG), res, error => { throw error; });

        assert.equal(res.statusCode, 403);
        assert.equal(images.size, 0);
    }
});

test("uploads reject unsupported types, malformed images, empty bodies, and images over 96 KB", async () => {
    const { handlers, images } = createHandlers();
    const unsupported = createResponse();
    await handlers.upload(request(Buffer.from("file"), "image/gif"), unsupported, error => { throw error; });
    assert.equal(unsupported.statusCode, 415);

    const malformed = createResponse();
    await handlers.upload(request(Buffer.from("not png")), malformed, error => { throw error; });
    assert.equal(malformed.statusCode, 400);

    const empty = createResponse();
    await handlers.upload(request(Buffer.alloc(0)), empty, error => { throw error; });
    assert.equal(empty.statusCode, 400);

    const withinLimit = Buffer.alloc(96 * 1024);
    PNG.copy(withinLimit);
    const allowed = createResponse();
    await handlers.upload(request(withinLimit), allowed, error => { throw error; });
    assert.equal(allowed.statusCode, 201);

    const tooLarge = createResponse();
    await handlers.upload(request(Buffer.alloc(96 * 1024 + 1)), tooLarge, error => { throw error; });
    assert.equal(tooLarge.statusCode, 413);
    assert.equal(images.size, 1);
});

test("public image reads require the matching published profile and permit cross-origin rendering", async () => {
    const { handlers, images, publicProfiles } = createHandlers();
    const upload = createResponse();
    await handlers.upload(request(PNG), upload, error => { throw error; });
    const fileName = upload.body.key.split("/").pop();
    const imageId = fileName.split(".")[0];
    publicProfiles.set("staff-uid", {
        isPublic: true,
        showPhoto: true,
        profileImageUrl: `https://roteek.onrender.com${upload.body.url}`
    });

    const res = createResponse();
    await handlers.read({ params: { uid: "staff-uid", fileName } }, res, error => { throw error; });

    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.body, PNG);
    assert.equal(images.has(imageId), true);
    assert.equal(res.headers["Content-Type"], "image/png");
    assert.equal(res.headers["Cross-Origin-Resource-Policy"], "cross-origin");
    assert.match(res.headers["Cache-Control"], /immutable/);
});

test("private, hidden, and stale profile images are not served", async () => {
    const { handlers, publicProfiles } = createHandlers();
    const upload = createResponse();
    await handlers.upload(request(PNG), upload, error => { throw error; });
    const fileName = upload.body.key.split("/").pop();

    for (const profile of [
        { isPublic: false, showPhoto: true, profileImageUrl: `https://roteek.onrender.com${upload.body.url}` },
        { isPublic: true, showPhoto: false, profileImageUrl: `https://roteek.onrender.com${upload.body.url}` },
        { isPublic: true, showPhoto: true, profileImageUrl: "https://old.example.com/profile.jpg" }
    ]) {
        publicProfiles.set("staff-uid", profile);
        const res = createResponse();
        await handlers.read({ params: { uid: "staff-uid", fileName } }, res, error => { throw error; });
        assert.equal(res.statusCode, 404);
    }
});

test("image cleanup cannot remove another staff member's Firestore document", async () => {
    const { handlers, images } = createHandlers();
    const uploaded = createResponse();
    await handlers.upload(request(PNG), uploaded, error => { throw error; });
    const imageId = uploaded.body.key.split("/").pop().split(".")[0];
    const forbidden = createResponse();
    await handlers.remove({
        headers: { authorization: "Bearer valid-token" },
        body: { key: `team-profiles/other-uid/${imageId}.png` }
    }, forbidden, error => { throw error; });
    assert.equal(forbidden.statusCode, 400);
    assert.equal(images.has(imageId), true);

    const allowed = createResponse();
    await handlers.remove({
        headers: { authorization: "Bearer valid-token" },
        body: { key: `team-profiles/staff-uid/${imageId}.png` }
    }, allowed, error => { throw error; });
    assert.equal(allowed.statusCode, 200);
    assert.equal(allowed.body.success, true);
    assert.equal(images.has(imageId), false);
});
