const videoGrid = document.querySelector("#videos");
const navigation = document.querySelector("nav");
const masthead = document.querySelector(".masthead");
const main = document.querySelector("main");
const sectionLinks = Array.from(navigation.querySelectorAll("a"), (link) => ({
  link,
  section: document.querySelector(link.hash),
}));

function highlightSection() {
  const anchorOffset = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop);
  const offset = Math.max(masthead.getBoundingClientRect().bottom + 24, anchorOffset + 2);
  const atEnd = main.getBoundingClientRect().bottom <= window.innerHeight + 1;
  let current = sectionLinks[0];
  for (const entry of sectionLinks) {
    const top = entry.section.getBoundingClientRect().top;
    if (top <= offset || atEnd) current = entry;
    // Several links near the bottom can land at the same scroll position.
    if (atEnd && top >= anchorOffset - 1 && entry.link.hash === location.hash) break;
  }
  for (const entry of sectionLinks) {
    if (entry === current) entry.link.setAttribute("aria-current", "location");
    else entry.link.removeAttribute("aria-current");
  }
}

// Older video entries store the title and description as translation objects.
function englishText(value) {
  return typeof value === "string" ? value : value?.en;
}

function mediaUrl(value) {
  if (!value) return null;
  try {
    const url = new URL(value, window.location.href);
    if (url.protocol === "https:") return url.href;
    if (url.protocol === "http:" && url.origin === window.location.origin) return url.href;
    if (url.protocol === "file:" && window.location.protocol === "file:") return url.href;
  } catch {
    return null;
  }
  return null;
}

function player(demo, src, title) {
  const frame = document.createElement("div");
  frame.className = "player";
  const video = document.createElement("video");
  video.playsInline = true;
  video.muted = true;
  video.preload = "none";
  video.src = src;
  video.setAttribute("aria-label", title);
  frame.append(video);

  const poster = mediaUrl(demo.poster);
  if (poster) {
    video.poster = poster;
    const play = document.createElement("button");
    play.className = "play";
    play.type = "button";
    play.setAttribute("aria-label", "Play " + title);
    const time = document.createElement("span");
    time.textContent = demo.duration || "Play";
    play.append(time);
    frame.append(play);
    play.addEventListener("click", () => {
      play.hidden = true;
      video.controls = true;
      video.focus({ preventScroll: true });
      video.play().catch(() => { /* Native controls remain available for retry. */ });
    });
    video.addEventListener("ended", () => {
      video.controls = false;
      play.hidden = false;
      video.load();
    });
  } else {
    video.controls = true;
    video.preload = "metadata";
  }
  video.addEventListener("play", () => {
    for (const other of document.querySelectorAll("video")) {
      if (other !== video && !other.paused) other.pause();
    }
  });
  video.addEventListener("error", () => {
    const fallback = document.createElement("a");
    fallback.href = src;
    fallback.textContent = "Open video file";
    frame.replaceChildren(fallback);
  }, { once: true });
  return frame;
}

function addSelector(gallery) {
  const clips = Array.from(gallery.querySelectorAll(".demo"));
  const choices = document.createElement("div");
  choices.className = "choices";
  choices.setAttribute("role", "group");
  choices.setAttribute("aria-label", "Choose a demonstration");
  function select(index) {
    clips.forEach((clip, i) => {
      if (i !== index) clip.querySelector("video")?.pause();
      clip.hidden = i !== index;
      choices.children[i].setAttribute("aria-pressed", String(i === index));
    });
  }
  clips.forEach((clip, index) => {
    const label = clip.querySelector("h4");
    label.hidden = true;
    const choice = document.createElement("button");
    choice.type = "button";
    choice.textContent = label.textContent;
    choice.addEventListener("click", () => select(index));
    choices.append(choice);
  });
  gallery.append(choices);
  select(0);
}

