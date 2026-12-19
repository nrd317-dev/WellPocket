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

// Build a short, local summary for saved cards and QR-shared cards.
function createPocketCardSummary(card) {
  var section = document.createElement("section");
  section.className = "pocketcard-summary";
  section.setAttribute("aria-label", "PocketCard summary");
  var heading = document.createElement("h3");
  heading.textContent = "PocketCard summary";
  section.appendChild(heading);

  function joinPhrases(values) {
    if (values.length < 2) return values[0] || "";
    if (values.length === 2) return values.join(" and ");
    return values.slice(0, -1).join(", ") + ", and " + values[values.length - 1];
  }

  function inlineText(value) {
    return typeof value === "string" ? value.replace(/\s+/g, " ").trim().replace(/[.!?]+$/, "") : "";
  }

  var descriptions = {
    "Patient flags": "patient flags including ",
    "Mobility aids and devices": "mobility aids and devices including ",
    "Conditions": "recorded conditions including ",
    "Allergies": "recorded allergies including ",
    "Active prescriptions": "active prescriptions for ",
    "Detected issues": "detected issues including ",
    "Vision prescriptions": "vision prescriptions including "
  };
  var groups = new Map();
  var recordedDetails = [];
  var items = Array.isArray(card.items) ? card.items : [];
  items.forEach(function (entry) {
    if (!entry) return;
    var group = inlineText(entry.group) || "Accommodations";
    var name = inlineText(entry.name) || "Accommodation";
    if (!groups.has(group)) groups.set(group, []);
    groups.get(group).push(name);
    var detail = inlineText(entry.detail).replace(/\s*·\s*/g, ", ");
    if (detail) recordedDetails.push("for " + name + ", the record notes " + detail);
  });

  var topics = [];
  groups.forEach(function (names, group) {
    var prefix = Object.prototype.hasOwnProperty.call(descriptions, group)
      ? descriptions[group] : group.toLowerCase() + " including ";
    topics.push(prefix + joinPhrases(names));
  });

  var sentences = [];
  if (topics.length) sentences.push("This PocketCard brings together " + joinPhrases(topics) + ".");
  var notes = inlineText(card.details);
  if (recordedDetails.length) {
    var detailSentence = joinPhrases(recordedDetails);
    if (notes) detailSentence += ", and the card adds the note “" + notes + "”";
    sentences.push(detailSentence.charAt(0).toUpperCase() + detailSentence.slice(1) + ".");
  } else if (notes) {
    sentences.push("The card’s additional notes say “" + notes + "”.");
  }
  if (!sentences.length) sentences.push("This PocketCard has no selected records or additional notes yet.");

  var paragraph = document.createElement("p");
  paragraph.textContent = sentences.join(" ");
  section.appendChild(paragraph);
  return section;
}
