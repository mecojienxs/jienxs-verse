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

    if (state.activeTool === "voice" && name !== "voice") stopVoiceControl(false);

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

  function fitProjectedText(root) {
    if (!root) return;
    const wrapper = root.matches?.(".projected-content")
      ? root
      : root.querySelector?.(".projected-content");
    if (!wrapper) return;

    const text = wrapper.querySelector(".projected-text");
    if (!text) return;

    const sizeClass = [...wrapper.classList].find((name) => name.startsWith("text-"));
    const startingSize = sizeClass === "text-extra-large" ? 38
      : sizeClass === "text-large" ? 32 : 25;
    const minimumSize = 13;

    text.style.fontSize = `${startingSize}px`;
    // Let the browser calculate the available frame after the reference line.
    const maxHeight = Math.max(30, wrapper.clientHeight - 54);
    text.style.maxHeight = `${maxHeight}px`;

    let fontSize = startingSize;
    let attempts = 0;
    while (
      attempts < 30 &&
      fontSize > minimumSize &&
      (text.scrollHeight > text.clientHeight + 1 || text.scrollWidth > text.clientWidth + 1)
    ) {
      fontSize -= 1;
      text.style.fontSize = `${fontSize}px`;
      attempts += 1;
    }
  }

  function renderCanvas(canvasId, content) {
    const canvas = $(canvasId);
    if (!canvas) return;
    canvas.replaceChildren(createProjectedElement(content));
    requestAnimationFrame(() => fitProjectedText(canvas));
  }

  window.addEventListener("resize", () => {
    fitProjectedText($("previewCanvas"));
    fitProjectedText($("programCanvas"));
  });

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
      return `<video class="program-media" src="${safeText(content.url)}" autoplay muted controls playsinline></video>`;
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
        .scripture{width:100%;height:100%;min-width:0;min-height:0;padding:4.5%;display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center;gap:2vh;overflow:hidden;box-sizing:border-box}
        .scripture.left{align-items:flex-start;text-align:left}
        .reference{flex:0 0 auto;max-width:100%;font:700 clamp(10px,1.2vw,18px) Arial,sans-serif;color:#80683F;letter-spacing:.06em;overflow-wrap:anywhere}
        .verse-text{flex:0 1 auto;min-width:0;max-width:100%;max-height:calc(100% - 3rem);margin:0;font-size:clamp(22px,3.2vw,54px);line-height:1.28;overflow:hidden;overflow-wrap:anywhere}
        .program-media{display:block;width:100%;height:100%;min-width:0;min-height:0;object-fit:contain;object-position:center;background:#101010}
        body.size-normal .verse-text{font-size:clamp(18px,2.5vw,40px)}
        body.size-extra-large .verse-text{font-size:clamp(25px,3.8vw,64px)}
        @media (max-width:700px){.reference{font-size:12px}.scripture{gap:12px}}

      </style></head><body class="size-${state.displaySize}">
      <div id="liveOutput">${makeProgramMarkup(content)}</div>
      <script>
        function fitProgramText(){
          const root=document.getElementById("liveOutput");
          const wrap=root&&root.querySelector(".scripture");
          const text=wrap&&wrap.querySelector(".verse-text");
          if(!text)return;
          const cls=document.body.className;
          const start=cls.includes("extra-large")?64:(cls.includes("normal")?40:54);
          let size=start, tries=0;
          text.style.fontSize=size+"px";
          text.style.maxHeight=Math.max(40,wrap.clientHeight-70)+"px";
          while(tries<40&&size>16&&(text.scrollHeight>text.clientHeight+1||text.scrollWidth>text.clientWidth+1)){
            size-=1;text.style.fontSize=size+"px";tries++;
          }
        }
        window.addEventListener("load",fitProgramText);
        window.addEventListener("resize",fitProgramText);
        window.addEventListener("DOMContentLoaded",fitProgramText);
      <\/script>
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
      if (video) video.play().catch(() => {});
      const scriptureText = output.querySelector(".verse-text");
      if (scriptureText) {
        const wrap = output.querySelector(".scripture");
        const sizeClass = win.document.body.className;
        let size = sizeClass.includes("extra-large") ? 64 : (sizeClass.includes("normal") ? 40 : 54);
        scriptureText.style.fontSize = `${size}px`;
        scriptureText.style.maxHeight = `${Math.max(40, wrap.clientHeight - 70)}px`;
        let attempts = 0;
        while (attempts < 40 && size > 16 &&
          (scriptureText.scrollHeight > scriptureText.clientHeight + 1 ||
           scriptureText.scrollWidth > scriptureText.clientWidth + 1)) {
          size -= 1;
          scriptureText.style.fontSize = `${size}px`;
          attempts += 1;
        }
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

  function revokeUnusedMediaUrls() {
    [state.imageUrl, state.videoUrl].forEach((url) => {
      if (!url) return;
      const used = [state.preview, state.program].some((item) => item && item.url === url);
      if (!used) {
        URL.revokeObjectURL(url);
        if (state.imageUrl === url) state.imageUrl = null;
        if (state.videoUrl === url) state.videoUrl = null;
      }
    });
  }

  function clearMedia(type) {
    const urlKey = type === "image" ? "imageUrl" : "videoUrl";
    const currentUrl = state[urlKey];
    if (currentUrl) {
      if (state.preview?.url === currentUrl) setPreview(null);
      if (state.program?.url === currentUrl) {
        state.program = null;
        renderProgram();
      }
      URL.revokeObjectURL(currentUrl);
      state[urlKey] = null;
    }
    const input = type === "image" ? $("imageFileInput") : $("videoFileInput");
    const preview = type === "image" ? $("imageMediaPreview") : $("videoMediaPreview");
    const useButton = type === "image" ? $("useImageButton") : $("useVideoButton");
    if (input) input.value = "";
    if (preview) {
      preview.replaceChildren();
      const p = document.createElement("p");
      p.className = "empty-state";
      p.textContent = `Your selected ${type} preview will appear here.`;
      preview.appendChild(p);
    }
    if (useButton) useButton.disabled = true;
    setNotice(`${type === "image" ? "Image" : "Video"} cleared from the studio.`);
  }

  function handleMediaSelection(type, file) {
    if (!file) return;
    if (type === "image" && !file.type.startsWith("image/")) return setNotice("Please choose an image file.", true);
    if (type === "video" && !file.type.startsWith("video/")) return setNotice("Please choose a video file.", true);

    const urlKey = type === "image" ? "imageUrl" : "videoUrl";
    if (state[urlKey]) {
      const oldUrl = state[urlKey];
      if (state.preview?.url === oldUrl) setPreview(null);
      if (state.program?.url === oldUrl) {
        state.program = null;
        renderProgram();
      }
      URL.revokeObjectURL(oldUrl);
    }

    const url = URL.createObjectURL(file);
    state[urlKey] = url;
    const preview = type === "image" ? $("imageMediaPreview") : $("videoMediaPreview");
    const useButton = type === "image" ? $("useImageButton") : $("useVideoButton");
    if (preview) {
      preview.replaceChildren();
      const media = document.createElement(type === "image" ? "img" : "video");
      media.src = url;
      media.alt = type === "image" ? "Selected local image" : "";
      if (type === "video") {
        media.controls = true;
        media.muted = true;
        media.playsInline = true;
      }
      preview.appendChild(media);
    }
    if (useButton) useButton.disabled = false;
    setNotice(`${type === "image" ? "Image" : "Video"} selected locally. It has not been uploaded.`);
  }

  $("imageFileInput")?.addEventListener("change", (event) => handleMediaSelection("image", event.target.files?.[0]));
  $("videoFileInput")?.addEventListener("change", (event) => handleMediaSelection("video", event.target.files?.[0]));

  $("useImageButton")?.addEventListener("click", () => {
    if (!state.imageUrl) return;
    setPreview({ type: "image", url: state.imageUrl, label: "Selected image" });
    setNotice("Image loaded into Preview.");
  });
  $("useVideoButton")?.addEventListener("click", () => {
    if (!state.videoUrl) return;
    setPreview({ type: "video", url: state.videoUrl, label: "Selected video" });
    setNotice("Video loaded into Preview.");
  });
  $("clearImageButton")?.addEventListener("click", () => clearMedia("image"));
  $("clearVideoButton")?.addEventListener("click", () => clearMedia("video"));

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

  function parseVoiceReference(command) {
    const cleaned = command
      .replace(/\b(open|go to|show|display|read)\b/gi, "")
      .replace(/^\s*psalm\s+/i, "Psalms ")
      .replace(/\bchapter\b/gi, " ")
      .replace(/\bverse\b/gi, " ")
      .replace(/\s+/g, " ")
      .trim();

    const sortedBooks = [...BOOKS].sort((a, b) => b.length - a.length);
    const lower = cleaned.toLowerCase();

    for (const book of sortedBooks) {
      const bookLower = book.toLowerCase();
      if (lower.startsWith(bookLower + " ")) {
        const tail = cleaned.slice(book.length).trim();
        const match = tail.match(/^(\d+)(?:\s*[:]\s*(\d+))?$/);
        if (match) {
          const chapter = Number(match[1]);
          const verse = match[2] ? Number(match[2]) : null;
          if (chapter > 0 && (verse === null || verse > 0)) {
            return { book, chapter, verse, reference: verse ? `${book} ${chapter}:${verse}` : `${book} ${chapter}` };
          }
        }
      }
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
      if (!state.voiceActive || state.activeTool !== "voice") return;
      state.recognitionRestartTimer = setTimeout(() => {
        if (!state.voiceActive || state.activeTool !== "voice" || state.recognition !== recognition) return;
        try { recognition.start(); } catch (_) {
          setVoiceStatus(false, "The browser paused voice recognition. Reopen the Voice panel to try again.");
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
    if (state.imageUrl) URL.revokeObjectURL(state.imageUrl);
    if (state.videoUrl) URL.revokeObjectURL(state.videoUrl);
    if (state.programWindow && !state.programWindow.closed) state.programWindow.close();
  });
})();