function addPager(gallery, photos) {
  const pager = photos.querySelector(".media-pager");
  const [previous, next] = pager.querySelectorAll("button");
  const status = pager.querySelector('[role="status"]');
  const slides = [...gallery.querySelectorAll(".demo"), ...photos.querySelectorAll("a")];
  const labels = slides.map(slide => {
    const caption = slide.querySelector(":scope > h4, :scope > span");
    caption.hidden = true;
    return caption.textContent;
  });
  let current = 0;
  function show(index) {
    current = (index + slides.length) % slides.length;
    slides.forEach((slide, i) => {
      if (i !== current) slide.querySelector("video")?.pause();
      slide.hidden = i !== current;
    });
    status.textContent = `${current + 1} / ${slides.length}\u2003${labels[current]}`;
    previous.title = labels.at(current - 1);
    next.title = labels[(current + 1) % slides.length];
  }
  previous.onclick = () => show(current - 1);
  next.onclick = () => show(current + 1);
  gallery.addEventListener("keydown", event => {
    if (event.target.closest("video") || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const button = event.key === "ArrowLeft" ? previous : next;
    button.focus({ preventScroll: true });
    button.click();
  });
  show(0);
  gallery.append(photos);
  pager.hidden = false;
}

const galleries = new Map();
for (const demo of window.robotVideos || []) {
  const videoUrl = mediaUrl(demo.mp4);
  const linkUrl = mediaUrl(demo.link);
  const titleText = englishText(demo.title);
  if (!titleText || (!videoUrl && !linkUrl)) continue;

  const project = document.getElementById(demo.project)?.closest(".project");
  const card = document.createElement("article");
  card.className = "demo";
  const title = document.createElement(project ? "h4" : "h3");
  title.textContent = titleText;
  if (videoUrl) card.append(player(demo, videoUrl, titleText));
  card.append(title);
  const descriptionText = englishText(demo.description);
  if (descriptionText) {
    const description = document.createElement("p");
    description.textContent = descriptionText;
    card.append(description);
  }
  if (linkUrl) {
    const link = document.createElement("a");
    link.href = linkUrl;
    link.textContent = "Watch video";
    card.append(link);
  }
  if (project) {
    if (!galleries.has(project)) {
      const illustration = project.querySelector(":scope > figure");
      if (illustration) illustration.hidden = true;
      const gallery = document.createElement("div");
      gallery.className = "gallery";
      project.append(gallery);
      galleries.set(project, gallery);
    }
    galleries.get(project).append(card);
  } else {
    videoGrid.append(card);
  }
}
for (const [project, gallery] of galleries) {
  const photos = project.querySelector(".event-photos");
  if (photos) addPager(gallery, photos);
  else if (gallery.childElementCount > 1) addSelector(gallery);
}
document.querySelector("#demos").hidden = videoGrid.childElementCount === 0;

const viewer = document.querySelector("#photo-viewer");
if (viewer?.showModal) {
  const image = viewer.querySelector("img");
  const caption = viewer.querySelector("#photo-caption");
  const controls = viewer.querySelector(".photo-controls");
  const [previous, next] = viewer.querySelectorAll(".photo-controls button");
  let photos = [];
  let current = 0;
  function showPhoto(index) {
    current = (index + photos.length) % photos.length;
    const photo = photos[current];
    image.src = photo.href;
    image.alt = photo.querySelector("img").alt;
    caption.textContent = photo.getAttribute("aria-label");
  }
  document.querySelectorAll("[data-photos]").forEach((group) => {
    group.addEventListener("click", (event) => {
      const photo = event.target.closest("a");
      if (!photo) return;
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      document.querySelectorAll("video").forEach(video => video.pause());
      photos = Array.from(group.querySelectorAll("a"));
      controls.classList.toggle("single", photos.length === 1);
      showPhoto(photos.indexOf(photo));
      viewer.showModal();
    });
  });
  previous.onclick = () => showPhoto(current - 1);
  next.onclick = () => showPhoto(current + 1);
  viewer.querySelector(".photo-close").onclick = () => viewer.close();
  viewer.addEventListener("click", (event) => {
    if (event.target === viewer) viewer.close();
  });
  viewer.addEventListener("keydown", (event) => {
    if (event.key === "ArrowLeft") showPhoto(current - 1);
    if (event.key === "ArrowRight") showPhoto(current + 1);
  });
}

window.addEventListener("scroll", highlightSection, { passive: true });
window.addEventListener("resize", highlightSection);
window.addEventListener("pageshow", highlightSection);
window.addEventListener("hashchange", highlightSection);
document.querySelector("#work").addEventListener("toggle", event => {
  if (event.currentTarget.open) event.currentTarget.scrollIntoView({ block: "nearest" });
  highlightSection();
});
highlightSection();
