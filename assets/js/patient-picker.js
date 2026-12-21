var pickerOrigin = "https://patient-browser.smarthealthit.org";
var browseButton = document.getElementById("browse");

browseButton.addEventListener("click", choosePatient);

function choosePatient() {
  var popup = window.open(
    pickerOrigin + "/index.html?config=r4",
    "patient-picker",
    "width=1000,height=700"
  );
  if (!popup) {
    showError("The browser blocked the patient window. Allow popups for this site and try again.");
    return;
  }

  browseButton.disabled = true;
  document.getElementById("status").textContent = "Choose a patient and submit in the sandbox browser.";
  showError("");

  function onMessage(event) {
    if (event.origin !== pickerOrigin || event.source !== popup || !event.data) return;
    if (event.data.type === "ready") {
      popup.postMessage({
        type: "config",
        data: { submitStrategy: "manual", outputMode: "id-list" }
      }, pickerOrigin);
      return;
    }
    if (event.data.type !== "result" && event.data.type !== "close") return;

    window.removeEventListener("message", onMessage);
    popup.close();
    browseButton.disabled = false;

    var patientId = event.data.type === "result" && typeof event.data.data === "string"
      ? event.data.data.split(",")[0].trim()
      : "";
    if (!patientId) {
      document.getElementById("status").textContent = "No patient selected.";
      return;
    }
    signInAs(patientId);
  }

  window.addEventListener("message", onMessage);
}

function signInAs(patientId) {
  document.getElementById("status").textContent = "Starting sign-in…";
  authorize(patientId);
}

function authorize(patientId) {
  var launchOptions = [
    3, patientId, "", "AUTO",
    1, 0, 0,
    "", "", "", "", "", "", "",
    0, 1, ""
  ];
  var sandboxIss = "https://launch.smarthealthit.org/v/r4/sim/"
    + btoa(JSON.stringify(launchOptions)).replace(/=+$/g, "").replace(/\+/g, "-").replace(/\//g, "_")
    + "/fhir";

  FHIR.oauth2.authorize({
    clientId: "my_web_app",
    scope: "launch/patient openid fhirUser patient/Patient.read patient/AllergyIntolerance.read patient/Condition.read patient/MedicationRequest.read patient/DeviceUseStatement.read patient/Device.read patient/Flag.read",
    redirectUri: new URL("../index.html", window.location.href).href,
    iss: sandboxIss
  }).catch(function (error) {
    showError(error.message || String(error));
  });
}

function showError(message) {
  document.getElementById("error").textContent = message;
}
