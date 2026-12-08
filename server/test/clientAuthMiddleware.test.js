const test = require("node:test");
const assert = require("node:assert/strict");
const { createClientAuthMiddleware } = require("../src/middleware/clientAuthMiddleware");

function createResponse() {
    return {
        statusCode: null,
        body: null,
        status(code) {
            this.statusCode = code;
            return this;
        },
        json(body) {
            this.body = body;
            return this;
        }
    };
}

function createRequest(authorization) {
    return {
        get(name) {
            return name.toLowerCase() === "authorization" ? authorization : undefined;
        }
    };
}

test("client authentication requires a Firebase bearer token", async () => {
    const requireClient = createClientAuthMiddleware({
        verifyIdToken: async () => { throw new Error("should not verify without a token"); },
        getClientProfile: async () => null
    });
    const response = createResponse();

    await requireClient(createRequest(undefined), response, () => assert.fail("next should not be called"));

    assert.equal(response.statusCode, 401);
});

test("client authentication verifies token revocation and loads only the matching profile", async () => {
    let verificationArgument;
    let profileUid;
    const requireClient = createClientAuthMiddleware({
        verifyIdToken: async (token, checkRevoked) => {
            verificationArgument = { token, checkRevoked };
            return { uid: "client-123", email: "Client@Example.com", email_verified: true, firebase: { sign_in_provider: "password" } };
        },
        getClientProfile: async uid => {
            profileUid = uid;
            return { uid, email: "client@example.com", name: " Client Name " };
        }
    });
    const request = createRequest("Bearer signed-firebase-token");
    const response = createResponse();
    let nextCalled = false;

    await requireClient(request, response, () => { nextCalled = true; });

    assert.deepEqual(verificationArgument, { token: "signed-firebase-token", checkRevoked: true });
    assert.equal(profileUid, "client-123");
    assert.deepEqual(request.client, { uid: "client-123", email: "client@example.com", name: "Client Name" });
    assert.equal(Object.isFrozen(request.client), true);
    assert.equal(nextCalled, true);
    assert.equal(response.statusCode, null);
});

test("client authentication rejects anonymous, revoked, and non-client identities", async () => {
    for (const identity of [
        { uid: "anonymous", email: "anon@example.com", email_verified: true, firebase: { sign_in_provider: "anonymous" } },
        { uid: "missing-profile", email: "client@example.com", email_verified: true, firebase: { sign_in_provider: "password" } }
    ]) {
        const requireClient = createClientAuthMiddleware({
            verifyIdToken: async () => identity,
            getClientProfile: async uid => uid === "missing-profile"
                ? { uid, email: "someone-else@example.com", name: "Client" }
                : null
        });
        const response = createResponse();

        await requireClient(createRequest("Bearer valid-token"), response, () => assert.fail("next should not be called"));

        assert.equal(response.statusCode, identity.firebase.sign_in_provider === "anonymous" ? 401 : 403);
    }

    const revoked = createClientAuthMiddleware({
        verifyIdToken: async () => { throw Object.assign(new Error("revoked"), { code: "auth/id-token-revoked" }); },
        getClientProfile: async () => null
    });
    const response = createResponse();

    await revoked(createRequest("Bearer revoked-token"), response, () => assert.fail("next should not be called"));

    assert.equal(response.statusCode, 401);
});

test("client authentication requires a verified email", async () => {
    let profileLookedUp = false;
    const requireClient = createClientAuthMiddleware({
        verifyIdToken: async () => ({
            uid: "client-123",
            email: "client@example.com",
            email_verified: false,
            firebase: { sign_in_provider: "password" }
        }),
        getClientProfile: async () => {
            profileLookedUp = true;
            return { uid: "client-123", email: "client@example.com" };
        }
    });
    const response = createResponse();

    await requireClient(createRequest("Bearer unverified-token"), response, () => assert.fail("next should not be called"));

    assert.equal(response.statusCode, 403);
    assert.match(response.body.message, /verify your email/i);
    assert.equal(profileLookedUp, false);
});

test("client authentication forwards infrastructure errors to Express", async () => {
    const infrastructureError = new Error("Firestore unavailable");
    const requireClient = createClientAuthMiddleware({
        verifyIdToken: async () => ({ uid: "client-123", email: "client@example.com", email_verified: true }),
        getClientProfile: async () => { throw infrastructureError; }
    });
    let forwardedError;

    await requireClient(createRequest("Bearer valid-token"), createResponse(), error => {
        forwardedError = error;
    });

    assert.equal(forwardedError, infrastructureError);
});
