/* JIENXS VERSE — Studio controls
   Bible text: bible-api.com (KJV / WEB). Internet is required for Bible lookup.
   Media files are selected locally and are not uploaded to a server.
*/
(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const byTool = (name) => document.querySelector(`[data-tool="${name}"]`);
  const panels = [...document.querySelectorAll("[data-panel]")];

  const BOOKS = [
    "Genesis","Exodus","Leviticus","Numbers","Deuteronomy","Joshua","Judges","Ruth",
    "1 Samuel","2 Samuel","1 Kings","2 Kings","1 Chronicles","2 Chronicles","Ezra",
    "Nehemiah","Esther","Job","Psalms","Proverbs","Ecclesiastes","Song of Solomon",
    "Isaiah","Jeremiah","Lamentations","Ezekiel","Daniel","Hosea","Joel","Amos",
    "Obadiah","Jonah","Micah","Nahum","Habakkuk","Zephaniah","Haggai","Zechariah",
    "Malachi","Matthew","Mark","Luke","John","Acts","Romans","1 Corinthians",
    "2 Corinthians","Galatians","Ephesians","Philippians","Colossians",
    "1 Thessalonians","2 Thessalonians","1 Timothy","2 Timothy","Titus","Philemon",
    "Hebrews","James","1 Peter","2 Peter","1 John","2 John","3 John","Jude","Revelation"
  ];

  const state = {
    activeTool: "home",
    preview: null,
    program: null,
    currentBook: "",
    currentChapter: 1,
    currentVerse: null,
    currentReference: "",
    translation: "KJV",
    voiceActive: false,
    recognition: null,
    recognitionRestartTimer: null,
    programWindow: null,
    imageUrl: null,
    videoUrl: null,
    mediaSlots: { image: Array(5).fill(null), video: Array(5).fill(null) },
    displaySize: "large",
    displayAlignment: "center"
  };

  const safeText = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);

  function setNotice(message, isError = false) {
    const notice = $("productionNotice");
    if (notice) {
      notice.textContent = message;
      notice.classList.toggle("is-error", Boolean(isError));
    }
  }

  function setStudioStatus(message, active = false) {
    if ($("studioStatusText")) $("studioStatusText").textContent = message;
    if ($("studioStatusDot")) {
      $("studioStatusDot").style.background = active ? "#85B99A" : "#C5A46A";
    }
  }

  function activateTool(name) {
    if (!panels.some((panel) => panel.dataset.panel === name)) return;

    // Voice control stays active while moving between workspace panels.

    state.activeTool = name;
    document.querySelectorAll(".nav-item").forEach((button) => {
      const active = button.dataset.tool === name;
      button.classList.toggle("is-active", active);
      if (active) button.setAttribute("aria-current", "page");
      else button.removeAttribute("aria-current");
    });

    panels.forEach((panel) => {
      panel.hidden = panel.dataset.panel !== name;
    });

    const titles = {
      home: ["Studio overview", "Prepare your Bible content, preview it, and send it live."],
      bible: ["Bible", "Choose a translation and passage to prepare for projection."],
      voice: ["Voice control", "Control the studio with voice while Preview and Program remain visible."],
      images: ["Images", "Choose a local image to use in your presentation."],
      videos: ["Videos", "Choose a local video to use in your presentation."],
      settings: ["Settings", "Adjust the way content appears on the presentation screens."]
    };
    const title = titles[name] || titles.home;
    if ($("workspaceTitle")) $("workspaceTitle").textContent = title[0];
    if ($("workspaceDescription")) $("workspaceDescription").textContent = title[1];

    if (name === "voice") startVoiceControl();
  }

  document.querySelectorAll("[data-tool]").forEach((button) => {
    button.addEventListener("click", () => activateTool(button.dataset.tool));
  });
  document.querySelectorAll("[data-tool-link]").forEach((link) => {
    link.addEventListener("click", (event) => {
      event.preventDefault();
      activateTool(link.dataset.toolLink);
    });
  });

  function selectedTranslation() {
    return $("translationSelect")?.value?.toLowerCase() || "kjv";
  }

  function updateBibleFields(book, chapter, verse) {
    if (book && $("bookSelect")) $("bookSelect").value = book;
    if (chapter && $("chapterInput")) $("chapterInput").value = String(chapter);
    if (verse && $("verseInput")) $("verseInput").value = String(verse);
  }

  function showPassageMessage(message, isError = false) {
    const result = $("passageResult");
    if (!result) return;
    result.replaceChildren();
    const p = document.createElement("p");
    p.className = isError ? "empty-state is-error" : "empty-state";
    p.textContent = message;
    result.appendChild(p);
  }

  async function fetchPassage(reference, translation = selectedTranslation()) {
    const url = `https://bible-api.com/${encodeURIComponent(reference)}?translation=${encodeURIComponent(translation)}`;
    const response = await fetch(url, { headers: { "Accept": "application/json" } });
    const contentType = response.headers.get("content-type") || "";
    if (!contentType.includes("application/json")) {
      throw new Error("The Bible service returned an unexpected response. Please try again.");
    }
    const data = await response.json();
    if (!response.ok || data.error) {
      throw new Error(data.error || "That Bible passage could not be found.");
    }
    if (!Array.isArray(data.verses) || data.verses.length === 0) {
      throw new Error("No verse text was returned for that passage.");
    }
    return data;
  }

  function makeBibleContent(data) {
    const verses = data.verses.map((verse) => ({
      number: verse.verse,
      text: String(verse.text || "").replace(/\s+/g, " ").trim()
    }));
    return {
      type: "bible",
      label: data.reference || state.currentReference,
      reference: data.reference || state.currentReference,
      translationName: data.translation_name || state.translation,
      translationId: data.translation_id || state.translation.toLowerCase(),
      verses
    };
  }

  function renderPassageResult(content) {
    const result = $("passageResult");
    if (!result) return;
    result.replaceChildren();

    const heading = document.createElement("strong");
    heading.textContent = `${content.reference} · ${content.translationName}`;
    heading.className = "passage-heading";
    result.appendChild(heading);

    const body = document.createElement("div");
    body.className = "passage-text";
    body.style.marginTop = "10px";
    body.style.lineHeight = "1.75";
    body.style.whiteSpace = "normal";
    body.textContent = content.verses.map((verse) => `${verse.number}. ${verse.text}`).join(" ");
    result.appendChild(body);
  }

  async function loadReference(reference, options = {}) {
    const normalized = String(reference || "").trim();
    if (!normalized) {
      setNotice("Choose a Bible book and passage first.", true);
      return false;
    }

    const openButton = $("openPassageButton");
    if (openButton) {
      openButton.disabled = true;
      openButton.textContent = "Loading…";
    }
    showPassageMessage(`Loading ${normalized}…`);
    setNotice(`Loading ${normalized}…`);

    try {
      const translation = selectedTranslation();
      const data = await fetchPassage(normalized, translation);
      const content = makeBibleContent(data);
      const first = data.verses[0];

      state.translation = translation.toUpperCase();
      state.currentReference = data.reference || normalized;
      state.currentBook = first.book_name || state.currentBook;
      state.currentChapter = Number(first.chapter) || state.currentChapter;
      state.currentVerse = options.chapterOnly ? null : (Number(first.verse) || 1);

      updateBibleFields(state.currentBook, state.currentChapter, state.currentVerse || 1);
      renderPassageResult(content);
      setPreview(content);
      setNotice(`${content.reference} loaded into Preview.`);
      return true;
    } catch (error) {
      showPassageMessage(error.message || "Unable to load this passage.", true);
      setNotice(error.message || "Unable to load this passage.", true);
      return false;
    } finally {
      if (openButton) {
        openButton.disabled = false;
        openButton.textContent = "Open passage";
      }
    }
  }

  function referenceFromFields() {
    const book = $("bookSelect")?.value;
    const chapter = Number($("chapterInput")?.value);
    const verse = Number($("verseInput")?.value);
    if (!book) throw new Error("Please select a Bible book.");
    if (!Number.isInteger(chapter) || chapter < 1) throw new Error("Enter a valid chapter number.");
    if (!Number.isInteger(verse) || verse < 1) throw new Error("Enter a valid verse number.");
    return { book, chapter, verse, reference: `${book} ${chapter}:${verse}` };
  }

  $("openPassageButton")?.addEventListener("click", async () => {
    try {
      const selected = referenceFromFields();
      await loadReference(selected.reference);
    } catch (error) {
      setNotice(error.message, true);
    }
  });

  $("bookSelect")?.addEventListener("change", () => {
    if ($("chapterInput")) $("chapterInput").value = "1";
    if ($("verseInput")) $("verseInput").value = "1";
  });

  $("translationSelect")?.addEventListener("change", async () => {
    if (!state.currentReference) return;
    await loadReference(state.currentReference, { chapterOnly: state.currentVerse === null });
  });

  async function moveVerse(direction) {
    if (!state.currentBook) {
      setNotice("Open a Bible passage before moving between verses.", true);
      return;
    }
    let chapter = state.currentChapter;
    let verse = state.currentVerse || 1;

    if (direction > 0) {
      verse += 1;
      let ok = await loadReference(`${state.currentBook} ${chapter}:${verse}`);
      if (!ok) {
        chapter += 1;
        verse = 1;
        ok = await loadReference(`${state.currentBook} ${chapter}:${verse}`);
      }
      if (!ok) setNotice("There is no next verse available in this book.", true);
    } else {
      if (verse > 1) {
        await loadReference(`${state.currentBook} ${chapter}:${verse - 1}`);
      } else if (chapter > 1) {
        try {
          const previousChapter = await fetchPassage(`${state.currentBook} ${chapter - 1}`, selectedTranslation());
          const lastVerse = previousChapter.verses[previousChapter.verses.length - 1];
          if (lastVerse) await loadReference(`${state.currentBook} ${chapter - 1}:${lastVerse.verse}`);
        } catch {
          setNotice("There is no previous verse available.", true);
        }
      } else {
        setNotice("You are already at the beginning of this book.");
      }
    }
  }

  $("nextVerseButton")?.addEventListener("click", () => moveVerse(1));
  $("previousVerseButton")?.addEventListener("click", () => moveVerse(-1));

  $("nextChapterButton")?.addEventListener("click", async () => {
    if (!state.currentBook) return setNotice("Open a Bible passage first.", true);
    const next = state.currentChapter + 1;
    await loadReference(`${state.currentBook} ${next}`, { chapterOnly: true });
  });

  $("previousChapterButton")?.addEventListener("click", async () => {
    if (!state.currentBook) return setNotice("Open a Bible passage first.", true);
    if (state.currentChapter <= 1) return setNotice("You are already at the first chapter.");
    await loadReference(`${state.currentBook} ${state.currentChapter - 1}`, { chapterOnly: true });
  });

  function makePlaceholder() {
    const wrapper = document.createElement("div");
    wrapper.className = "display-placeholder";
    const mark = document.createElement("span");
    mark.className = "display-placeholder-mark";
    mark.textContent = "JV";
    const strong = document.createElement("strong");
    strong.textContent = "Presentation screen";
    const note = document.createElement("span");
    note.textContent = "Your selected content will appear here.";
    wrapper.append(mark, strong, note);
    return wrapper;
  }

  function createProjectedElement(content) {
    if (!content) return makePlaceholder();

    if (content.type === "image" || content.type === "video") {
      const media = document.createElement(content.type === "image" ? "img" : "video");
      media.className = "projected-media";
      media.src = content.url;
      media.alt = content.type === "image" ? "Presentation image" : "";
      if (content.type === "video") {
        media.controls = true;
        media.autoplay = true;
        media.muted = true;
        media.playsInline = true;
        media.preload = "metadata";
        media.addEventListener("loadedmetadata", () => { media.play().catch(() => {}); }, { once: true });
        media.load();
        media.addEventListener("error", () => {
          const message = document.createElement("div");
          message.className = "media-error-message";
          message.textContent = "This video could not be played. The file may use an unsupported codec, be damaged, or be unavailable.";
          media.replaceWith(message);
          setNotice("Video playback failed. Try another copy encoded as H.264 video with AAC audio, or a browser-supported WebM file.", true);
        }, { once: true });
      }
      return media;
    }

    const wrapper = document.createElement("div");
    wrapper.className = `projected-content text-${state.displaySize} ${state.displayAlignment === "left" ? "align-left" : ""}`;

    const reference = document.createElement("div");
    reference.className = "projected-reference";
    reference.textContent = `${content.reference} · ${content.translationName}`;

    const text = document.createElement("p");
    text.className = "projected-text";
    text.textContent = content.verses.map((verse) => `${verse.number}. ${verse.text}`).join(" ");

    wrapper.append(reference, text);
    return wrapper;
  }

  function renderCanvas(canvasId, content) {
    const canvas = $(canvasId);
    if (!canvas) return;
    canvas.replaceChildren(createProjectedElement(content));
  }

  function contentLabel(content) {
    if (!content) return "No content selected";
    if (content.type === "bible") return `${content.reference} · ${content.translationName}`;
    return content.type === "image" ? "Selected image" : "Selected video";
  }

  function makeProgramMarkup(content) {
    if (!content) {
      return '<div class="placeholder"><div class="mark">JV</div><h1>JIENXS VERSE</h1><p>Waiting for presentation</p></div>';
    }
    if (content.type === "image") {
      return `<img class="program-media" src="${safeText(content.url)}" alt="Presentation image">`;
    }
    if (content.type === "video") {
      return `<video class="program-media" src="${safeText(content.url)}" autoplay muted controls playsinline preload="metadata"></video>`;
    }
    const verseText = content.verses.map((verse) => `${verse.number}. ${verse.text}`).join(" ");
    const alignmentClass = state.displayAlignment === "left" ? " left" : "";
    return `<main class="scripture${alignmentClass}"><div class="reference">${safeText(content.reference)} · ${safeText(content.translationName)}</div><div class="verse-text">${safeText(verseText)}</div></main>`;
  }

  function programDocument() {
    return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
      <title>JIENXS VERSE — Program</title>
      <style>
        *{box-sizing:border-box}html,body{width:100%;height:100%;margin:0}
        body{display:grid;place-items:center;background:#FBF8F2;color:#10213B;font-family:Georgia,serif;overflow:hidden}
        #liveOutput{width:100%;height:100%;display:grid;place-items:center}
        .placeholder{text-align:center;padding:5vw}.mark{width:54px;height:54px;margin:0 auto 20px;border:1px solid #C5A46A;border-radius:14px;display:grid;place-items:center;color:#172B4D;font-weight:bold}
        .placeholder h1{font-size:clamp(22px,3vw,42px);letter-spacing:.12em;color:#172B4D}.placeholder p{font:14px Arial,sans-serif;color:#7A8492}
        .scripture{width:100%;height:100%;padding:7%;display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center;gap:4vh}
        .scripture.left{align-items:flex-start;text-align:left}.reference{font:700 clamp(14px,1.6vw,24px) Arial,sans-serif;color:#80683F;letter-spacing:.08em}
        .verse-text{max-width:100%;font-size:clamp(28px,4vw,68px);line-height:1.4;overflow-wrap:anywhere}
        .program-media{width:100%;height:100%;object-fit:contain;background:#101010}
        body.size-normal .verse-text{font-size:clamp(22px,3vw,48px)}body.size-extra-large .verse-text{font-size:clamp(34px,5vw,82px)}
      </style></head><body class="size-${state.displaySize}">
      <div id="liveOutput">${makeProgramMarkup(content)}</div>
      </body></html>`;
  }

  function updateProgramWindow() {
    const win = state.programWindow;
    if (!win || win.closed) {
      state.programWindow = null;
      return;
    }
    try {
      const output = win.document.getElementById("liveOutput");
      if (!output) {
        win.document.open();
        win.document.write(programDocument());
        win.document.close();
        return;
      }
      output.innerHTML = makeProgramMarkup(state.program);
      win.document.body.className = `size-${state.displaySize}`;
      const scripture = output.querySelector(".scripture");
      if (scripture && state.displayAlignment === "left") scripture.classList.add("left");
      const video = output.querySelector("video");
      if (video) {
        video.preload = "metadata";
        video.load();
        video.play().catch(() => {});
        video.addEventListener("error", () => {
          video.replaceWith(win.document.createTextNode("This video could not be played. It may use an unsupported codec or the file may be damaged."));
          setNotice("Program could not decode this video. Try an H.264/AAC MP4 or a supported WebM file.", true);
        }, { once: true });
      }
    } catch (error) {
      console.warn("Could not update Program window:", error);
    }
  }

  function renderProgram() {
    renderCanvas("programCanvas", state.program);
    if ($("programContentLabel")) $("programContentLabel").textContent = state.program ? contentLabel(state.program) : "Nothing is live";
    updateProgramWindow();
    if ($("programStatus")) $("programStatus").innerHTML = state.program
      ? '<span class="live-dot"></span> PROGRAM LIVE'
      : '<span class="live-dot"></span> PROGRAM STANDBY';
  }

  function setPreview(content) {
    state.preview = content;
    renderCanvas("previewCanvas", state.preview);
    if ($("previewContentLabel")) $("previewContentLabel").textContent = contentLabel(content);
  }

  function sendPreviewToProgram(transition = "cut") {
    if (!state.preview) {
      setNotice("There is nothing in Preview to send. Choose a Bible passage or media first.", true);
      return;
    }
    const canvas = $("programCanvas");
    if (transition === "fade" && canvas && typeof canvas.animate === "function") {
      canvas.animate([{ opacity: 0.18 }, { opacity: 1 }], { duration: 480, easing: "ease-out" });
    }
    state.program = state.preview;
    renderProgram();
    setNotice(transition === "fade" ? "Preview faded into Program." : "Preview sent to Program.");
  }

  $("cutButton")?.addEventListener("click", () => sendPreviewToProgram("cut"));
  $("fadeButton")?.addEventListener("click", () => sendPreviewToProgram("fade"));
  $("projectButton")?.addEventListener("click", () => sendPreviewToProgram("cut"));

  $("switchButton")?.addEventListener("click", () => {
    const oldProgram = state.program;
    if (!state.preview && !oldProgram) return setNotice("There is no content to switch.", true);
    state.program = state.preview;
    setPreview(oldProgram);
    renderProgram();
    setNotice("Preview and Program have been switched.");
  });

  $("clearPreviewButton")?.addEventListener("click", () => {
    setPreview(null);
    setNotice("Preview cleared.");
    revokeUnusedMediaUrls();
  });

  $("openProgramButton")?.addEventListener("click", () => {
    if (state.programWindow && !state.programWindow.closed) {
      state.programWindow.focus();
      setNotice("Program display window is already open. Move it to your projector or second screen.");
      return;
    }
    const win = window.open("", "jienxsVerseProgram", "popup=yes,width=1100,height=700");
    if (!win) {
      setNotice("Your browser blocked the Program window. Allow pop-ups for this website, then try again.", true);
      return;
    }
    state.programWindow = win;
    win.document.open();
    win.document.write(programDocument());
    win.document.close();
    win.addEventListener("beforeunload", () => {
      if (state.programWindow === win) state.programWindow = null;
    });
    setNotice("Program window opened. Move it to your projector or second screen, then use fullscreen there.");
  });

  function slotLabel(type, index) { return `${type === "image" ? "Image" : "Video"} ${index + 1}`; }

  function renderMediaLibrary(type) {
    const host = $(type === "image" ? "imageSlots" : "videoSlots");
    if (!host) return;
    host.replaceChildren();
    state.mediaSlots[type].forEach((item, index) => {
      const card = document.createElement("article");
      card.className = "media-slot-card";
      const heading = document.createElement("div");
      heading.className = "media-slot-heading";
      const title = document.createElement("strong");
      title.textContent = slotLabel(type, index);
      heading.appendChild(title);
      const input = document.createElement("input");
      input.type = "file";
      input.accept = type === "image" ? "image/*" : "video/*,.mp4,.m4v,.webm,.mov,.ogv";
      input.className = "media-slot-input";
      input.setAttribute("aria-label", `Choose ${slotLabel(type, index)}`);
      input.addEventListener("change", () => handleSlotSelection(type, index, input.files?.[0]));
      const add = document.createElement("button");
      add.type = "button";
      add.className = "media-add-button";
      add.innerHTML = '<span aria-hidden="true">＋</span><span>Add ' + (type === "image" ? "image" : "video") + ' ' + (index + 1) + '</span>';
      add.addEventListener("click", () => input.click());
      card.append(heading);
      if (item) {
        const thumb = document.createElement(type === "image" ? "img" : "video");
        thumb.className = "media-slot-thumb";
        thumb.src = item.url;
        if (type === "image") thumb.alt = slotLabel(type, index);
        else { thumb.controls = true; thumb.preload = "metadata"; thumb.playsInline = true; thumb.muted = true; }
        const filename = document.createElement("p");
        filename.className = "media-slot-filename";
        filename.textContent = item.name;
        const actions = document.createElement("div");
        actions.className = "media-slot-actions";
        const preview = document.createElement("button");
        preview.type = "button"; preview.className = "action-button action-button-primary";
        preview.textContent = "Preview";
        preview.addEventListener("click", () => previewSlot(type, index));
        const project = document.createElement("button");
        project.type = "button"; project.className = "action-button action-button-primary"; project.textContent = "Project";
        project.addEventListener("click", () => projectSlot(type, index));
        const clear = document.createElement("button");
        clear.type = "button"; clear.className = "secondary-button"; clear.textContent = "Clear";
        clear.addEventListener("click", () => clearSlot(type, index));
        actions.append(preview, project, clear);
        card.append(thumb, filename, actions, add, input);
      } else {
        const empty = document.createElement("div");
        empty.className = "media-slot-empty";
        empty.textContent = `Your ${slotLabel(type, index).toLowerCase()} will stay here after you add it.`;
        card.append(empty, add, input);
      }
      host.appendChild(card);
    });
  }

  function handleSlotSelection(type, index, file) {
    if (!file) return;
    if (type === "image" && !file.type.startsWith("image/")) return setNotice("Please choose an image file.", true);
    const videoExtension = /\.(mp4|m4v|webm|ogv|ogg|mov)$/i.test(file.name || "");
    if (type === "video" && !file.type.startsWith("video/") && !videoExtension) return setNotice("Please choose a video file.", true);
    const old = state.mediaSlots[type][index];
    if (old) URL.revokeObjectURL(old.url);
    state.mediaSlots[type][index] = { url: URL.createObjectURL(file), name: file.name, file };
    renderMediaLibrary(type);
    setNotice(`${slotLabel(type, index)} added to your local library. It has not been placed in Preview or Program.`);
  }

  function previewSlot(type, index) {
    const item = state.mediaSlots[type][index];
    if (!item) return setNotice(`${slotLabel(type, index)} is empty. Add a file first.`, true);
    setPreview({ type, url: item.url, label: slotLabel(type, index), slot: index + 1 });
    setNotice(`${slotLabel(type, index)} loaded into Preview. Use PROJECT when you are ready to send it live.`);
  }

  function projectSlot(type, index) {
    const item = state.mediaSlots[type]?.[index];
    if (!item) return setNotice(`${slotLabel(type, index)} is empty. Add a file first.`, true);
    setPreview({ type, url: item.url, label: slotLabel(type, index), slot: index + 1 });
    sendPreviewToProgram("cut");
    setNotice(`${slotLabel(type, index)} sent to Program.`);
  }

  function clearSlot(type, index) {
    const item = state.mediaSlots[type][index];
    if (!item) return;
    if (state.preview?.url === item.url) setPreview(null);
    if (state.program?.url === item.url) { state.program = null; renderProgram(); }
    URL.revokeObjectURL(item.url);
    state.mediaSlots[type][index] = null;
    renderMediaLibrary(type);
    setNotice(`${slotLabel(type, index)} cleared.`);
  }

  function initMediaLibraries() {
    // Replace the previous single-file picker UI with five persistent-in-session slots.
    const imagePanel = document.querySelector('[data-panel="images"]');
    const videoPanel = document.querySelector('[data-panel="videos"]');
    if (imagePanel) {
      const old = imagePanel.querySelector('.file-picker'); if (old) old.remove();
      const oldPreview = $("imageMediaPreview"); if (oldPreview) oldPreview.remove();
      const oldActions = imagePanel.querySelector('.media-actions'); if (oldActions) oldActions.remove();
      let host = $("imageSlots");
      if (!host) { host = document.createElement('div'); host.id = 'imageSlots'; host.className = 'media-slot-grid'; imagePanel.appendChild(host); }
      else host.classList.add('media-slot-grid');
    }
    if (videoPanel) {
      const old = videoPanel.querySelector('.file-picker'); if (old) old.remove();
      const oldPreview = $("videoMediaPreview"); if (oldPreview) oldPreview.remove();
      const oldActions = videoPanel.querySelector('.media-actions'); if (oldActions) oldActions.remove();
      let host = $("videoSlots");
      if (!host) { host = document.createElement('div'); host.id = 'videoSlots'; host.className = 'media-slot-grid'; videoPanel.appendChild(host); }
      else host.classList.add('media-slot-grid');
    }
    renderMediaLibrary('image'); renderMediaLibrary('video');
  }
  initMediaLibraries();

  $("displayTextSize")?.addEventListener("change", (event) => {
    state.displaySize = event.target.value;
    renderCanvas("previewCanvas", state.preview);
    renderCanvas("programCanvas", state.program);
    updateProgramWindow();
    setNotice("Presentation text size updated.");
  });
  $("displayAlignment")?.addEventListener("change", (event) => {
    state.displayAlignment = event.target.value;
    renderCanvas("previewCanvas", state.preview);
    renderCanvas("programCanvas", state.program);
    updateProgramWindow();
    setNotice("Presentation alignment updated.");
  });

  function stopVoiceControl(showMessage = true) {
    state.voiceActive = false;
    if (state.recognitionRestartTimer) {
      clearTimeout(state.recognitionRestartTimer);
      state.recognitionRestartTimer = null;
    }
    if (state.recognition) {
      state.recognition.onend = null;
      try { state.recognition.stop(); } catch (_) {}
      state.recognition = null;
    }
    if ($("voiceState")) $("voiceState").innerHTML = '<span class="voice-state-dot"></span> Not listening';
    if ($("voiceHeadline")) $("voiceHeadline").textContent = "Voice control is paused";
    if ($("voiceHelpText")) $("voiceHelpText").textContent = "Open the Voice panel again to attempt to activate listening.";
    if (showMessage) setNotice("Voice control stopped.");
    setStudioStatus("Studio ready", false);
  }

  function setVoiceStatus(active, message) {
    if ($("voiceState")) {
      $("voiceState").innerHTML = active
        ? '<span class="voice-state-dot" style="background:#85B99A"></span> Listening'
        : '<span class="voice-state-dot"></span> Not listening';
    }
    if ($("voiceHeadline")) $("voiceHeadline").textContent = active ? "Listening for studio commands" : "Voice control is ready";
    if ($("voiceHelpText")) $("voiceHelpText").textContent = message;
    setStudioStatus(active ? "Voice control active" : "Studio ready", active);
  }

  function spokenNumber(value) {
    const small = {
      zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6,
      seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12,
      thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17,
      eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40,
      fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90
    };
    const cleaned = String(value || '').toLowerCase().replace(/-/g, ' ').trim();
    if (/^\d+$/.test(cleaned)) return Number(cleaned);
    const words = cleaned.split(/\s+/).filter(Boolean);
    if (!words.length || words.some(word => !(word in small) && word !== 'and')) return null;
    let total = 0;
    let current = 0;
    for (const word of words) {
      if (word === 'and') continue;
      const n = small[word];
      if (n >= 20 && n % 10 === 0) current += n;
      else current += n;
    }
    total += current;
    return total > 0 ? total : null;
  }

  function normalizeSpokenNumbers(value) {
    return String(value || '').toLowerCase().replace(/\b(first|1st)\s+(?=john|samuel|kings|chronicles|corinthians|thessalonians|timothy|peter)\b/g, '1 ')
      .replace(/\b(second|2nd)\s+(?=john|samuel|kings|chronicles|corinthians|thessalonians|timothy|peter)\b/g, '2 ')
      .replace(/\b(third|3rd)\s+(?=john|john\b)/g, '3 ')
      .replace(/\b(zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)(?:[- ](one|two|three|four|five|six|seven|eight|nine))?\b/g, (match, tens, units) => {
        const first = spokenNumber(tens);
        const second = units ? spokenNumber(units) : 0;
        return String(first + second);
      });
  }

  function spokenNumber(value) {
    const small = {
      zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6,
      seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12,
      thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17,
      eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40,
      fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90
    };
    const cleaned = String(value || '').toLowerCase().replace(/-/g, ' ').trim();
    if (/^\d+$/.test(cleaned)) return Number(cleaned);
    const words = cleaned.split(/\s+/).filter(Boolean);
    if (!words.length || words.some(word => !(word in small) && word !== 'and')) return null;
    let total = 0;
    let current = 0;
    for (const word of words) {
      if (word === 'and') continue;
      const n = small[word];
      if (n >= 20 && n % 10 === 0) current += n;
      else current += n;
    }
    total += current;
    return total > 0 ? total : null;
  }

  function normalizeSpokenNumbers(value) {
    return String(value || '').toLowerCase().replace(/\b(first|1st)\s+(?=john|samuel|kings|chronicles|corinthians|thessalonians|timothy|peter)\b/g, '1 ')
      .replace(/\b(second|2nd)\s+(?=john|samuel|kings|chronicles|corinthians|thessalonians|timothy|peter)\b/g, '2 ')
      .replace(/\b(third|3rd)\s+(?=john|john\b)/g, '3 ')
      .replace(/\b(zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)(?:[- ](one|two|three|four|five|six|seven|eight|nine))?\b/g, (match, tens, units) => {
        const first = spokenNumber(tens);
        const second = units ? spokenNumber(units) : 0;
        return String(first + second);
      });
  }

  function parseVoiceReference(command) {
    let cleaned = String(command || '').toLowerCase()
      .replace(/[.,!?]/g, ' ')
      .replace(/\b(please|open|go to|show|display|read|take me to|jump to|skip to)\b/g, ' ')
      .replace(/^\s*psalm\s+/i, 'Psalms ')
      .replace(/\s+/g, ' ').trim();
    cleaned = normalizeSpokenNumbers(cleaned);
    const sortedBooks = [...BOOKS].sort((a, b) => b.length - a.length);
    const lower = cleaned.toLowerCase();

    for (const book of sortedBooks) {
      const aliases = book === 'Psalms' ? ['psalms', 'psalm'] : [book.toLowerCase()];
      if (book.startsWith('1 ') || book.startsWith('2 ') || book.startsWith('3 ')) {
        const ordinal = book[0] === '1' ? 'first' : book[0] === '2' ? 'second' : 'third';
        aliases.push(`${ordinal} ${book.slice(2).toLowerCase()}`);
      }
      const alias = aliases.find(a => lower.startsWith(a + ' '));
      if (!alias) continue;
      let tail = cleaned.slice(alias.length).trim()
        .replace(/\bchapter\b/g, ' ')
        .replace(/\bverse\b/g, ':')
        .replace(/\s*:\s*/g, ':')
        .replace(/\s+/g, ' ').trim();
      const match = tail.match(/^(\d+)(?::(\d+)|\s+(\d+))?$/);
      if (!match) return null;
      const chapter = Number(match[1]);
      const verse = match[2] || match[3] ? Number(match[2] || match[3]) : null;
      if (chapter < 1 || (verse !== null && verse < 1)) return null;
      return { book, chapter, verse, reference: verse ? `${book} ${chapter}:${verse}` : `${book} ${chapter}` };
    }
    return null;
  }

  async function handleVoiceCommand(rawCommand) {
    const command = rawCommand.toLowerCase().replace(/[.,!?]/g, " ").replace(/\s+/g, " ").trim();
    if (!command) return;

    if (command.includes("stop voice control") || command === "stop listening") {
      stopVoiceControl(true);
      return;
    }
    const jumpVerseMatch = command.match(/^(?:(?:open|show|read|go to|skip to|jump to) )?verse (.+)$/);
    if (jumpVerseMatch && state.currentBook) {
      const targetVerse = spokenNumber(normalizeSpokenNumbers(jumpVerseMatch[1]));
      if (targetVerse && targetVerse > 0) {
        updateBibleFields(state.currentBook, state.currentChapter, targetVerse);
        return loadReference(`${state.currentBook} ${state.currentChapter}:${targetVerse}`);
      }
    }

    if (/\b(next verse|go to next verse)\b/.test(command)) return moveVerse(1);
    if (/\b(previous verse|go to previous verse)\b/.test(command)) return moveVerse(-1);

    if (/\b(next chapter|go to next chapter)\b/.test(command)) {
      if (state.currentBook) return loadReference(`${state.currentBook} ${state.currentChapter + 1}`, { chapterOnly: true });
      return setNotice("Open a Bible passage first.", true);
    }
    if (/\b(previous chapter|go to previous chapter)\b/.test(command)) {
      if (state.currentBook && state.currentChapter > 1) return loadReference(`${state.currentBook} ${state.currentChapter - 1}`, { chapterOnly: true });
      return setNotice("There is no previous chapter available.", true);
    }

    if (/\b(switch to kjv|king james)\b/.test(command)) {
      if ($("translationSelect")) $("translationSelect").value = "KJV";
      return state.currentReference ? loadReference(state.currentReference, { chapterOnly: state.currentVerse === null }) : setNotice("KJV selected. Now choose a passage.");
    }
    if (/\b(switch to web|world english bible)\b/.test(command)) {
      if ($("translationSelect")) $("translationSelect").value = "WEB";
      return state.currentReference ? loadReference(state.currentReference, { chapterOnly: state.currentVerse === null }) : setNotice("WEB selected. Now choose a passage.");
    }

    const nav = command.match(/^(?:(?:go to|open|show me|switch to) )?(home|bible|voice|images|videos|settings)$/);
    if (nav) { activateTool(nav[1]); return; }

    const sizeMatch = command.match(/(?:make|set|change)(?: the)? (?:bible )?(?:verse )?text(?: size)?(?: to)? (small|medium|normal|large|extra large|extra-large)/);
    if (sizeMatch) {
      const size = sizeMatch[1].replace(/ /g, "-");
      state.displaySize = size === "medium" ? "normal" : size;
      if ($("displayTextSize")) $("displayTextSize").value = state.displaySize;
      renderCanvas("previewCanvas", state.preview); renderCanvas("programCanvas", state.program); updateProgramWindow();
      setNotice(`Bible text size set to ${sizeMatch[1]}.`); return;
    }
    const alignMatch = command.match(/(?:change|set) (?:text )?alignment to (center|centre|left)/);
    if (alignMatch) {
      state.displayAlignment = alignMatch[1] === "left" ? "left" : "center";
      if ($("displayAlignment")) $("displayAlignment").value = state.displayAlignment;
      renderCanvas("previewCanvas", state.preview); renderCanvas("programCanvas", state.program); updateProgramWindow();
      setNotice(`Text alignment set to ${state.displayAlignment}.`); return;
    }
    const mediaMatch = command.match(/^(?:(preview|open|show|project|put) )?(image|video) (one|two|three|four|five|1|2|3|4|5)$/);
    if (mediaMatch) {
      const action = mediaMatch[1] || "preview"; const type = mediaMatch[2];
      const index = spokenNumber(mediaMatch[3]) - 1;
      if (action === "project" || action === "put") return projectSlot(type, index);
      activateTool(type === "image" ? "images" : "videos");
      return previewSlot(type, index);
    }
    if (/^(add|upload) (an )?(image|video)( one| two| three| four| five| 1| 2| 3| 4| 5)?$/.test(command)) {
      const match = command.match(/^(?:add|upload) (?:an )?(image|video)(?: (one|two|three|four|five|1|2|3|4|5))?$/);
      const type = match[1]; const index = match[2] ? spokenNumber(match[2]) - 1 : state.mediaSlots[type].findIndex(x => !x);
      if (index < 0 || index > 4) return setNotice(`All five ${type} slots are occupied. Clear a slot first.`, true);
      activateTool(type === "image" ? "images" : "videos");
      setNotice(`Tap Add ${type} ${index + 1} to open your device file picker. Browsers do not allow voice recognition to open that picker automatically.`);
      return;
    }

    if (/\b(project|send live)\b/.test(command)) return sendPreviewToProgram("cut");
    if (/\b(cut)\b/.test(command)) return sendPreviewToProgram("cut");
    if (/\b(fade)\b/.test(command)) return sendPreviewToProgram("fade");
    if (/\b(switch)\b/.test(command)) {
      $("switchButton")?.click();
      return;
    }

    const reference = parseVoiceReference(command);
    if (reference) {
      if ($("bookSelect")) $("bookSelect").value = reference.book;
      updateBibleFields(reference.book, reference.chapter, reference.verse || 1);
      return loadReference(reference.reference, { chapterOnly: reference.verse === null });
    }

    setNotice(`Voice command not recognised: “${rawCommand}”`, true);
  }

  function startVoiceControl() {
    if (state.voiceActive) return;
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Recognition) {
      setVoiceStatus(false, "Speech recognition is not available in this browser. Try a supported desktop browser with microphone access.");
      setNotice("Voice recognition is not supported by this browser.", true);
      return;
    }

    const recognition = new Recognition();
    recognition.lang = "en-NG";
    recognition.continuous = true;
    recognition.interimResults = false;
    state.recognition = recognition;
    state.voiceActive = true;

    recognition.onstart = () => {
      setVoiceStatus(true, "Listening for commands. Preview and Program remain visible while you use voice control.");
    };
    recognition.onresult = (event) => {
      const result = event.results[event.results.length - 1];
      if (result && result.isFinal && result[0]) handleVoiceCommand(result[0].transcript);
    };
    recognition.onerror = (event) => {
      if (event.error === "not-allowed" || event.error === "service-not-allowed") {
        stopVoiceControl(false);
        setVoiceStatus(false, "Microphone permission was blocked. Allow microphone access in your browser settings, then reopen Voice.");
        setNotice("Microphone permission is required for voice control.", true);
      } else if (event.error === "no-speech" || event.error === "network") {
        // The onend handler below attempts to resume while Voice remains active.
      } else if (event.error !== "aborted") {
        setNotice(`Voice recognition: ${event.error}`, true);
      }
    };
    recognition.onend = () => {
      if (!state.voiceActive) return;
      state.recognitionRestartTimer = setTimeout(() => {
        if (!state.voiceActive || state.recognition !== recognition) return;
        try { recognition.start(); } catch (_) {
          setVoiceStatus(false, "The browser paused listening. Check microphone permission and browser support, then select Voice to retry.");
        }
      }, 450);
    };

    try {
      recognition.start();
      setVoiceStatus(false, "Requesting microphone access and starting voice recognition…");
      setNotice("Voice control is starting. Your browser may ask for microphone permission.");
    } catch (error) {
      state.voiceActive = false;
      state.recognition = null;
      setVoiceStatus(false, "Your browser did not allow automatic listening. Check microphone permission and reopen the Voice panel.");
      setNotice("Could not start voice recognition. Check microphone permission and browser support.", true);
    }
  }

  // Populate the Bible book selector.
  const bookSelect = $("bookSelect");
  if (bookSelect) {
    BOOKS.forEach((book) => {
      const option = document.createElement("option");
      option.value = book;
      option.textContent = book;
      bookSelect.appendChild(option);
    });
  }

  // Start with a clean, predictable studio state.
  renderCanvas("previewCanvas", null);
  renderProgram();
  setStudioStatus("Studio ready", false);

  window.addEventListener("beforeunload", () => {
    stopVoiceControl(false);
    Object.values(state.mediaSlots).flat().forEach((item) => { if (item?.url) URL.revokeObjectURL(item.url); });
    if (state.programWindow && !state.programWindow.closed) state.programWindow.close();
  });
})();