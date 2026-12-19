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
  var activeUtterance = null;
  var startTimer;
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
    speakButton.disabled = !enabled || !selectedText || speaking;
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
    window.clearTimeout(startTimer);
    if (supported && (speaking || window.speechSynthesis.speaking || window.speechSynthesis.pending)) {
      window.speechSynthesis.cancel();
    }
    activeUtterance = null;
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
    if (!enabled || !selectedText || speaking) return;
    // Start directly from the click. Cancelling an idle speech engine here can
    // cause some browsers to discard the next utterance.
    var version = ++speechVersion;
    var chunks = speechChunks(selectedText);
    speaking = true;
    status.textContent = "Starting speech…";
    updateControls();

    function fail(message) {
      if (version !== speechVersion) return;
      stopSpeaking();
      status.textContent = message;
    }

    function speakNext() {
      if (version !== speechVersion) return;
      window.clearTimeout(startTimer);
      activeUtterance = null;
      if (!chunks.length) {
        speaking = false;
        status.textContent = "Finished speaking.";
        updateControls();
        return;
      }

      var utterance = new window.SpeechSynthesisUtterance(chunks.shift());
      activeUtterance = utterance;
      utterance.lang = document.documentElement.lang || "en";
      utterance.onstart = function () {
        if (version !== speechVersion) return;
        window.clearTimeout(startTimer);
        status.textContent = "Speaking selected text.";
      };
      utterance.onend = speakNext;
      utterance.onerror = function (event) {
        if (version !== speechVersion) return;
        var reason = event.error === "not-allowed"
          ? "The browser did not allow speech. Choose Speak selection again."
          : event.error === "voice-unavailable" || event.error === "language-unavailable"
            ? "No suitable speech voice is available on this device."
            : "Speech could not be played. Check your device's speech output and try again.";
        fail(reason);
      };
      startTimer = window.setTimeout(function () {
        fail("Speech did not start. Check your device's speech output and try again.");
      }, 8000);
      try {
        if (window.speechSynthesis.paused) window.speechSynthesis.resume();
        window.speechSynthesis.speak(utterance);
      } catch (error) {
        fail("Speech could not be started in this browser.");
      }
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
  document.addEventListener("pointerup", function () { window.setTimeout(readSelection, 0); });
  document.addEventListener("keyup", function () { window.setTimeout(readSelection, 0); });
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
