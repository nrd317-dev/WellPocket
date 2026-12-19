var params = new URLSearchParams(location.search);
var cameBackFromAuth = params.has("code") || params.has("error") || params.has("state");
 FHIR.oauth2.ready()
  .then(function (client) {
    document.getElementById("signed-out").hidden = true;
    document.getElementById("record").hidden = false;
    return loadRecord(client);
  })
  .catch(function () {
    if (cameBackFromAuth) {
      showRecordError("Sign-in did not finish. Please return to the sign-in page and try again.");
    }
  });
 document.getElementById("sign-out").addEventListener("click", function (event) {
  event.preventDefault();
  sessionStorage.clear();
  location.href = "./";
});

var recordMenuToggle = document.getElementById("record-menu-toggle");
var recordMenu = document.getElementById("record-menu");
var printRecordButton = document.getElementById("print-record");
var pocketCardButton = document.getElementById("open-pocketcard");

function setRecordMenuOpen(isOpen) {
  recordMenu.hidden = !isOpen;
  recordMenuToggle.setAttribute("aria-expanded", isOpen ? "true" : "false");
  recordMenuToggle.setAttribute("aria-label", isOpen ? "Close menu" : "Open menu");
}

recordMenuToggle.addEventListener("click", function (event) {
  event.stopPropagation();
  setRecordMenuOpen(recordMenu.hidden);
});

document.addEventListener("click", function (event) {
  if (!recordMenu.hidden && !recordMenu.contains(event.target) && !recordMenuToggle.contains(event.target)) {
    setRecordMenuOpen(false);
  }
});

document.addEventListener("keydown", function (event) {
  if (event.key === "Escape" && !recordMenu.hidden) {
    setRecordMenuOpen(false);
    recordMenuToggle.focus();
  }
});

printRecordButton.addEventListener("click", function () {
  setRecordMenuOpen(false);
  window.print();
});

pocketCardButton.addEventListener("click", function () {
  setRecordMenuOpen(false);
  if (pocketCardSelectionMode) cancelPocketCardSelection();
  openPocketCardScreen();
});

// Set the initial state after data loads. Keep errors visible and respect
// any section the patient has already opened or closed.
function setInitialSectionState(headingId, hasInformation) {
  var heading = document.getElementById(headingId);
  if (!heading) return;
  var section = heading.parentElement;
  if (section.dataset.userToggled === "true") return;
  section.open = !!hasInformation;
}

function applyPatientSectionDefault() {
  var fields = ["patient-gender", "patient-birth-date", "patient-age",
    "emergency-contact", "preferred-contact", "preferred-language"];
  var hasInformation = fields.some(function (id) {
    var value = document.getElementById(id).textContent.trim();
    return value && value !== "Not recorded";
  });
  setInitialSectionState("patient-heading", hasInformation);
  updateSectionToggleLabel();
}

function applyResourceSectionDefaults(groups, hasPrecautions) {
  function hasCards(id) {
    var list = document.getElementById(id);
    return !!(list && list._pocketEntries && list._pocketEntries.length);
  }

  setInitialSectionState("devices-heading", groups[0].failed || groups[1].failed || hasCards("devices"));
  setInitialSectionState("flags-heading", groups[2].failed || hasCards("flags"));
  setInitialSectionState("precautions-heading", groups[3].failed || groups[4].failed || hasPrecautions);
  setInitialSectionState("medications-heading", groups[5].failed || hasCards("medications"));
  setInitialSectionState("detected-issues-heading", groups[6].failed || hasCards("detected-issues"));
  setInitialSectionState("vision-heading", groups[7].failed || hasCards("vision-prescriptions"));
  updateSectionToggleLabel();
}

// Let patients collapse or reopen all record sections together.
var sectionToggle = document.getElementById("toggle-record-sections");
var sectionToggleLabel = document.getElementById("section-toggle-label");
var sectionToggleIconPath = document.getElementById("section-toggle-icon-path");
var recordSections = Array.prototype.slice.call(document.querySelectorAll("#record > details"));

function updateSectionToggleLabel() {
  var allOpen = recordSections.every(function (section) { return section.open; });
  sectionToggleLabel.textContent = allOpen ? "Collapse all" : "Expand all";
  sectionToggleIconPath.setAttribute("d", allOpen ? "M7 12h10" : "M7 12h10M12 7v10");
}

sectionToggle.addEventListener("click", function () {
  var shouldExpand = recordSections.some(function (section) { return !section.open; });
  recordSections.forEach(function (section) {
    section.dataset.userToggled = "true";
    section.open = shouldExpand;
  });
  updateSectionToggleLabel();
});

recordSections.forEach(function (section) {
  section.querySelector("summary").addEventListener("click", function () {
    section.dataset.userToggled = "true";
  });
  section.addEventListener("toggle", updateSectionToggleLabel);
});
updateSectionToggleLabel();

// Post-login display preferences.
var recordPanel = document.getElementById("record");
var pocketCardScreen = document.getElementById("pocketcard-screen");
var highContrastToggle = document.getElementById("high-contrast-toggle");
var largeTextToggle = document.getElementById("large-text-toggle");
var zoomOutButton = document.getElementById("zoom-out");
var zoomInButton = document.getElementById("zoom-in");
var zoomResetButton = document.getElementById("zoom-reset");
var zoomValue = document.getElementById("zoom-level");
var settingsToggle = document.getElementById("settings-toggle");
var accessibilitySettings = document.getElementById("accessibility-settings");
var settingsClose = document.getElementById("settings-close");

