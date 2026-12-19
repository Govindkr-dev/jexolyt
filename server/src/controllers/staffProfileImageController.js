const { randomUUID } = require("node:crypto");
const OWNER_EMAIL = "govindsh.dev@gmail.com";
const MAX_IMAGE_SIZE = 96 * 1024;
const IMAGE_TYPES = new Map([
    ["image/jpeg", "jpg"],
    ["image/png", "png"],
    ["image/webp", "webp"]
]);

function hasImageSignature(buffer, contentType) {
    if (contentType === "image/jpeg") {
        return buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    }
    if (contentType === "image/png") {
        return buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    }
    return contentType === "image/webp"
        && buffer.length >= 12
        && buffer.toString("ascii", 0, 4) === "RIFF"
        && buffer.toString("ascii", 8, 12) === "WEBP";
}

function createStaffProfileImageHandlers({ verifyIdToken, getFirestore }) {
    async function authorize(req, res, next) {
        const authorization = req.headers?.authorization || "";
        const token = authorization.match(/^Bearer\s+(.+)$/i)?.[1];
        if (!token) {
            res.status(401).json({ success: false, message: "Sign in before uploading a profile picture." });
            return null;
        }

        let claims;
        try {
            claims = await verifyIdToken(token, true);
        } catch (error) {
            if (/^auth\/(argument-error|id-token-expired|id-token-revoked|invalid-id-token|user-disabled)$/.test(error?.code || "")) {
                res.status(401).json({ success: false, message: "Your Firebase session is invalid or expired." });
                return null;
            }
            next(error);
            return null;
        }

        const email = typeof claims?.email === "string" ? claims.email.trim().toLowerCase() : "";
        if (!claims?.uid || !email) {
            res.status(403).json({ success: false, message: "A verified Firebase account is required to upload a profile picture." });
            return null;
        }
        if (email === OWNER_EMAIL) return { uid: claims.uid, email };
        if (claims.email_verified !== true) {
            res.status(403).json({ success: false, message: "A verified Firebase account is required to upload a profile picture." });
            return null;
        }

        try {
            const profileSnapshot = await getFirestore().collection("team").doc(email).get();
            const profile = profileSnapshot.exists ? profileSnapshot.data() : null;
            if (!profile || profile.active === false || profile.uid && profile.uid !== claims.uid) {
                res.status(403).json({ success: false, message: "Only active ROTEEK staff can upload a profile picture." });
                return null;
            }
            return { uid: claims.uid, email };
        } catch (error) {
            next(error);
            return null;
        }
    }

    async function upload(req, res, next) {
        const identity = await authorize(req, res, next);
        if (!identity) return;
        const requestedUid = typeof req.headers["x-profile-uid"] === "string"
            ? req.headers["x-profile-uid"].trim()
            : "";
        const targetUid = identity.email === OWNER_EMAIL && /^[A-Za-z0-9_-]{1,128}$/.test(requestedUid)
            ? requestedUid
            : identity.uid;

        const contentType = String(req.headers["content-type"] || "").split(";")[0].trim().toLowerCase();
        const extension = IMAGE_TYPES.get(contentType);
        if (!extension) {
            res.status(415).json({ success: false, message: "Profile pictures must be JPG, PNG, or WebP." });
            return;
        }
        if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
            res.status(400).json({ success: false, message: "Choose a non-empty profile picture." });
            return;
        }
        if (req.body.length > MAX_IMAGE_SIZE) {
            res.status(413).json({ success: false, message: "The compressed profile picture must be 96 KB or smaller." });
            return;
        }
        if (!hasImageSignature(req.body, contentType)) {
            res.status(400).json({ success: false, message: "The selected file is not a valid image." });
            return;
        }

        const imageId = randomUUID();
        const fileName = `${imageId}.${extension}`;
        const key = `team-profiles/${targetUid}/${fileName}`;
        const imageRef = getFirestore().collection("teamProfileImages").doc(imageId);
        try {
            await imageRef.set({
                uid: targetUid,
                contentType,
                imageBase64: req.body.toString("base64"),
                createdAt: new Date().toISOString()
            });
        } catch (error) {
            next(error);
            return;
        }

        const url = `/api/staff/profile-images/${encodeURIComponent(targetUid)}/${encodeURIComponent(fileName)}`;
        res.status(201).json({ success: true, key, url });
    }

    async function remove(req, res, next) {
        const identity = await authorize(req, res, next);
        if (!identity) return;

        const key = typeof req.body?.key === "string" ? req.body.key : "";
        const prefix = `team-profiles/${identity.uid}/`;
        const fileName = key.startsWith(prefix) ? key.slice(prefix.length) : "";
        const match = fileName.match(/^([\da-f-]{36})\.(jpg|png|webp)$/i);
        if (!match) {
            res.status(400).json({ success: false, message: "That profile picture cannot be removed." });
            return;
        }

        try {
            const imageRef = getFirestore().collection("teamProfileImages").doc(match[1]);
            const imageSnapshot = await imageRef.get();
            if (imageSnapshot.exists && imageSnapshot.data()?.uid !== identity.uid) {
                res.status(400).json({ success: false, message: "That profile picture cannot be removed." });
                return;
            }
            if (imageSnapshot.exists) await imageRef.delete();
        } catch (error) {
            next(error);
            return;
        }
        res.json({ success: true });
    }

    async function read(req, res, next) {
        const uid = String(req.params?.uid || "");
        const fileName = String(req.params?.fileName || "");
        const match = fileName.match(/^([\da-f-]{36})\.(jpg|png|webp)$/i);
        if (!/^[A-Za-z0-9_-]{1,128}$/.test(uid) || !match) {
            res.status(404).end();
            return;
        }

        try {
            const db = getFirestore();
            const profileSnapshot = await db.collection("publicProfiles").doc(uid).get();
            const publicProfile = profileSnapshot.exists ? profileSnapshot.data() : null;
            const requestPath = `/api/staff/profile-images/${encodeURIComponent(uid)}/${encodeURIComponent(fileName)}`;
            let profileImagePath = "";
            try {
                profileImagePath = new URL(publicProfile?.profileImageUrl || "").pathname;
            } catch {
                profileImagePath = "";
            }
            if (publicProfile?.isPublic !== true || publicProfile.showPhoto !== true || profileImagePath !== requestPath) {
                res.status(404).end();
                return;
            }

            const imageSnapshot = await db.collection("teamProfileImages").doc(match[1]).get();
            const image = imageSnapshot.exists ? imageSnapshot.data() : null;
            const contentType = image?.contentType;
            if (image?.uid !== uid || !IMAGE_TYPES.has(contentType) || typeof image.imageBase64 !== "string") {
                res.status(404).end();
                return;
            }
            const imageBytes = Buffer.from(image.imageBase64, "base64");
            if (imageBytes.length === 0 || imageBytes.length > MAX_IMAGE_SIZE || !hasImageSignature(imageBytes, contentType)) {
                res.status(404).end();
                return;
            }

            res.set({
                "Cache-Control": "public, max-age=31536000, immutable",
                "Content-Type": contentType,
                "Content-Length": imageBytes.length,
                "Cross-Origin-Resource-Policy": "cross-origin",
                "X-Content-Type-Options": "nosniff"
            }).status(200).send(imageBytes);
        } catch (error) {
            next(error);
        }
    }

    return { upload, remove, read };
}

module.exports = { createStaffProfileImageHandlers };
