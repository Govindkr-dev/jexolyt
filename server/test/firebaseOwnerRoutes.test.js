const test = require("node:test");
const assert = require("node:assert/strict");
const { app } = require("../server");

test("Firebase owner actions reach Firebase-token auth before admin-session middleware", async t => {
    const server = app.listen(0, "127.0.0.1");
    t.after(async () => {
        await new Promise((resolve, reject) => {
            server.close(error => error ? reject(error) : resolve());
        });
    });
    await new Promise(resolve => server.once("listening", resolve));
    const origin = `http://127.0.0.1:${server.address().port}`;
    const requests = [
        ["POST", "/api/admin/firebase/staff/provision"],
        ["PATCH", "/api/admin/firebase/applications/test-id/status"],
        ["PATCH", "/api/admin/firebase/profiles/staff/staff@example.com"],
        ["DELETE", "/api/admin/firebase/profiles/member/test-uid"]
    ];

    for (const [method, path] of requests) {
        const response = await fetch(`${origin}${path}`, {
            method,
            headers: {
                Origin: "https://jexolyt.web.app",
                "Content-Type": "application/json"
            },
            body: method === "DELETE" ? undefined : "{}"
        });
        const body = await response.json();
        assert.equal(response.status, 401, `${method} ${path} should require Firebase authentication`);
        assert.match(body.message, /Firebase authentication is required/i);
        assert.equal(response.headers.get("access-control-allow-origin"), "https://jexolyt.web.app");
    }
});