settingsToggle.addEventListener("click", function () {
  setRecordMenuOpen(false);
  if (!accessibilitySettings.open) accessibilitySettings.showModal();
  settingsToggle.setAttribute("aria-expanded", "true");
  settingsClose.focus();
});

settingsClose.addEventListener("click", function () {
  if (accessibilitySettings.open) accessibilitySettings.close();
});

accessibilitySettings.addEventListener("click", function (event) {
  if (event.target !== accessibilitySettings) return;
  var bounds = accessibilitySettings.getBoundingClientRect();
  var outsideDialog = event.clientX < bounds.left || event.clientX > bounds.right ||
    event.clientY < bounds.top || event.clientY > bounds.bottom;
  if (outsideDialog && accessibilitySettings.open) accessibilitySettings.close();
});

accessibilitySettings.addEventListener("close", function () {
  settingsToggle.setAttribute("aria-expanded", "false");
  settingsToggle.focus();
});

function readDisplayPreference(key, fallback) {
  try {
    var value = localStorage.getItem(key);
    return value === null ? fallback : value;
  } catch (error) {
    return fallback;
  }
}

function saveDisplayPreference(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch (error) {
    // Keep the controls working for this page load if storage is unavailable.
  }
}

var highContrastEnabled = readDisplayPreference("wellpocket-high-contrast", "false") === "true";
var largeTextEnabled = readDisplayPreference("wellpocket-large-text", "false") === "true";
var zoomLevel = parseFloat(readDisplayPreference("wellpocket-zoom", "1"));
if (!isFinite(zoomLevel)) zoomLevel = 1;
zoomLevel = Math.max(0.8, Math.min(1.6, Math.round(zoomLevel * 10) / 10));

function updateDisplayPreferences() {
  recordPanel.classList.toggle("high-contrast", highContrastEnabled);
  recordPanel.classList.toggle("large-text", largeTextEnabled);
  pocketCardScreen.classList.toggle("high-contrast", highContrastEnabled);
  pocketCardScreen.classList.toggle("large-text", largeTextEnabled);
  highContrastToggle.setAttribute("aria-pressed", highContrastEnabled ? "true" : "false");
  largeTextToggle.setAttribute("aria-pressed", largeTextEnabled ? "true" : "false");
  highContrastToggle.textContent = highContrastEnabled ? "High contrast: On" : "High contrast: Off";
  largeTextToggle.textContent = largeTextEnabled ? "Large text: On" : "Large text: Off";
}

function updateZoom(value) {
  zoomLevel = Math.max(0.8, Math.min(1.6, Math.round(value * 10) / 10));
  recordPanel.style.zoom = zoomLevel.toFixed(1);
  pocketCardScreen.style.zoom = zoomLevel.toFixed(1);
  zoomValue.textContent = Math.round(zoomLevel * 100) + "%";
  zoomOutButton.disabled = zoomLevel <= 0.8;
  zoomInButton.disabled = zoomLevel >= 1.6;
  zoomResetButton.disabled = zoomLevel === 1;
  saveDisplayPreference("wellpocket-zoom", String(zoomLevel));
}

highContrastToggle.addEventListener("click", function () {
  highContrastEnabled = !highContrastEnabled;
  updateDisplayPreferences();
  saveDisplayPreference("wellpocket-high-contrast", String(highContrastEnabled));
});

largeTextToggle.addEventListener("click", function () {
  largeTextEnabled = !largeTextEnabled;
  updateDisplayPreferences();
  saveDisplayPreference("wellpocket-large-text", String(largeTextEnabled));
});

zoomOutButton.addEventListener("click", function () { updateZoom(zoomLevel - 0.1); });
zoomInButton.addEventListener("click", function () { updateZoom(zoomLevel + 0.1); });
zoomResetButton.addEventListener("click", function () { updateZoom(1); });

updateDisplayPreferences();
updateZoom(zoomLevel);

// Patient and record loading.
var currentPatientId = "";

function loadRecord(client) {
  var patientId = client.patient.id;
  currentPatientId = String(patientId || "");

  return client.patient.read()
    .then(function (patient) {
      renderPatient(patient);
      applyPatientSectionDefault();

      return Promise.all([
        searchResources(client, "DeviceUseStatement", patientId),
        searchResources(client, "Device", patientId),
        searchResources(client, "Flag", patientId),
        searchResources(client, "Condition", patientId),
        searchResources(client, "AllergyIntolerance", patientId),
        searchResources(client, "MedicationRequest", patientId),
        searchResources(client, "DetectedIssue", patientId),
        searchResources(client, "VisionPrescription", patientId)
      ]);
    })
    .then(function (groups) {
      renderDevices(groups[0], groups[1]);
      renderFlags(groups[2]);
      var hasPrecautions = renderPrecautions(groups[3], groups[4]);
      renderMedications(groups[5]);
      renderDetectedIssues(groups[6]);
      renderVisionPrescriptions(groups[7]);
      applyResourceSectionDefaults(groups, hasPrecautions);
    })
    .catch(function () {
      ["patient-name", "patient-gender", "patient-birth-date", "patient-age", "emergency-contact", "preferred-contact", "preferred-language"].forEach(function (id) {
        document.getElementById(id).textContent = "Not recorded";
      });
      showRecordError("We couldn't load your patient details. Please sign in again.");
    });
}

