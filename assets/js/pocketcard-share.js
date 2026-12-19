// Create and read a portable snapshot of a saved PocketCard.
var PocketCardShare = (function () {
  function base64Url(bytes) {
    var binary = "";
    for (var i = 0; i < bytes.length; i += 8192) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + 8192));
    }
    return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }

  function fromBase64Url(value) {
    var base64 = value.replace(/-/g, "+").replace(/_/g, "/");
    while (base64.length % 4) base64 += "=";
    var binary = atob(base64);
    var bytes = new Uint8Array(binary.length);
    for (var i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
  }

  async function createLink(card, pageUrl) {
    var items = (Array.isArray(card.items) ? card.items : []).filter(Boolean).map(function (item) {
      return [item.group || "", item.name || "", item.detail || ""];
    });
    var snapshot = { n: card.name || "PocketCard", d: card.details || "", a: items };
    var bytes = new TextEncoder().encode(JSON.stringify(snapshot));
    var format = "j";
    if (typeof CompressionStream !== "undefined") {
      try {
        var stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream("deflate"));
        var compressed = new Uint8Array(await new Response(stream).arrayBuffer());
        if (compressed.length < bytes.length) {
          bytes = compressed;
          format = "z";
        }
      } catch (error) {
        // Use the plain snapshot if compression is unavailable.
      }
    }
    var url = new URL("./pocketcard.html", pageUrl);
    url.hash = "card=" + format + base64Url(bytes);
    return url.href;
  }

  async function readLink(hash) {
    if (hash.indexOf("#card=") !== 0) throw new Error("Missing card");
    var encoded = hash.slice(6);
    var format = encoded.charAt(0);
    var bytes = fromBase64Url(encoded.slice(1));
    if (format === "z") {
      if (typeof DecompressionStream === "undefined") throw new Error("Browser update needed");
      var stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate"));
      bytes = new Uint8Array(await new Response(stream).arrayBuffer());
    } else if (format !== "j") {
      throw new Error("Unknown card format");
    }
    var snapshot = JSON.parse(new TextDecoder().decode(bytes));
    if (!snapshot || typeof snapshot.n !== "string" || !Array.isArray(snapshot.a)) throw new Error("Invalid card");
    return snapshot;
  }

  return { createLink: createLink, readLink: readLink };
}());

// Render a shared card on the standalone phone page.
function renderSharedPocketCard() {
  var content = document.getElementById("shared-pocketcard-content");
  if (!content) return;
  var status = document.getElementById("shared-pocketcard-status");
  var heading = document.getElementById("shared-pocketcard-name");
  content.textContent = "";
  heading.textContent = "";
  status.textContent = "Opening PocketCard…";
  PocketCardShare.readLink(window.location.hash).then(function (card) {
    heading.textContent = card.n;
    content.appendChild(createPocketCardSummary({
      details: card.d,
      items: card.a.filter(Array.isArray).map(function (entry) {
        return { group: entry[0], name: entry[1], detail: entry[2] };
      })
    }));
    var list = document.createElement("ul");
    list.className = "pocketcard-view-list";
    function addBubble(group, name, detail, isDetails) {
      var item = document.createElement("li");
      var label = document.createElement("span");
      item.className = "pocketcard-view-item" + (isDetails ? " pocketcard-view-details" : "");
      label.className = "pocketcard-view-group";
      label.textContent = group;
      item.appendChild(label);
      if (name) {
        var title = document.createElement("span");
        title.className = "item-title";
        title.textContent = name;
        item.appendChild(title);
      }
      if (detail) {
        var text = document.createElement("span");
        text.className = "item-detail";
        text.textContent = detail;
        item.appendChild(text);
      }
      list.appendChild(item);
    }
    if (typeof card.d === "string" && card.d.trim()) addBubble("Additional details", "", card.d, true);
    card.a.forEach(function (entry) {
      if (!Array.isArray(entry)) return;
      addBubble(entry[0] || "Accommodation", entry[1] || "Accommodation", entry[2] || "", false);
    });
    if (list.children.length) content.appendChild(list);
    status.textContent = "";
  }).catch(function () {
    status.textContent = "This PocketCard couldn't be opened. Scan the code again or try an updated browser.";
  });
}

document.addEventListener("DOMContentLoaded", renderSharedPocketCard);
window.addEventListener("hashchange", renderSharedPocketCard);

// Build the same summary for saved cards and cards opened from a QR code.
function createPocketCardSummary(card) {
  var section = document.createElement("section");
  section.className = "pocketcard-summary";
  section.setAttribute("aria-label", "PocketCard summary");
  var heading = document.createElement("h3");
  heading.textContent = "PocketCard summary";
  section.appendChild(heading);

  var grid = document.createElement("div");
  grid.className = "pocketcard-summary-grid";
  var groups = new Map();
  var items = Array.isArray(card.items) ? card.items : [];
  items.forEach(function (entry) {
    if (!entry) return;
    var group = entry.group || "Accommodations";
    if (!groups.has(group)) groups.set(group, []);
    groups.get(group).push(entry);
  });

  if (typeof card.details === "string" && card.details.trim()) {
    var details = document.createElement("div");
    details.className = "pocketcard-summary-details";
    var label = document.createElement("h4");
    label.textContent = "Additional details";
    var text = document.createElement("p");
    text.textContent = card.details;
    details.appendChild(label);
    details.appendChild(text);
    section.appendChild(details);
  }

  groups.forEach(function (entries, group) {
    var block = document.createElement("div");
    var label = document.createElement("h4");
    label.textContent = group;
    var list = document.createElement("ul");
    entries.forEach(function (entry) {
      var item = document.createElement("li");
      var name = document.createElement("strong");
      name.textContent = entry.name || "Accommodation";
      item.appendChild(name);
      if (entry.detail) {
        var detail = document.createElement("span");
        detail.className = "pocketcard-summary-detail";
        detail.textContent = entry.detail;
        item.appendChild(detail);
      }
      list.appendChild(item);
    });
    block.appendChild(label);
    block.appendChild(list);
    grid.appendChild(block);
  });
  if (groups.size) section.appendChild(grid);
  if (!groups.size && !(typeof card.details === "string" && card.details.trim())) {
    var empty = document.createElement("p");
    empty.textContent = "No accommodations or additional details recorded.";
    section.appendChild(empty);
  }
  return section;
}
