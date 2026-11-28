export async function scanPage({ deepScan = false } = {}) {
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const originalY = window.scrollY;
  let deepScanComplete = true;
  if (deepScan) {
    let lastHeight = 0;
    let stablePasses = 0;
    try {
      let step = 0;
      for (; step < 60; step += 1) {
        const height = Math.max(document.documentElement.scrollHeight, document.body?.scrollHeight || 0);
        window.scrollTo(0, Math.min(step * Math.max(320, window.innerHeight * 0.8), height));
        await wait(120);
        const nextHeight = Math.max(document.documentElement.scrollHeight, document.body?.scrollHeight || 0);
        stablePasses = nextHeight === lastHeight ? stablePasses + 1 : 0;
        lastHeight = nextHeight;
        if (window.scrollY + window.innerHeight >= nextHeight && stablePasses >= 2) break;
      }
      deepScanComplete = step < 60;
      window.scrollTo(0, Math.max(0, document.documentElement.scrollHeight - window.innerHeight));
      await wait(180);
    } finally {
      window.scrollTo(0, originalY);
    }
  }

  const text = (value, max = 500) => String(value || '').replace(/\s+/g, ' ').trim().slice(0, max);
  const pageText = text(document.body?.innerText, 12_000);
  const headings = [...document.querySelectorAll('h1,h2,h3,h4,h5,h6')]
    .map((node) => ({ level: Number(node.tagName.slice(1)), text: text(node.innerText, 140) }))
    .filter((item) => item.text).slice(0, 15);
  const links = [...document.querySelectorAll('a[href]')]
    .map((node) => ({ text: text(node.innerText || node.getAttribute('aria-label'), 100), url: text(node.href, 400) }))
    .filter((item) => item.url).slice(0, 12);
  const tables = [...document.querySelectorAll('table')].slice(0, 2).map((table) => ({
    caption: text(table.caption?.innerText, 120),
    rows: [...table.rows].slice(0, 5).map((row) => [...row.cells].slice(0, 5).map((cell) => text(cell.innerText, 80))),
  }));
  const images = [...document.images].map((image) => ({
    alt: text(image.alt || image.title, 120),
    src: text(image.currentSrc || image.src, 350),
    width: image.naturalWidth || image.width || 0,
    height: image.naturalHeight || image.height || 0,
  })).filter((image) => image.src).slice(0, 8);
  let transcriptChars = 0;
  const videos = [...document.querySelectorAll('video')].slice(0, 3).map((video) => {
    const captions = [];
    for (const track of [...video.textTracks]) {
      const cues = track.cues ? [...track.cues] : [];
      if (!cues.length || transcriptChars >= 2_000) continue;
      const segments = [];
      for (const cue of cues) {
        if (transcriptChars >= 2_000) break;
        const cueText = text(cue.text, Math.min(350, 2_000 - transcriptChars));
        if (!cueText) continue;
        transcriptChars += cueText.length;
        segments.push({ start: Math.round(cue.startTime), text: cueText });
      }
      if (segments.length) captions.push({ language: text(track.language, 16), label: text(track.label, 60), segments });
    }
    return {
      title: text(video.getAttribute('aria-label') || video.title || video.closest('[aria-label]')?.getAttribute('aria-label'), 120),
      poster: text(video.poster, 350),
      durationSeconds: Number.isFinite(video.duration) ? Math.round(video.duration) : null,
      captions,
    };
  });
  const audio = [...document.querySelectorAll('audio')].slice(0, 3).map((player) => ({
    title: text(player.getAttribute('aria-label') || player.title, 120),
    durationSeconds: Number.isFinite(player.duration) ? Math.round(player.duration) : null,
    captionsAvailable: player.textTracks.length > 0,
  }));

  return {
    title: document.title,
    url: location.href,
    capturedAt: new Date().toISOString(),
    selectedText: text(String(getSelection?.() || ''), 2_000),
    text: pageText,
    headings,
    links,
    tables,
    images,
    videos,
    audio,
    deepScan,
    deepScanComplete,
    scrollHeight: Math.min(document.documentElement.scrollHeight || 0, 200_000),
  };
}