function searchResources(client, type, patientId) {
  var query = type + "?patient=" + encodeURIComponent(patientId) + "&_count=100";
  return client.request(query).then(function (bundle) {
    var items = ((bundle && bundle.entry) || []).map(function (entry) { return entry.resource; }).filter(Boolean);
    return { items: items, failed: false };
  }).catch(function () {
    return { items: [], failed: true };
  });
}
// Patient identity and contact details.
function renderPatient(patient) {
  document.getElementById("patient-avatar").textContent = patientInitials(patient);
  document.getElementById("patient-name").textContent = formatName(patient);
  document.getElementById("patient-gender").textContent = patient.gender || "Not recorded";
  document.getElementById("patient-birth-date").textContent = formatDate(patient.birthDate) || "Not recorded";
  document.getElementById("patient-age").textContent = formatAge(patient.birthDate);
  document.getElementById("emergency-contact").textContent = emergencyContact(patient);
  document.getElementById("preferred-contact").textContent = preferredContact(patient);
  document.getElementById("preferred-language").textContent = preferredLanguage(patient);
}
function preferredName(patient) {
  var names = patient && Array.isArray(patient.name) ? patient.name : [];
  return names.filter(function (item) { return item && item.use === "official"; })[0] || names.filter(Boolean)[0];
}
function formatName(patient) {
  var name = preferredName(patient);
  if (!name) return "Name not recorded";
  if (name.text) return name.text;
  var given = Array.isArray(name.given) ? name.given.filter(Boolean).join(" ") : "";
  return (given + " " + (name.family || "")).trim() || "Name not recorded";
}
function patientInitials(patient) {
  var name = preferredName(patient);
  if (!name) return "";
  var parts;
  if (name.text) {
    parts = name.text.trim().split(/\s+/).filter(Boolean);
  } else {
    var given = Array.isArray(name.given) ? name.given.filter(Boolean) : [];
    var family = typeof name.family === "string" ? name.family.trim() : "";
    parts = given.length ? [given[0]] : [];
    if (family) parts.push(family);
    else if (given.length > 1) parts.push(given[given.length - 1]);
  }
  if (!parts.length) return "";
  var initials = parts[0].charAt(0);
  if (parts.length > 1) initials += parts[parts.length - 1].charAt(0);
  return initials.toUpperCase();
}
function emergencyContact(patient) {
  var contacts = Array.isArray(patient.contact) ? patient.contact : [];
  var contact = contacts.filter(function (item) {
    var relationship = codeText(item && item.relationship).toLowerCase();
    return relationship.indexOf("emerg") !== -1 || relationship === "c" || relationship === "ec";
  })[0];
  if (!contact) return "Not recorded";
  var parts = [];
  var name = contact.name ? formatName({ name: [contact.name] }) : "";
  if (name) parts.push(name);
  var relationshipText = codeText(contact.relationship);
  if (relationshipText) parts.push(relationshipText);
  (contact.telecom || []).forEach(function (point) {
    if (point && point.value) parts.push((point.system ? point.system + ": " : "") + point.value);
  });
  return parts.join(" · ") || "Not recorded";
}
function preferredContact(patient) {
  var points = (Array.isArray(patient.telecom) ? patient.telecom : []).filter(function (point) { return point && point.value; });
  points.sort(function (a, b) { return (a.rank || 999) - (b.rank || 999); });
  var point = points[0];
  if (!point) return "Not recorded";
  var method = point.system || "Contact";
  if (point.use) method += " (" + point.use + ")";
  return method + ": " + point.value;
}
function preferredLanguage(patient) {
  var entries = Array.isArray(patient.communication) ? patient.communication : [];
  var preferred = entries.filter(function (item) { return item && item.preferred; })[0] || entries[0];
  return preferred ? codeText(preferred.language) || "Not recorded" : "Not recorded";
}
function formatDate(value) {
  if (!value) return "";
  var date;
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    var parts = value.split("-").map(Number);
    date = new Date(parts[0], parts[1] - 1, parts[2]);
  } else {
    date = new Date(value);
  }
  if (isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(undefined, { year: "numeric", month: "long", day: "numeric" }).format(date);
}
function formatAge(birthDate) {
  if (!birthDate) return "Not recorded";
  var parts = birthDate.split("-").map(Number);
  var year = parts[0];
  var month = parts[1] || 1;
  var day = parts[2] || 1;
  var today = new Date();
  var age = today.getFullYear() - year;
  if (today.getMonth() + 1 < month || (today.getMonth() + 1 === month && today.getDate() < day)) age -= 1;
  return age >= 0 ? age + (age === 1 ? " year" : " years") : "Not recorded";
}
function codeText(codeable) {
  if (!codeable) return "";
  if (Array.isArray(codeable)) return codeable.map(codeText).filter(Boolean).join(", ");
  if (codeable.text) return codeable.text;
  var coding = (codeable.coding || []).filter(Boolean)[0];
  return (coding && (coding.display || coding.code)) || "";
}
function quantityText(quantity, fallbackUnit) {
  if (!quantity || quantity.value == null) return "Not recorded";
  var unit = quantity.unit || quantity.code || fallbackUnit || "unit not recorded";
  if (unit === "mm[Hg]") unit = "mmHg";
  return String(quantity.value) + " " + unit;
}
// Device records.
function renderDevices(useStatements, devices) {
  var list = document.getElementById("devices");
  var status = document.getElementById("devices-status");
  var activeDevices = devices.items.filter(function (item) { return !item.status || item.status === "active"; });
  var activeUses = useStatements.items.filter(function (item) { return item.status === "active"; });
  var byId = {};
  activeDevices.forEach(function (device) { if (device.id) byId[device.id] = device; });
  var entries = [];
  activeUses.forEach(function (use) {
    var reference = use.device || use.deviceReference || {};
    var referenceId = (reference.reference || "").split("/").pop();
    var device = byId[referenceId];
    var label = reference.display || deviceName(device) || codeText(device && device.type) || "Mobility aid or device";
    var detail = codeText((use.reasonCode || [])[0]) || "In use";
    entries.push({ resourceId: use.id ? "DeviceUseStatement/" + use.id : "", group: "Mobility aids and devices", name: label, detail: detail });
  });
  activeDevices.forEach(function (device) {
    var name = deviceName(device) || codeText(device.type) || "Device";
    if (!entries.some(function (entry) { return entry.name.toLowerCase() === name.toLowerCase(); })) {
      entries.push({ resourceId: device.id ? "Device/" + device.id : "", group: "Mobility aids and devices", name: name, detail: "Active device" });
    }
  });
  if (entries.length && (useStatements.failed || devices.failed)) {
    status.textContent = "Some device records could not be loaded. Other devices on record are shown below.";
  } else if (entries.length) {
    status.textContent = "Current devices on record";
  } else if (useStatements.failed || devices.failed) {
    status.textContent = "We couldn't load devices. Your patient details are still available.";
  } else {
    status.textContent = "No active mobility aids or devices are recorded.";
  }
  renderCards(list, entries);
}
function deviceName(device) {
  if (!device) return "";
  var names = Array.isArray(device.deviceName) ? device.deviceName : [];
  var preferred = names.filter(function (item) { return item && (item.type === "user-friendly-name" || item.type === "manufacturer-name"); })[0] || names[0];
  return (preferred && preferred.name) || "";
}
// Conditions and allergies.
// Show current patient flags, with their category and active period when available.
function renderFlags(search) {
  var status = document.getElementById("flags-status");
  var activeFlags = search.items
    .filter(function (flag) { return flag.status === "active"; })
    .map(function (flag) {
      var period = flag.period || {};
      var start = formatDate(period.start);
      var end = formatDate(period.end);
      var periodText = start && end ? start + " – " + end
        : start ? "Since " + start
        : end ? "Until " + end
        : "";
      var detail = [codeText(flag.category), periodText].filter(Boolean).join(" · ");
      return {
        resourceId: flag.id ? "Flag/" + flag.id : "",
        group: "Patient flags",
        name: codeText(flag.code) || "Patient flag",
        detail: detail
      };
    });

  if (search.failed) {
    status.textContent = "We couldn't load patient flags. Your other patient details are still available.";
    renderCards(document.getElementById("flags"), []);
    return;
  }

  status.textContent = activeFlags.length
    ? "Active patient flags"
    : "No active patient flags are recorded.";
  renderCards(document.getElementById("flags"), activeFlags);
}

