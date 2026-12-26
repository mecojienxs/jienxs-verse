/* JIENXS VERSE — workspace interactions */
(() => {
  "use strict";

  const $ = (selector) => document.querySelector(selector);
  const preview = {
    reference: $("#previewReference"),
    text: $("#previewText"),
    version: $("#previewVersion")
  };
  const program = {
    reference: $("#programReference"),
    text: $("#programText"),
    version: $("#programVersion")
  };

  const toolTitle = $("#toolTitle");
  const toolContent = $("#toolContent");
  const statusMessage = $("#statusMessage");
  const nav = $("#workspaceNav");
  const menuToggle = $("#menuToggle");

  let programWindow = null;
  let speechRecognition = null;
  let currentMediaUrl = null;
  let currentMediaType = null;

  const setStatus = (message) => {
    statusMessage.textContent = message;
  };

  function getPreviewContent() {
    return {
      reference: preview.reference.textContent,
      text: preview.text.textContent,
      version: preview.version.textContent
    };
  }

  function getProgramContent() {
    return {
      reference: program.reference.textContent,
      text: program.text.textContent,
      version: program.version.textContent
    };
  }

  function setProgramContent(content) {
    program.reference.textContent = content.reference || "";
    program.text.textContent = content.text || "Ready when you are.";
    program.version.textContent = content.version || "";
    syncProgramWindow();
  }

  function projectPreview() {
    setProgramContent(getPreviewContent());
    setStatus("Preview has been sent to Program.");
  }

  function cutToPreview() {
    projectPreview();
    setStatus("CUT complete — Preview is now live.");
  }

  function fadeToPreview() {
    const canvas = $("#programCanvas");
    canvas.classList.add("is-fading");
    window.setTimeout(() => {
      projectPreview();
      canvas.classList.remove("is-fading");
      setStatus("FADE complete — Preview is now live.");
    }, 420);
  }

  function switchScreens() {
    const oldPreview = getPreviewContent();
    const oldProgram = getProgramContent();

    preview.reference.textContent = oldProgram.reference;
    preview.text.textContent = oldProgram.text;
    preview.version.textContent = oldProgram.version;

    setProgramContent(oldPreview);
    setStatus("SWITCH complete — Preview and Program have been swapped.");
  }

  $("#projectButton").addEventListener("click", projectPreview);
  $("#cutButton").addEventListener("click", cutToPreview);
  $("#fadeButton").addEventListener("click", fadeToPreview);
  $("#switchButton").addEventListener("click", switchScreens);

  const panelTemplates = {
    home: {
      title: "Welcome to JIENXS VERSE",
      html: `
        <p>Your Bible reading and projection workspace is ready.</p>
        <p class="muted small">Choose Bible to prepare a passage, Voice to try spoken studio commands, or Images and Videos to temporarily bring local media into your presentation.</p>`
    },
    bible: {
      title: "Bible reading",
      html: `
        <p>Enter a Bible reference to prepare it for the Preview screen.</p>
        <div class="form-row">
          <label for="bibleReference">Book, chapter and verse</label>
          <input id="bibleReference" class="studio-input" type="text" placeholder="Example: John 3:16" value="John 3:16">
        </div>
        <div class="form-row">
          <label for="bibleTranslation">Translation</label>
          <select id="bibleTranslation" class="studio-input">
            <option value="KJV">King James Version (KJV)</option>
            <option value="WEB">World English Bible (WEB)</option>
          </select>
        </div>
        <button class="gold-action" id="prepareBible" type="button">Prepare in Preview</button>
        <p class="muted small" id="bibleNotice">The Bible text library and translation selector will be connected in the next development step. This first build prepares the reference and studio workflow.</p>`
    },
    voice: {
      title: "Voice command centre",
      html: `
        <p>Use your microphone to control Bible navigation and the studio. Voice recognition requires a supported browser and an internet connection.</p>
        <button class="gold-action" id="startVoice" type="button">🎙 Start listening</button>
        <p class="voice-status" id="voiceStatus" role="status">Microphone is off.</p>
        <p class="muted small">Try commands such as “Project”, “Cut”, “Fade”, “Switch”, “Open John 3:16”, “Next verse” or “Previous verse”.</p>`
    },
    images: {
      title: "Import an image",
      html: `
        <p>Select an image from your device to display temporarily in the Preview screen. The image is not uploaded to a server or saved in a database.</p>
        <label class="file-picker" for="imageFile">Choose image from device</label>
        <input class="visually-hidden" id="imageFile" type="file" accept="image/*">
        <div id="mediaPreview" class="media-preview"><span>Your selected image will appear here.</span></div>
        <button class="gold-action" id="clearMedia" type="button">Clear imported media</button>`
    },
    videos: {
      title: "Import a video",
      html: `
        <p>Select a video from your device for temporary playback in the Preview screen. It is not uploaded or stored by JIENXS VERSE.</p>
        <label class="file-picker" for="videoFile">Choose video from device</label>
        <input class="visually-hidden" id="videoFile" type="file" accept="video/*">
        <div id="mediaPreview" class="media-preview"><span>Your selected video will appear here.</span></div>
        <button class="gold-action" id="clearMedia" type="button">Clear imported media</button>`
    },
    settings: {
      title: "Studio settings",
      html: `
        <p>Adjust the presentation text size. Your current theme remains the JIENXS VERSE purple, gold and cream design.</p>
        <div class="form-row">
          <label for="textScale">Presentation text size</label>
          <select id="textScale" class="studio-input">
            <option value="small">Small</option>
            <option value="normal" selected>Normal</option>
            <option value="large">Large</option>
            <option value="extra-large">Extra large</option>
          </select>
        </div>
        <button class="gold-action" id="applySettings" type="button">Apply settings</button>
        <p class="muted small">External display: open the Program window and move it to your projector or TV using your computer's extended-display settings.</p>`
    }
  };

  function addDynamicStyles() {
    const style = document.createElement("style");
    style.textContent = `
      .form-row{display:grid;gap:7px;max-width:520px;margin:14px 0}
      .form-row label{font-size:12px;font-weight:700;color:var(--purple)}
      .studio-input{width:100%;max-width:520px;padding:12px 13px;border:1px solid var(--line);border-radius:9px;background:#fff;color:var(--ink);font:inherit}
      .gold-action,.file-picker{display:inline-flex;align-items:center;justify-content:center;margin:8px 8px 8px 0;padding:11px 16px;border:1px solid #b9975c;border-radius:9px;background:var(--gold);color:var(--purple);font-weight:700;font-size:12px;cursor:pointer;text-decoration:none}
      .gold-action:hover,.file-picker:hover{background:var(--gold-light)}
      .voice-status{padding:10px 12px;background:#f5f0e8;border-radius:8px;color:var(--purple);font-size:12px}
      .media-preview{min-height:150px;max-width:620px;margin:12px 0;padding:12px;display:grid;place-items:center;border:1px dashed #cdbd9f;border-radius:10px;background:#faf7f0;color:var(--muted);overflow:hidden}
      .media-preview img,.media-preview video{display:block;max-width:100%;max-height:360px;border-radius:7px}
      .visually-hidden{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}
      #programCanvas.is-fading{animation:programFade .42s ease}
      @keyframes programFade{0%{opacity:1}50%{opacity:.18}100%{opacity:1}}
      .display-canvas.text-small .verse-text{font-size:18px}
      .display-canvas.text-large .verse-text{font-size:clamp(27px,3vw,36px)}
      .display-canvas.text-extra-large .verse-text{font-size:clamp(32px,4vw,46px)}
    `;
    document.head.appendChild(style);
  }

  function clearImportedMedia() {
    if (currentMediaUrl) URL.revokeObjectURL(currentMediaUrl);
    currentMediaUrl = null;
    currentMediaType = null;
    const canvas = $("#previewCanvas");
    const oldMedia = canvas.querySelector(".imported-media");
    if (oldMedia) oldMedia.remove();
    const ref = canvas.querySelector(".verse-reference");
    const verse = canvas.querySelector(".verse-text");
    const version = canvas.querySelector(".verse-version");
    if (ref) ref.hidden = false;
    if (verse) verse.hidden = false;
    if (version) version.hidden = false;
    const mediaBox = $("#mediaPreview");
    if (mediaBox) mediaBox.innerHTML = "<span>Your selected media will appear here.</span>";
    setStatus("Imported media cleared from this session.");
  }

  function showImportedMedia(file, type) {
    if (!file) return;
    clearImportedMedia();
    currentMediaUrl = URL.createObjectURL(file);
    currentMediaType = type;

    const canvas = $("#previewCanvas");
    const media = type === "image" ? document.createElement("img") : document.createElement("video");
    media.className = "imported-media";
    media.src = currentMediaUrl;
    media.alt = type === "image" ? "Imported presentation image" : "Imported presentation video";
    if (type === "video") {
      media.controls = true;
      media.playsInline = true;
    }
    media.style.cssText = "max-width:90%;max-height:210px;object-fit:contain;border-radius:8px;margin:12px auto";
    canvas.appendChild(media);
    ["#previewReference", "#previewText", "#previewVersion"].forEach((selector) => {
      const el = $(selector);
      if (el) el.hidden = true;
    });
    const mediaBox = $("#mediaPreview");
    if (mediaBox) {
      mediaBox.innerHTML = "";
      const clone = media.cloneNode(true);
      clone.controls = type === "video";
      mediaBox.appendChild(clone);
    }
    setStatus(`${type === "image" ? "Image" : "Video"} imported temporarily into Preview. Use PROJECT, CUT or FADE to display it.`);
  }

  function runVoiceCommand(rawCommand) {
    const command = rawCommand.toLowerCase().trim();
    if (!command) return;

    if (/\b(project|go live|send live)\b/.test(command)) return projectPreview();
    if (/\b(cut)\b/.test(command)) return cutToPreview();
    if (/\b(fade)\b/.test(command)) return fadeToPreview();
    if (/\b(switch|swap)\b/.test(command)) return switchScreens();

    const openMatch = command.match(/(?:open|show|go to|display)\s+(.+)/);
    if (openMatch) {
      const reference = openMatch[1].replace(/\b(bible|verse|chapter)\b/g, "").trim();
      const referenceField = $("#bibleReference");
      if (referenceField) referenceField.value = reference;
      preview.reference.textContent = reference;
      preview.text.textContent = "Bible text will appear when the licensed Bible text library is connected.";
      preview.version.textContent = "BIBLE TEXT CONNECTION PENDING";
      setStatus(`Bible reference prepared in Preview: ${reference}`);
      return;
    }

    if (/\b(next verse|previous verse|next chapter|previous chapter)\b/.test(command)) {
      setStatus("Navigation command recognised. Bible verse navigation will be connected with the Bible text library.");
      return;
    }
    if (/\b(stop listening|stop voice)\b/.test(command) && speechRecognition) {
      speechRecognition.stop();
      return;
    }
    setStatus(`Voice command heard: “${rawCommand}”. No matching studio action was found.`);
  }

  function startVoiceRecognition() {
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const voiceStatus = $("#voiceStatus");
    if (!Recognition) {
      voiceStatus.textContent = "Voice recognition is not available in this browser. Try a supported version of Chrome, or use the manual controls.";
      return;
    }
    if (speechRecognition) {
      speechRecognition.stop();
      speechRecognition = null;
    }
    speechRecognition = new Recognition();
    speechRecognition.lang = "en-NG";
    speechRecognition.continuous = true;
    speechRecognition.interimResults = false;
    speechRecognition.onstart = () => {
      voiceStatus.textContent = "Listening… Speak a studio command.";
      setStatus("Voice control is listening.");
    };
    speechRecognition.onresult = (event) => {
      const result = event.results[event.results.length - 1][0].transcript;
      voiceStatus.textContent = `Heard: “${result}”`;
      runVoiceCommand(result);
    };
    speechRecognition.onerror = (event) => {
      voiceStatus.textContent = `Voice recognition issue: ${event.error}. You can still use the manual buttons.`;
    };
    speechRecognition.onend = () => {
      if (voiceStatus && voiceStatus.textContent.startsWith("Listening")) {
        voiceStatus.textContent = "Listening stopped. Tap Start listening to try again.";
      }
    };
    try {
      speechRecognition.start();
    } catch (error) {
      voiceStatus.textContent = "Could not start the microphone. Check browser microphone permission and try again.";
    }
  }

  function renderTool(panelName) {
    const panel = panelTemplates[panelName] || panelTemplates.home;
    toolTitle.textContent = panel.title;
    toolContent.innerHTML = panel.html;

    if (panelName === "bible") {
      $("#prepareBible").addEventListener("click", () => {
        const reference = $("#bibleReference").value.trim();
        const translation = $("#bibleTranslation").value;
        if (!reference) {
          $("#bibleNotice").textContent = "Please enter a Bible reference first.";
          return;
        }
        preview.reference.textContent = reference;
        preview.text.textContent = "Bible text will appear when the licensed Bible text library is connected.";
        preview.version.textContent = translation === "KJV" ? "KING JAMES VERSION" : "WORLD ENGLISH BIBLE";
        setStatus(`${reference} prepared in Preview. The Bible text library is the next connection step.`);
      });
    }

    if (panelName === "voice") $("#startVoice").addEventListener("click", startVoiceRecognition);
    if (panelName === "images") {
      $("#imageFile").addEventListener("change", (event) => showImportedMedia(event.target.files[0], "image"));
      $("#clearMedia").addEventListener("click", clearImportedMedia);
    }
    if (panelName === "videos") {
      $("#videoFile").addEventListener("change", (event) => showImportedMedia(event.target.files[0], "video"));
      $("#clearMedia").addEventListener("click", clearImportedMedia);
    }
    if (panelName === "settings") {
      $("#applySettings").addEventListener("click", () => {
        const size = $("#textScale").value;
        ["#previewCanvas", "#programCanvas"].forEach((selector) => {
          const canvas = $(selector);
          canvas.classList.remove("text-small", "text-large", "text-extra-large");
          if (size !== "normal") canvas.classList.add(`text-${size}`);
        });
        setStatus("Presentation text size updated.");
      });
    }
  }

  nav.addEventListener("click", (event) => {
    const button = event.target.closest(".nav-item");
    if (!button) return;
    nav.querySelectorAll(".nav-item").forEach((item) => item.classList.toggle("active", item === button));
    renderTool(button.dataset.panel);
    nav.classList.remove("open");
    menuToggle.setAttribute("aria-expanded", "false");
  });

  menuToggle.addEventListener("click", () => {
    const isOpen = nav.classList.toggle("open");
    menuToggle.setAttribute("aria-expanded", String(isOpen));
    menuToggle.setAttribute("aria-label", isOpen ? "Close navigation" : "Open navigation");
  });

  function programDocument() {
    return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>JIENXS VERSE — Program</title><style>
      *{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;background:radial-gradient(ellipse at center,#49315c,#21152e);color:#fffdf8;font-family:Georgia,serif;text-align:center;padding:5vw}
      main{max-width:1200px}.ref{color:#dfc99e;font:700 clamp(14px,2vw,24px) Arial,sans-serif;letter-spacing:2px;margin:0 0 24px}
      .verse{font-size:clamp(28px,5vw,64px);line-height:1.4;margin:0}.version{margin-top:30px;color:#c9bdcf;font:11px Arial,sans-serif;letter-spacing:3px}
      .hint{position:fixed;bottom:18px;color:#b7aabd;font:10px Arial,sans-serif;letter-spacing:2px}
    </style></head><body><main><p class="ref" id="ref"></p><p class="verse" id="verse">Ready when you are.</p><p class="version" id="version"></p></main><div class="hint">JIENXS VERSE</div></body></html>`;
  }

  function syncProgramWindow() {
    if (!programWindow || programWindow.closed) return;
    const content = getProgramContent();
    const ref = programWindow.document.getElementById("ref");
    const verse = programWindow.document.getElementById("verse");
    const version = programWindow.document.getElementById("version");
    if (ref && verse && version) {
      ref.textContent = content.reference;
      verse.textContent = content.text;
      version.textContent = content.version;
    }
  }

  $("#openProgram").addEventListener("click", () => {
    if (!programWindow || programWindow.closed) {
      programWindow = window.open("", "jienxsVerseProgram", "popup,width=1100,height=700");
      if (!programWindow) {
        setStatus("The browser blocked the Program window. Allow pop-ups for this site and try again.");
        return;
      }
      programWindow.document.open();
      programWindow.document.write(programDocument());
      programWindow.document.close();
    } else {
      programWindow.focus();
    }
    syncProgramWindow();
    setStatus("Program display opened. Move this window to your projector or second screen and use fullscreen.");
  });

  window.addEventListener("beforeunload", () => {
    if (currentMediaUrl) URL.revokeObjectURL(currentMediaUrl);
    if (speechRecognition) speechRecognition.stop();
  });

  addDynamicStyles();
  renderTool("home");
})();
