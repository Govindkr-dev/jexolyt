(function () {
// Remove .html from the current URL
let pathname = window.location.pathname;

if (pathname.endsWith(".html")) {
    let newPath = pathname.replace(/\.html$/, "");

    if (newPath === "/index") {
        newPath = "/";
    }

    window.location.replace(
        newPath + window.location.search + window.location.hash
    );

    return;
}

// Convert homepage section hashes into clean paths
const hash = window.location.hash;

if (hash && hash.length > 1) {
    const section = hash.substring(1);

    const cleanSections = [
        "about",
        "services",
        "contact",
        "portfolio",
        "pricing"
    ];

    if (cleanSections.includes(section.toLowerCase())) {
        window.history.replaceState(
            null,
            "",
            "/" + section + window.location.search
        );
    }
}

})();