function isActiveClinicalStatus(status, activeCodes) {
  activeCodes = activeCodes || ["active"];
  if (typeof status === "string") return activeCodes.indexOf(status.trim().toLowerCase()) !== -1;
  if (!status) return false;
  var codings = Array.isArray(status.coding) ? status.coding : [];
  if (codings.length) {
    return codings.some(function (coding) {
      var value = coding && (coding.code || coding.display);
      return typeof value === "string" && activeCodes.indexOf(value.trim().toLowerCase()) !== -1;
    });
  }
  return typeof status.text === "string" && activeCodes.indexOf(status.text.trim().toLowerCase()) !== -1;
}
function renderPrecautions(conditions, allergies) {
  var status = document.getElementById("precautions-status");
  if (conditions.failed || allergies.failed) {
    status.textContent = "We couldn't load all conditions and allergies. Your patient details are still available.";
  } else {
    status.textContent = "Active conditions and allergies on record";
  }
  var conditionItems = conditions.items
    .filter(function (item) { return isActiveClinicalStatus(item.clinicalStatus, ["active", "recurrence", "relapse"]); })
    .map(function (item) {
      var detail = [codeText(item.clinicalStatus), noteText(item.note)].filter(Boolean).join(" · ");
      return { resourceId: item.id ? "Condition/" + item.id : "", group: "Conditions", name: codeText(item.code) || "Condition", detail: detail };
    });
  var allergyItems = allergies.items
    .filter(function (item) { return isActiveClinicalStatus(item.clinicalStatus); })
    .map(function (item) {
      var reaction = (item.reaction || []).map(function (entry) { return codeText((entry.manifestation || [])[0]); }).filter(Boolean).join(", ");
      var detail = [item.criticality ? "Criticality: " + item.criticality : "", codeText(item.clinicalStatus), reaction, noteText(item.note)].filter(Boolean).join(" · ");
      return { resourceId: item.id ? "AllergyIntolerance/" + item.id : "", group: "Allergies", name: codeText(item.code) || "Allergy or intolerance", detail: detail };
    });
  var hasPrecautions = conditionItems.length > 0 || allergyItems.length > 0;
  if (conditions.failed) conditionItems = [{ name: "Conditions could not be loaded", detail: "Please try again later." }];
  if (allergies.failed) allergyItems = [{ name: "Allergies could not be loaded", detail: "Please try again later." }];
  if (!conditions.failed && !conditionItems.length) conditionItems = [{ name: "No active conditions recorded", detail: "" }];
  if (!allergies.failed && !allergyItems.length) allergyItems = [{ name: "No active allergies recorded", detail: "" }];
  renderCards(document.getElementById("conditions"), conditionItems);
  renderCards(document.getElementById("allergies"), allergyItems);
  return hasPrecautions;
}
function noteText(notes) {
  return (Array.isArray(notes) ? notes : []).map(function (note) { return note && note.text; }).filter(Boolean).join("; ");
}
// Active prescriptions.
function renderMedications(search) {
  var status = document.getElementById("medications-status");
  if (search.failed) {
    status.textContent = "We couldn't load prescriptions. Your patient details are still available.";
    return;
  }
  var active = search.items.filter(function (item) { return item.status === "active"; });
  var entries = active.map(function (item) {
    var medication = codeText(item.medicationCodeableConcept) || (item.medicationReference && item.medicationReference.display) || "Medication";
    var dosage = (item.dosageInstruction || []).map(function (instruction) {
      if (instruction.text) return instruction.text;
      var dose = instruction.doseAndRate && instruction.doseAndRate[0] && instruction.doseAndRate[0].doseQuantity;
      var parts = [];
      if (dose && dose.value != null) parts.push(quantityText(dose));
      if (instruction.route) parts.push("Route: " + codeText(instruction.route));
      if (instruction.timing && instruction.timing.code) parts.push(codeText(instruction.timing.code));
      return parts.join(" · ");
    }).filter(Boolean).join(" · ");
    var date = formatDate(item.authoredOn);
    return { resourceId: item.id ? "MedicationRequest/" + item.id : "", group: "Active prescriptions", name: medication, detail: [dosage, date ? "Prescribed " + date : ""].filter(Boolean).join(" · ") };
  });
  status.textContent = entries.length ? "Active prescriptions on record" : "No active prescriptions are recorded.";
  renderCards(document.getElementById("medications"), entries);
}
// Shared display helpers.
// Detected issues describe clinical concerns recorded for the patient.
function renderDetectedIssues(search) {
  var status = document.getElementById("detected-issues-status");
  var list = document.getElementById("detected-issues");
  if (search.failed) {
    status.textContent = "We couldn't load detected issues. Your other patient details are still available.";
    renderCards(list, []);
    return;
  }

  var entries = search.items.filter(function (item) {
    return item.resourceType === "DetectedIssue" && item.status !== "entered-in-error" && item.status !== "cancelled";
  }).map(function (item) {
    var date = formatDate(item.identifiedDateTime || (item.identifiedPeriod && item.identifiedPeriod.start));
    var actions = (item.mitigation || []).map(function (mitigation) {
      return codeText(mitigation.action);
    }).filter(Boolean);
    var detail = [
      item.severity ? "Severity: " + item.severity : "",
      item.detail || "",
      date ? "Identified " + date : "",
      item.status ? "Status: " + item.status : "",
      actions.length ? "Mitigation: " + actions.join(", ") : ""
    ].filter(Boolean).join(" · ");
    return {
      resourceId: item.id ? "DetectedIssue/" + item.id : "",
      group: "Detected issues",
      name: codeText(item.code) || "Detected issue",
      detail: detail
    };
  });

  status.textContent = entries.length ? "Detected issues on record" : "No detected issues are recorded.";
  renderCards(list, entries);
}

