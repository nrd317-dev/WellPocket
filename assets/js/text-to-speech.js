// Read text that the user explicitly selects on the patient or PocketCard screen.
(function () {
  var record = document.getElementById("record");
  var toggle = document.getElementById("text-to-speech-toggle");
  var help = document.getElementById("text-to-speech-help");
  var toolbar = document.getElementById("speech-toolbar");
  var status = document.getElementById("speech-status");
  var speakButton = document.getElementById("speak-selection");
  var stopButton = document.getElementById("stop-speech");
  var settings = document.getElementById("accessibility-settings");
  var supported = "speechSynthesis" in window && typeof window.SpeechSynthesisUtterance === "function";
  var enabled = false;
  var selectedText = "";
  var speaking = false;
  var speechVersion = 0;
  var toolbarPointer = false;
  var pointerTimer;

  try {
    enabled = supported && localStorage.getItem("wellpocket-text-to-speech") === "true";
  } catch (error) {
    // The setting still works for this page if storage is unavailable.
  }

  function updateControls() {
    toggle.setAttribute("aria-pressed", String(enabled));
    toggle.textContent = "Text to speech: " + (enabled ? "On" : "Off");
    toolbar.hidden = !enabled;
    record.classList.toggle("speech-enabled", enabled);
    speakButton.disabled = !enabled || !selectedText;
    stopButton.disabled = !speaking;
  }

  function setSelection(text) {
    selectedText = (text || "").replace(/\s+/g, " ").trim();
    if (!speaking) {
      var message = selectedText ? "Text selected. Choose Speak selection to hear it." :
        "Select text on the page, then choose Speak selection.";
      if (status.textContent !== message) status.textContent = message;
    }
    updateControls();
  }

  function readSelection() {
    if (!enabled || record.hidden || settings.open) return;
    var active = document.activeElement;
    if (active && record.contains(active) &&
        (active.tagName === "TEXTAREA" || (active.tagName === "INPUT" && active.type === "text")) &&
        active.selectionStart != null && active.selectionEnd > active.selectionStart) {
      setSelection(active.value.slice(active.selectionStart, active.selectionEnd));
      return;
    }

    var selection = window.getSelection();
    if (selection && selection.rangeCount && !selection.isCollapsed) {
      var range = selection.getRangeAt(0);
      if (record.contains(range.commonAncestorContainer) &&
          !range.intersectsNode(toolbar) && !range.intersectsNode(settings)) {
        setSelection(selection.toString());
        return;
      }
    }

    // Keep the selection while focus moves to the speech controls.
    if (!toolbarPointer && !toolbar.contains(document.activeElement)) setSelection("");
  }

  function stopSpeaking(message) {
    speechVersion += 1;
    if (supported) window.speechSynthesis.cancel();
    speaking = false;
    if (message) status.textContent = message;
    updateControls();
  }

  function speechChunks(text) {
    var chunks = [];
    while (text.length > 200) {
      var split = text.lastIndexOf(" ", 200);
      if (split < 1) split = 200;
      chunks.push(text.slice(0, split));
      text = text.slice(split).trimStart();
    }
    if (text) chunks.push(text);
    return chunks;
  }

  function speakSelection() {
    if (!enabled || !selectedText) return;
    stopSpeaking();
    var version = speechVersion;
    var chunks = speechChunks(selectedText);
    speaking = true;
    status.textContent = "Speaking selected text.";
    updateControls();

    function speakNext() {
      if (version !== speechVersion) return;
      if (!chunks.length) {
        speaking = false;
        status.textContent = "Finished speaking.";
        updateControls();
        return;
      }
      var utterance = new SpeechSynthesisUtterance(chunks.shift());
      utterance.lang = document.documentElement.lang || "en";
      utterance.onend = speakNext;
      utterance.onerror = function () {
        if (version !== speechVersion) return;
        speaking = false;
        status.textContent = "Speech could not be played in this browser.";
        updateControls();
      };
      window.speechSynthesis.speak(utterance);
    }

    speakNext();
  }

  if (!supported) {
    toggle.disabled = true;
    help.textContent = "Text to speech is unavailable in this browser.";
  }

  toggle.addEventListener("click", function () {
    if (!supported) return;
    enabled = !enabled;
    if (!enabled) {
      stopSpeaking();
      selectedText = "";
    }
    try {
      localStorage.setItem("wellpocket-text-to-speech", String(enabled));
    } catch (error) {
      // Keep the current setting for this page.
    }
    updateControls();
  });

  document.addEventListener("selectionchange", readSelection);
  document.addEventListener("select", readSelection, true);
  document.addEventListener("input", function () {
    if (enabled && !toolbar.contains(document.activeElement)) readSelection();
  });
  document.addEventListener("pointerdown", function (event) {
    toolbarPointer = toolbar.contains(event.target);
    window.clearTimeout(pointerTimer);
    if (toolbarPointer) {
      pointerTimer = window.setTimeout(function () { toolbarPointer = false; }, 1000);
    } else if (enabled) {
      setSelection("");
    }
  });
  toolbar.addEventListener("mousedown", function (event) {
    // Preserve a mouse selection when the user clicks Speak selection.
    if (event.target.closest("button")) event.preventDefault();
  });
  document.addEventListener("focusin", function (event) {
    if (enabled && !toolbar.contains(event.target) &&
        event.target !== document.body && event.target !== record &&
        !event.target.matches("textarea, input[type='text']")) {
      setSelection("");
    }
  });
  settings.addEventListener("close", function () { setSelection(""); });
  speakButton.addEventListener("click", speakSelection);
  stopButton.addEventListener("click", function () { stopSpeaking("Speech stopped."); });
  window.addEventListener("pagehide", function () { stopSpeaking(); });
  updateControls();
})();
