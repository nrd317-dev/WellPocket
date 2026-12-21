// Browse the SMART Health IT R4 sandbox's synthetic Patient records.
(function () {
  var endpoint = "https://r4.smarthealthit.org/Patient";
  var form = document.getElementById("patient-search");
  var nameInput = document.getElementById("patient-search-name");
  var results = document.getElementById("lookup-results");
  var status = document.getElementById("lookup-status");
  var more = document.getElementById("lookup-more");
  var nextUrl = "";
  var total = null;
  var seen = new Set();
  var controller;

  function patientName(patient) {
    var names = Array.isArray(patient.name) ? patient.name : [];
    var name = names.filter(function (item) { return item.use === "official"; })[0] || names[0];
    if (!name) return "Unnamed patient";
    return name.text || [(name.given || []).join(" "), name.family || ""].filter(Boolean).join(" ") || "Unnamed patient";
  }

  function addPatient(patient) {
    if (!patient.id || seen.has(patient.id)) return;
    seen.add(patient.id);
    var item = document.createElement("li");
    var button = document.createElement("button");
    var name = document.createElement("strong");
    var details = document.createElement("span");
    button.type = "button";
    name.textContent = patientName(patient);
    details.textContent = patient.birthDate ? "Born " + patient.birthDate : "Birth date not recorded";
    button.appendChild(name);
    button.appendChild(details);
    button.addEventListener("click", function () {
      signInAs(patient.id);
    });
    item.appendChild(button);
    results.appendChild(item);
  }

  async function loadPage(url, request) {
    more.disabled = true;
    status.textContent = "Loading synthetic patients…";
    try {
      var response = await fetch(url, { signal: request.signal, headers: { Accept: "application/fhir+json" } });
      if (!response.ok) throw new Error("Lookup failed");
      var bundle = await response.json();
      if (request !== controller) return;
      if (bundle.resourceType !== "Bundle") throw new Error("Unexpected response");
      (bundle.entry || []).forEach(function (entry) {
        if (entry.resource && entry.resource.resourceType === "Patient") addPatient(entry.resource);
      });
      if (typeof bundle.total === "number") total = bundle.total;
      var next = (bundle.link || []).filter(function (link) { return link.relation === "next"; })[0];
      nextUrl = next && next.url ? new URL(next.url, response.url || url).href : "";
      status.textContent = seen.size
        ? "Showing " + seen.size + (total == null ? "" : " of " + total) + " synthetic patients."
        : "No matching synthetic patients were returned.";
      more.textContent = "Load more patients";
      more.hidden = !nextUrl;
    } catch (error) {
      if (request !== controller || error.name === "AbortError") return;
      status.textContent = "The sandbox patient lookup could not be loaded. Try again or open the sandbox patient browser.";
      more.textContent = "Retry lookup";
      more.hidden = false;
    } finally {
      if (request === controller) more.disabled = false;
    }
  }

  function search() {
    if (controller) controller.abort();
    controller = new AbortController();
    seen = new Set();
    total = null;
    results.textContent = "";
    var url = new URL(endpoint);
    url.searchParams.set("_count", "50");
    var name = nameInput.value.trim();
    if (name) url.searchParams.set("name", name);
    nextUrl = url.href;
    more.hidden = true;
    loadPage(nextUrl, controller);
  }

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    search();
  });
  more.addEventListener("click", function () {
    if (nextUrl && controller) loadPage(nextUrl, controller);
  });
  search();
}());