// Vision prescriptions contain one or more lens specifications.
function visionLensDetails(lens) {
  var parts = [];
  if (lens.eye) parts.push(lens.eye === "right" ? "Right eye" : lens.eye === "left" ? "Left eye" : lens.eye);
  var product = codeText(lens.product);
  if (product) parts.push(product);
  if (lens.sphere != null) parts.push("Sphere " + lens.sphere + " D");
  if (lens.cylinder != null) parts.push("Cylinder " + lens.cylinder + " D");
  if (lens.axis != null) parts.push("Axis " + lens.axis + "°");
  if (lens.add != null) parts.push("Add " + lens.add + " D");
  if (lens.power != null) parts.push("Power " + lens.power + " D");
  if (lens.prism && lens.prism.value != null) {
    parts.push("Prism " + quantityText(lens.prism) + (lens.base ? " " + lens.base : ""));
  }
  if (lens.backCurve != null) parts.push("Base curve " + lens.backCurve);
  if (lens.diameter != null) parts.push("Diameter " + lens.diameter);
  if (lens.brand) parts.push("Brand " + lens.brand);
  if (lens.color) parts.push("Color " + lens.color);
  return parts.join(", ");
}

function renderVisionPrescriptions(search) {
  var status = document.getElementById("vision-status");
  var list = document.getElementById("vision-prescriptions");
  if (search.failed) {
    status.textContent = "We couldn't load vision prescriptions. Your other patient details are still available.";
    renderCards(list, []);
    return;
  }

  var entries = search.items.filter(function (item) {
    return item.resourceType === "VisionPrescription" && item.status !== "entered-in-error" && item.status !== "cancelled";
  }).map(function (item) {
    var lenses = (item.dispense || []).map(visionLensDetails).filter(Boolean);
    var date = formatDate(item.dateWritten);
    var detail = lenses.concat([
      date ? "Written " + date : "",
      item.status ? "Status: " + item.status : ""
    ]).filter(Boolean).join(" · ");
    return {
      resourceId: item.id ? "VisionPrescription/" + item.id : "",
      group: "Vision prescriptions",
      name: "Vision prescription",
      detail: detail || "Lens details not recorded"
    };
  });
  status.textContent = entries.length ? "Vision prescriptions on record" : "No vision prescriptions are recorded.";
  renderCards(list, entries);
}

