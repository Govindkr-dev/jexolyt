const form = document.getElementById("setupForm");
const errorBox = document.getElementById("setupError");
const submitButton = document.getElementById("setupSubmit");
const apiBase = (window.JEXOLYT_API_BASE_URL || document.querySelector('meta[name="jexolyt-api-url"]')?.content || "").trim().replace(/\/+$/, "");

async function checkSetupAvailability() {
  try {
    const response = await fetch(`${apiBase}/api/auth/setup/status`, { cache: "no-store" });
    const result = await response.json();
    if (!response.ok || !result.available) {
      submitButton.disabled = true;
      errorBox.textContent = response.ok ? "The first Super Admin is already set up. Return to admin sign in." : result.message || "Setup status could not be checked.";
      errorBox.hidden = false;
    }
  } catch {
    submitButton.disabled = true;
    errorBox.textContent = "Could not connect to the admin API. Check the backend setup and try again.";
    errorBox.hidden = false;
  }
}

form.addEventListener("submit", async event => {
  event.preventDefault();
  errorBox.hidden = true;
  submitButton.disabled = true;
  try {
    const response = await fetch(`${apiBase}/api/auth/setup`, {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        "X-Setup-Key": document.getElementById("setupKey").value
      },
      body: JSON.stringify({
        fullName: document.getElementById("setupName").value.trim(),
        email: document.getElementById("setupEmail").value.trim(),
        password: document.getElementById("setupPassword").value
      })
    });
    const contentType = response.headers.get("content-type") || "";
    const result = contentType.includes("application/json") ? await response.json() : null;
    if (!response.ok) throw new Error(result?.message || `Setup could not be completed (${response.status}).`);
    form.reset();
    window.location.assign("./admin-panel.html");
  } catch (error) {
    errorBox.textContent = error.message;
    errorBox.hidden = false;
  } finally {
    submitButton.disabled = false;
  }
});

checkSetupAvailability();