function renderCards(list, entries) {
  list._pocketEntries = entries.slice();
  list.textContent = "";
  entries.forEach(function (entry) {
    var item = document.createElement("li");

    if (pocketCardSelectionMode && entry.resourceId) {
      var choice = document.createElement("label");
      var checkbox = document.createElement("input");
      choice.className = "pocketcard-choice";
      checkbox.type = "checkbox";
      checkbox.checked = !!pocketCardSelectedItems[entry.resourceId];
      checkbox.setAttribute("aria-label", "Include " + entry.name + " in this PocketCard");
      checkbox.addEventListener("change", function () {
        if (checkbox.checked) {
          pocketCardSelectedItems[entry.resourceId] = entry;
        } else {
          delete pocketCardSelectedItems[entry.resourceId];
        }
        updatePocketCardSelectionSummary();
      });
      choice.appendChild(checkbox);
      choice.appendChild(document.createTextNode("Include in PocketCard"));
      item.appendChild(choice);
    }

    var title = document.createElement("span");
    title.className = "item-title";
    title.textContent = entry.name;
    item.appendChild(title);
    if (entry.detail) {
      var detail = document.createElement("span");
      detail.className = "item-detail";
      detail.textContent = entry.detail;
      item.appendChild(detail);
    }
    list.appendChild(item);
  });
}

var pocketCardSelectionMode = false;
var pocketCardEditingId = "";
var pocketCardViewedId = "";
var pocketCardDraftName = "";
var pocketCardSelectedItems = {};
var pocketCardSelectionBackup = {};

function pocketCardStorageKey() {
  return "wellpocket-pocketcards:" + encodeURIComponent(currentPatientId);
}

function readPocketCards() {
  if (!currentPatientId) return [];
  try {
    var saved = localStorage.getItem(pocketCardStorageKey());
    var parsed = saved ? JSON.parse(saved) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    return [];
  }
}

function writePocketCards(cards) {
  if (!currentPatientId) return false;
  try {
    localStorage.setItem(pocketCardStorageKey(), JSON.stringify(cards));
    return true;
  } catch (error) {
    return false;
  }
}

function openPocketCardScreen(message) {
  document.getElementById("record").hidden = true;
  pocketCardScreen.hidden = false;
  document.getElementById("pocketcard-list-view").hidden = false;
  document.getElementById("pocketcard-editor").hidden = true;
  document.getElementById("pocketcard-view").hidden = true;
  renderPocketCardList(message);
  pocketCardScreen.scrollIntoView();
  document.getElementById("pocketcard-heading").focus();
}

function returnToPatientRecord() {
  pocketCardScreen.hidden = true;
  document.getElementById("record").hidden = false;
  sectionToggle.focus();
}

function renderPocketCardList(message) {
  var list = document.getElementById("pocketcard-list");
  var status = document.getElementById("pocketcard-status");
  var cards = readPocketCards();
  list.textContent = "";
  status.textContent = message || (cards.length ? "View, edit, or delete a PocketCard." : "No PocketCards yet. Create one for a care setting.");

  cards.forEach(function (card) {
    var article = document.createElement("article");
    var title = document.createElement("h3");
    var actions = document.createElement("div");
    var view = document.createElement("button");
    var edit = document.createElement("button");
    var deleteButton = document.createElement("button");
    article.className = "pocketcard-card";
    title.textContent = card.name || "PocketCard";
    actions.className = "pocketcard-card-actions";

    view.type = "button";
    view.className = "btn-health";
    view.textContent = "View";
    view.setAttribute("aria-label", "View " + (card.name || "PocketCard"));
    view.addEventListener("click", function () {
      openPocketCardView(card.id);
    });

    edit.type = "button";
    edit.className = "btn-health";
    edit.textContent = "Edit";
    edit.setAttribute("aria-label", "Edit " + (card.name || "PocketCard"));
    edit.addEventListener("click", function () {
      openPocketCardEditor(card.id);
    });

    deleteButton.type = "button";
    deleteButton.className = "btn-health pocketcard-delete";
    deleteButton.textContent = "Delete";
    deleteButton.setAttribute("aria-label", "Delete " + (card.name || "PocketCard"));
    deleteButton.addEventListener("click", function () {
      var remainingCards = readPocketCards().filter(function (savedCard) {
        return savedCard.id !== card.id;
      });
      if (!writePocketCards(remainingCards)) {
        document.getElementById("pocketcard-status").textContent = "Couldn't delete this PocketCard in this browser.";
        return;
      }
      renderPocketCardList('Deleted "' + (card.name || "PocketCard") + '".');
      document.getElementById("pocketcard-list-heading").focus();
    });

    actions.appendChild(view);
    actions.appendChild(edit);
    actions.appendChild(deleteButton);
    article.appendChild(title);
    article.appendChild(actions);
    list.appendChild(article);
  });

  if (!cards.length) {
    var empty = document.createElement("p");
    empty.className = "empty";
    empty.textContent = "Your saved PocketCards will appear here.";
    list.appendChild(empty);
  }
}

function openPocketCardView(cardId) {
  var card = readPocketCards().filter(function (item) { return item.id === cardId; })[0];
  if (!card) {
    renderPocketCardList("This PocketCard couldn't be found. Please choose another card.");
    return;
  }

  pocketCardViewedId = card.id;
  var heading = document.getElementById("pocketcard-view-heading");
  var content = document.getElementById("pocketcard-view-items");
  heading.textContent = card.name || "PocketCard";
  content.textContent = "";
  var list = document.createElement("ul");
  list.className = "pocketcard-view-list";

  if (typeof card.details === "string" && card.details.trim()) {
    var details = document.createElement("li");
    var detailsHeading = document.createElement("span");
    var detailsText = document.createElement("span");
    details.className = "pocketcard-view-item pocketcard-view-details";
    detailsHeading.className = "pocketcard-view-group";
    detailsHeading.textContent = "Additional details";
    detailsText.className = "item-detail";
    detailsText.textContent = card.details;
    details.appendChild(detailsHeading);
    details.appendChild(detailsText);
    list.appendChild(details);
  }

  var items = Array.isArray(card.items) ? card.items : [];
  items.forEach(function (entry) {
    var item = document.createElement("li");
    var group = document.createElement("span");
    var title = document.createElement("span");
    item.className = "pocketcard-view-item";
    group.className = "pocketcard-view-group";
    group.textContent = entry.group || "Accommodation";
    title.className = "item-title";
    title.textContent = entry.name || "Accommodation";
    item.appendChild(group);
    item.appendChild(title);
    if (entry.detail) {
      var detail = document.createElement("span");
      detail.className = "item-detail";
      detail.textContent = entry.detail;
      item.appendChild(detail);
    }
    list.appendChild(item);
  });
  if (list.children.length) content.appendChild(list);
  if (!items.length) {
    var empty = document.createElement("p");
    empty.className = "empty";
    empty.textContent = "No accommodations have been added to this PocketCard yet.";
    content.appendChild(empty);
  }

  document.getElementById("pocketcard-list-view").hidden = true;
  document.getElementById("pocketcard-editor").hidden = true;
  document.getElementById("pocketcard-view").hidden = false;
  document.getElementById("pocketcard-view-heading").focus();
}

function openPocketCardEditor(cardId) {
  var cards = readPocketCards();
  var card = cards.filter(function (item) { return item.id === cardId; })[0] || null;
  pocketCardEditingId = card ? card.id : "pocketcard-" + Date.now() + "-" + Math.floor(Math.random() * 1000000);
  pocketCardDraftName = card ? card.name : "";
  pocketCardSelectedItems = {};
  (card && Array.isArray(card.items) ? card.items : []).forEach(function (entry) {
    if (entry && entry.resourceId) pocketCardSelectedItems[entry.resourceId] = entry;
  });
  document.getElementById("pocketcard-name").value = pocketCardDraftName;
  document.getElementById("pocketcard-details").value = card && typeof card.details === "string" ? card.details : "";
  document.getElementById("pocketcard-editor-heading").textContent = card ? "Edit PocketCard" : "Create a PocketCard";
  document.getElementById("pocketcard-editor-summary").textContent = pocketCardSelectionSummaryText();
  document.getElementById("pocketcard-list-view").hidden = true;
  document.getElementById("pocketcard-editor").hidden = false;
  document.getElementById("pocketcard-view").hidden = true;
  document.getElementById("pocketcard-name").focus();
}

function pocketCardSelectionSummaryText() {
  var count = Object.keys(pocketCardSelectedItems).length;
  return count ? count + (count === 1 ? " accommodation selected." : " accommodations selected.") : "No accommodations selected yet.";
}

function updatePocketCardSelectionSummary() {
  var summary = pocketCardSelectionSummaryText();
  document.getElementById("pocketcard-editor-summary").textContent = summary;
  document.getElementById("pocketcard-selection-status").textContent = summary;
}

function refreshRecordCardLists() {
  Array.prototype.slice.call(document.querySelectorAll("#record .cards")).forEach(function (list) {
    renderCards(list, list._pocketEntries || []);
  });
}

function startPocketCardSelection() {
  pocketCardDraftName = document.getElementById("pocketcard-name").value.trim();
  if (!pocketCardDraftName) {
    document.getElementById("pocketcard-editor-summary").textContent = "Enter a name for this care setting before choosing accommodations.";
    document.getElementById("pocketcard-name").focus();
    return;
  }
  pocketCardSelectionBackup = JSON.parse(JSON.stringify(pocketCardSelectedItems));
  pocketCardSelectionMode = true;
  pocketCardScreen.hidden = true;
  document.getElementById("record").hidden = false;
  document.getElementById("pocketcard-selection-toolbar").hidden = false;
  document.getElementById("pocketcard-selection-title").textContent = "Choose accommodations for " + pocketCardDraftName;
  document.getElementById("pocketcard-selection-status").textContent = pocketCardSelectionSummaryText();
  recordSections.forEach(function (section) { section.open = true; });
  updateSectionToggleLabel();
  refreshRecordCardLists();
  document.getElementById("pocketcard-selection-toolbar").scrollIntoView();
  document.getElementById("pocketcard-selection-title").focus();
}

function cancelPocketCardSelection() {
  if (!pocketCardSelectionMode) return;
  pocketCardSelectedItems = JSON.parse(JSON.stringify(pocketCardSelectionBackup));
  pocketCardSelectionMode = false;
  document.getElementById("pocketcard-selection-toolbar").hidden = true;
  refreshRecordCardLists();
  updatePocketCardSelectionSummary();
  pocketCardScreen.hidden = false;
  document.getElementById("record").hidden = true;
  document.getElementById("pocketcard-list-view").hidden = true;
  document.getElementById("pocketcard-editor").hidden = false;
  document.getElementById("pocketcard-view").hidden = true;
  pocketCardScreen.scrollIntoView();
  document.getElementById("pocketcard-editor-heading").focus();
}

function savePocketCardSelections() {
  pocketCardDraftName = document.getElementById("pocketcard-name").value.trim();
  var status = document.getElementById(pocketCardSelectionMode ? "pocketcard-selection-status" : "pocketcard-editor-summary");
  if (!pocketCardDraftName) {
    status.textContent = "Enter a name for this care setting before saving.";
    if (!pocketCardSelectionMode) document.getElementById("pocketcard-name").focus();
    return;
  }
  var cards = readPocketCards();
  var card = {
    id: pocketCardEditingId,
    name: pocketCardDraftName,
    details: document.getElementById("pocketcard-details").value.trim(),
    items: Object.keys(pocketCardSelectedItems).map(function (id) { return pocketCardSelectedItems[id]; })
  };
  var existingIndex = cards.map(function (item) { return item.id; }).indexOf(card.id);
  if (existingIndex >= 0) cards[existingIndex] = card;
  else cards.push(card);
  if (!writePocketCards(cards)) {
    status.textContent = "Couldn't save this PocketCard in this browser. Check browser storage settings and try again.";
    return;
  }
  pocketCardSelectionMode = false;
  document.getElementById("pocketcard-selection-toolbar").hidden = true;
  refreshRecordCardLists();
  document.getElementById("record").hidden = true;
  pocketCardScreen.hidden = false;
  document.getElementById("pocketcard-list-view").hidden = false;
  document.getElementById("pocketcard-editor").hidden = true;
  document.getElementById("pocketcard-view").hidden = true;
  renderPocketCardList('Saved "' + pocketCardDraftName + '".');
  pocketCardScreen.scrollIntoView();
  document.getElementById("pocketcard-heading").focus();
}

var pocketCardQrDialog = document.getElementById("pocketcard-qr-dialog");
var pocketCardQrImage = document.getElementById("pocketcard-qr-image");
var pocketCardQrStatus = document.getElementById("pocketcard-qr-status");
var pocketCardQrRequest = 0;

document.getElementById("pocketcard-qr-button").addEventListener("click", async function () {
  var card = readPocketCards().filter(function (item) { return item.id === pocketCardViewedId; })[0];
  if (!card) return;
  var request = ++pocketCardQrRequest;
  pocketCardQrImage.hidden = true;
  pocketCardQrImage.removeAttribute("src");
  pocketCardQrStatus.textContent = "Preparing QR code…";
  pocketCardQrDialog.showModal();
  document.getElementById("pocketcard-qr-close").focus();

  try {
    if (typeof qrcode !== "function" || typeof PocketCardShare === "undefined") {
      throw new Error("QR generator unavailable");
    }
    var link = await PocketCardShare.createLink(card, window.location.href);
    if (!pocketCardQrDialog.open || request !== pocketCardQrRequest) return;
    var qr = qrcode(0, "M");
    qr.addData(link, "Byte");
    try {
      qr.make();
    } catch (error) {
      pocketCardQrStatus.textContent = "This card is too long for one QR code. Shorten the additional details or select fewer accommodations, then try again.";
      return;
    }
    pocketCardQrImage.src = qr.createDataURL(6, 24);
    pocketCardQrImage.hidden = false;
    pocketCardQrStatus.textContent = "Scan this code with a phone camera.";
  } catch (error) {
    if (pocketCardQrDialog.open && request === pocketCardQrRequest) {
      pocketCardQrStatus.textContent = "The QR code couldn't be created. Please try again.";
    }
  }
});

document.getElementById("pocketcard-qr-close").addEventListener("click", function () {
  pocketCardQrDialog.close();
});

pocketCardQrDialog.addEventListener("close", function () {
  pocketCardQrRequest++;
  pocketCardQrImage.hidden = true;
  pocketCardQrImage.removeAttribute("src");
  document.getElementById("pocketcard-qr-button").focus();
});

document.getElementById("pocketcard-create").addEventListener("click", function () {
  openPocketCardEditor("");
});
document.getElementById("pocketcard-save-editor").addEventListener("click", savePocketCardSelections);
document.getElementById("pocketcard-choose-accommodations").addEventListener("click", startPocketCardSelection);
document.getElementById("save-pocketcard-selections").addEventListener("click", savePocketCardSelections);
document.getElementById("cancel-pocketcard-selections").addEventListener("click", cancelPocketCardSelection);
document.getElementById("pocketcard-back-to-list").addEventListener("click", function () {
  document.getElementById("pocketcard-view").hidden = true;
  document.getElementById("pocketcard-list-view").hidden = false;
  renderPocketCardList();
  document.getElementById("pocketcard-list-heading").focus();
});
document.getElementById("pocketcard-cancel-editor").addEventListener("click", function () {
  pocketCardScreen.hidden = false;
  document.getElementById("pocketcard-editor").hidden = true;
  document.getElementById("pocketcard-view").hidden = true;
  document.getElementById("pocketcard-list-view").hidden = false;
  renderPocketCardList("PocketCard changes were discarded.");
});
document.getElementById("pocketcard-back-to-record").addEventListener("click", function () {
  if (pocketCardSelectionMode) cancelPocketCardSelection();
  returnToPatientRecord();
});
function showRecordError(message) {
  var node = document.getElementById("record-error");
  node.hidden = false;
  node.textContent = message;
}
