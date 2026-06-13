const normalWords = [
  "常态",
  "常態",
  "정상",
  "ノーマル",
  "Normal",
  "Normalität",
  "Normalité",
  "Normalidad",
];

const newWords = {
  "常态": "新",
  "常態": "新",
  "정상": "신규",
  "ノーマル": "新しい",
  "Normal": "New",
  "Normalität": "Neue",
  "Normalité": "Nouvelle",
  "Normalidad": "Nueva",
};

const headlineSets = [
  // English
  [
    "New Normal Day",
    "The Impact of Generative AI to the",
    "Film, TV & Advertising Industry, 2026",
    "Pervasive Media Studio / Watershed",
    "16th July, 2026"
  ],
  // Simplified Chinese
  [
    "新常态日",
    "人工智能生成创作对",
    "影视与广告产业的影响，2026",
    "Pervasive Media Studio / Watershed",
    "2026年7月16日"
  ],
  // Traditional Chinese
  [
    "新常態日",
    "生成式人工智慧對",
    "電影、電視與廣告產業的影響，2026",
    "Pervasive Media Studio / Watershed",
    "2026年7月16日"
  ],
  // Japanese
  [
    "ニューノーマルな日",
    "生成AIが映画、テレビ、",
    "広告業界に与える影響、2026",
    "Pervasive Media Studio / Watershed",
    "2026年7月16日"
  ],
  // Korean
  [
    "뉴 노멀 데이",
    "생성형 AI가 영화, TV 및 광고",
    "산업에 미치는 영향, 2026",
    "Pervasive Media Studio / Watershed",
    "2026년 7월 16일"
  ],
  // French
  [
    "Jour de Nouvelle Normalité",
    "L'impact de l'IA générative sur l'industrie",
    "du cinéma, de la télévision et de la publicité, 2026",
    "Pervasive Media Studio / Watershed",
    "16 juillet 2026"
  ],
  // German
  [
    "Tag der Neuen Normalität",
    "Die Auswirkungen generativer KI auf die",
    "Film-, TV- und Werbeindustrie, 2026",
    "Pervasive Media Studio / Watershed",
    "16. Juli 2026"
  ],
  // Spanish
  [
    "Día de Nueva Normalidad",
    "El impacto de la IA generativa en la industria",
    "del cine, televisión y publicidad, 2026",
    "Pervasive Media Studio / Watershed",
    "16 de julio de 2026"
  ],
];

let rows = [];
let activeSetIndex = 0;
let nextSetIndex = 0;
let phase = "entering"; // "entering" | "resting" | "transitioning"
let restStartTime = 0;
let transitionStartTime = 0;
let maxCompletionTime = 0;
let leftMargin = 40;

const REST_DURATION = 3000;
const SLOW_SPEED = 0.03; // pixels per millisecond slow sliding drift
const TRANSITION_DURATION = 1200; // 1.2 seconds transition sweep duration
const FONT_STACK =
  "Archivo, Noto Sans SC, Noto Sans TC, Noto Sans KR, Noto Sans JP, Noto Sans Thai, sans-serif";

function setup() {
  createCanvas(windowWidth, windowHeight);
  pixelDensity(window.devicePixelRatio);
  drawingContext.textRendering = "optimizeLegibility";
  drawingContext.fontKerning = "normal";
  initRows(true);
}

function isLatin(str) {
  return /[a-zA-Z]/.test(str);
}

// Calculate layout geometry: 9 languages + 4 headlines = 13 lines
function calcLayout() {
  const isPortrait = windowHeight > windowWidth;
  let langCount = normalWords.length;
  const hlCount = 5; // Pads or limits headlines to exactly 5 for layout symmetry
  let total = langCount + hlCount;

  if (isPortrait) {
    // In portrait mode, reduce font size by roughly half and fill the screen with more rows
    // Normal max font size is 56, so portrait max font size is 28
    // If font size is 28, rowGap is 28 / 0.70 = 40.
    total = Math.floor(windowHeight / 40) - 2;
    total = Math.max(total, 13); // At least 13 lines
    langCount = total - hlCount;
  }

  const rowGap = windowHeight / (total + 2);
  const fontSize = Math.max(14, Math.min(rowGap * 0.70, isPortrait ? 28 : 56));
  const hlStartPos = Math.floor((total - hlCount) / 2);
  leftMargin = Math.max(40, windowWidth * 0.05); // dynamic margin based on width
  return { langCount, total, rowGap, fontSize, hlStartPos };
}

function initRows(initialLoad) {
  const headlines = headlineSets[activeSetIndex];
  const { langCount, total, rowGap, fontSize, hlStartPos } = calcLayout();

  rows = [];
  let li = 0;

  for (let pos = 0; pos < total; pos++) {
    const isHL = pos >= hlStartPos && pos < hlStartPos + 5;
    const y = (pos + 1) * rowGap;
    const initialX = initialLoad ? windowWidth * 1.1 + pos * 38 : leftMargin;

    if (isHL) {
      const hi = pos - hlStartPos;
      rows.push({
        type: "headline",
        headlineText: headlines[hi] || "",
        headlinePartW: 0,
        fillStream: null,
        fillStreamW: 0,
        streamW: 0,
        leftFillStream: null,
        leftFillStreamW: 0,
        // Properties for incoming set (hydrated during transition)
        nextHeadlineText: null,
        nextHeadlinePartW: 0,
        nextFillStream: null,
        nextFillStreamW: 0,
        nextStreamW: 0,
        nextLeftFillStream: null,
        nextLeftFillStreamW: 0,
        y,
        x: initialX,
        size: fontSize,
        transitionProgress: 0,
        transitionDelay: 0,
        isTransitioning: false,
        scrollX: 0,
        scrollXStart: 0,
      });
    } else {
      rows.push({
        type: "lang",
        content: normalWords[li++ % normalWords.length],
        stream: null,
        streamW: 0,
        unitW: 0,
        shiftW: 0,
        star: null,
        nextContent: "",
        nextStream: null,
        nextStreamW: 0,
        nextUnitW: 0,
        nextShiftW: 0,
        nextStar: null,
        y,
        x: initialX,
        size: fontSize,
        transitionProgress: 0,
        transitionDelay: 0,
        isTransitioning: false,
        scrollX: 0,
        scrollXStart: 0,
      });
    }
  }
}

// Measure text width using Canvas 2D directly for accurate weight-aware sizing
function measureW(str, size, weight) {
  drawingContext.font = `${weight} ${size}px ${FONT_STACK}`;
  drawingContext.letterSpacing = isLatin(str) ? "-0.04em" : "0px";
  const w = drawingContext.measureText(str).width;
  drawingContext.letterSpacing = "0px";
  return w;
}

// Build a repeated text stream of content
function buildLangStream(content, size, addStar) {
  const gap = "  "; // Optimized closer space between words
  const unit = content + gap;
  const unitW = measureW(unit, size, 200); // Light weight measurement
  const shiftReps = Math.ceil(500 / unitW); // Extra units to fill left margin bleed
  const reps = Math.ceil((windowWidth * 3.5) / unitW) + shiftReps + 2;

  let star = null;
  if (addStar) {
    // Attach star to a random unit that is definitely ON SCREEN right after transition
    const minRep = shiftReps + 1;
    const visibleReps = Math.floor((windowWidth - 150) / unitW);
    const maxRep = Math.min(minRep + Math.max(1, visibleReps), reps - 2);
    
    const starRepIndex = Math.floor(Math.random() * (maxRep - minRep + 1)) + minRep;
    const starSize = 35 + Math.random() * 45; // radius between 35 and 80
    
    star = {
      offsetX: starRepIndex * unitW - starSize * 0.8,
      size: starSize,
      text: newWords[content] || "New",
      rotationSpeed: (Math.random() > 0.5 ? 0.2 : -0.2) * (0.001 + Math.random() * 0.001)
    };
  }

  return {
    content: content,
    stream: unit.repeat(reps),
    streamW: unitW * reps,
    unitW: unitW,
    shiftW: unitW * shiftReps,
    star: star
  };
}

// Build a headline stream: headline (bold) + filler "Normal" (light)
function buildHeadlineStream(text, size) {
  const gap = "  "; // Optimized closer space between words
  const hPart = text + gap;
  const hPartW = measureW(hPart, size, 700);

  const fillUnit = "Normal" + gap;
  const fillUnitW = measureW(fillUnit, size, 200);
  const reps = Math.ceil((windowWidth * 3.5 - hPartW) / fillUnitW) + 2;

  const leftShiftReps = Math.ceil(500 / fillUnitW);
  const leftFillStream = fillUnit.repeat(leftShiftReps);
  const leftFillStreamW = leftShiftReps * fillUnitW;

  return {
    headlinePartW: hPartW,
    fillStream: fillUnit.repeat(reps),
    fillStreamW: fillUnitW * reps,
    streamW: hPartW + fillUnitW * reps,
    leftFillStream: leftFillStream,
    leftFillStreamW: leftFillStreamW
  };
}

function ensureStreams(rowList) {
  for (const row of rowList) {
    if (row.type === "headline" && !row.fillStream) {
      const res = buildHeadlineStream(row.headlineText, row.size);
      row.headlinePartW = res.headlinePartW;
      row.fillStream = res.fillStream;
      row.fillStreamW = res.fillStreamW;
      row.streamW = res.streamW;
      row.leftFillStream = res.leftFillStream;
      row.leftFillStreamW = res.leftFillStreamW;
    } else if (row.type === "lang" && !row.stream) {
      const res = buildLangStream(row.content, row.size, false);
      row.stream = res.stream;
      row.streamW = res.streamW;
      row.unitW = res.unitW;
      row.shiftW = res.shiftW;
      row.star = res.star;
    }
  }
}

// Fisher-Yates Shuffle
function shuffleArray(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// Cubic Ease-In-Out
function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function draw() {
  background(255);
  const now = millis();

  ensureStreams(rows);

  if (phase === "entering") {
    let allArrived = true;
    for (const row of rows) {
      if (row.x > leftMargin + 0.5) {
        row.x += (leftMargin - row.x) * 0.07;
        allArrived = false;
      } else {
        row.x = leftMargin;
      }
    }
    if (allArrived) {
      phase = "resting";
      restStartTime = now;
      for (const row of rows) {
        row.scrollX = 0;
      }
    }

  } else if (phase === "resting") {
    for (const row of rows) {
      row.scrollX += SLOW_SPEED * deltaTime;
      row.x = leftMargin - row.scrollX;
    }

    if (now - restStartTime > REST_DURATION) {
      nextSetIndex = (activeSetIndex + 1) % headlineSets.length;
      const nextHeadlines = headlineSets[nextSetIndex];

      // Prepare outgoing stagger delays
      const indices = Array.from({ length: rows.length }, (_, i) => i);
      shuffleArray(indices);
      
      const availableLangs = [...normalWords];
      shuffleArray(availableLangs);
      let langIndex = 0;
      
      const langRows = rows.filter(r => r.type === "lang");
      shuffleArray(langRows);
      const starRows = new Set(langRows.slice(0, 4)); // Only 4 stars per transition

      for (let i = 0; i < rows.length; i++) {
        const row = rows[i];
        row.isTransitioning = true;
        row.transitionProgress = 0;
        row.scrollXStart = row.scrollX;

        // Hydrate incoming text metrics
        if (row.type === "headline") {
          const hi = rows.indexOf(row) - Math.floor((rows.length - 4) / 2);
          row.nextHeadlineText = nextHeadlines[hi] || "";
          const res = buildHeadlineStream(row.nextHeadlineText, row.size);
          row.nextHeadlinePartW = res.headlinePartW;
          row.nextFillStream = res.fillStream;
          row.nextFillStreamW = res.fillStreamW;
          row.nextStreamW = res.streamW;
          row.nextLeftFillStream = res.leftFillStream;
          row.nextLeftFillStreamW = res.leftFillStreamW;
          
          // Headlines have a small stagger delay
          row.transitionDelay = hi * 120;
        } else {
          row.nextContent = availableLangs[langIndex % availableLangs.length];
          langIndex++;
          
          const addStar = starRows.has(row);
          const res = buildLangStream(row.nextContent, row.size, addStar);
          row.nextStream = res.stream;
          row.nextStreamW = res.streamW;
          row.nextUnitW = res.unitW;
          row.nextShiftW = res.shiftW;
          row.nextStar = res.star;

          // Stagger transitions organically for background lines
          row.transitionDelay = indices[i] * 120 + Math.random() * 80;
        }
      }

      maxCompletionTime = Math.max(...rows.map(r => r.transitionDelay)) + TRANSITION_DURATION;

      phase = "transitioning";
      transitionStartTime = now;
    }

  } else if (phase === "transitioning") {
    let anyActive = false;

    for (const row of rows) {
      if (row.isTransitioning) {
        const elapsed = now - transitionStartTime;
        if (elapsed > row.transitionDelay) {
          const transitionElapsed = elapsed - row.transitionDelay;
          row.transitionProgress = Math.min(1, transitionElapsed / TRANSITION_DURATION);

          if (row.transitionProgress >= 1) {
            // Swap outgoing to incoming
            if (row.type === "headline") {
              row.headlineText = row.nextHeadlineText;
              row.headlinePartW = row.nextHeadlinePartW;
              row.fillStream = row.nextFillStream;
              row.fillStreamW = row.nextFillStreamW;
              row.streamW = row.nextStreamW;
              row.leftFillStream = row.nextLeftFillStream;
              row.leftFillStreamW = row.nextLeftFillStreamW;
            } else {
              row.content = row.nextContent;
              row.stream = row.nextStream;
              row.streamW = row.nextStreamW;
              row.unitW = row.nextUnitW;
              row.shiftW = row.nextShiftW;
              row.star = row.nextStar;
            }
            const tFinish = row.transitionDelay + TRANSITION_DURATION;
            const overshoot = elapsed - tFinish;
            row.scrollX = -SLOW_SPEED * (maxCompletionTime - tFinish) + overshoot * SLOW_SPEED;
            row.x = leftMargin - row.scrollX;
            row.isTransitioning = false;
          } else {
            const tFinish = row.transitionDelay + TRANSITION_DURATION;
            const targetScrollX = row.streamW - SLOW_SPEED * (maxCompletionTime - tFinish);
            row.scrollX = lerp(row.scrollXStart, targetScrollX, easeInOutCubic(row.transitionProgress));
            row.x = leftMargin - row.scrollX;
            anyActive = true;
          }
        } else {
          // Keep sliding slowly until transition starts
          row.scrollX += SLOW_SPEED * deltaTime;
          row.x = leftMargin - row.scrollX;
          row.scrollXStart = row.scrollX;
          anyActive = true;
        }
      } else {
        // Continue sliding slowly after transition completes
        row.scrollX += SLOW_SPEED * deltaTime;
        row.x = leftMargin - row.scrollX;
      }
    }

    if (!anyActive) {
      activeSetIndex = nextSetIndex;
      phase = "resting";
      restStartTime = now;
    }
  }

  // Draw rows
  drawingContext.save();
  for (const row of rows) {
    if (row.type === "headline") {
      if (!row.fillStream) continue;

      // Draw Outgoing Left Fill
      if (row.leftFillStream) {
        drawingContext.font = `300 ${row.size}px ${FONT_STACK}`;
        drawingContext.fillStyle = "rgba(0,0,0,0.88)";
        drawingContext.letterSpacing = isLatin(row.leftFillStream) ? "-0.04em" : "0px";
        drawingContext.fillText(row.leftFillStream, row.x - row.leftFillStreamW, row.y);
      }

      // Draw Outgoing Part
      drawingContext.font = `700 ${row.size}px ${FONT_STACK}`;
      drawingContext.fillStyle = "rgba(0,0,0,0.88)";
      drawingContext.letterSpacing = isLatin(row.headlineText) ? "-0.04em" : "0px";
      drawingContext.fillText(row.headlineText + "  ", row.x, row.y);

      drawingContext.font = `300 ${row.size}px ${FONT_STACK}`;
      drawingContext.fillStyle = "rgba(0,0,0,0.88)";
      drawingContext.letterSpacing = isLatin(row.fillStream) ? "-0.04em" : "0px";
      drawingContext.fillText(row.fillStream, row.x + row.headlinePartW, row.y);

      // Draw Incoming Part (following outgoing with zero overlap/gap)
      if (row.isTransitioning && row.nextFillStream) {
        drawingContext.font = `700 ${row.size}px ${FONT_STACK}`;
        drawingContext.fillStyle = "rgba(0,0,0,0.88)";
        drawingContext.letterSpacing = isLatin(row.nextHeadlineText) ? "-0.04em" : "0px";
        drawingContext.fillText(row.nextHeadlineText + "  ", row.x + row.streamW, row.y);

        drawingContext.font = `300 ${row.size}px ${FONT_STACK}`;
        drawingContext.fillStyle = "rgba(0,0,0,0.88)";
        drawingContext.letterSpacing = isLatin(row.nextFillStream) ? "-0.04em" : "0px";
        drawingContext.fillText(row.nextFillStream, row.x + row.streamW + row.nextHeadlinePartW, row.y);
      }

    } else if (row.type === "lang") {
      if (!row.stream) continue;

      // Draw Outgoing Text
      drawingContext.font = `300 ${row.size}px ${FONT_STACK}`;
      drawingContext.fillStyle = "rgba(0,0,0,0.88)";
      drawingContext.letterSpacing = isLatin(row.stream) ? "-0.04em" : "0px";
      drawingContext.fillText(row.stream, row.x - row.shiftW, row.y);
      
      if (row.star) {
         drawRainbowStar(row.x - row.shiftW + row.star.offsetX, row.y - row.size * 0.35, row.star.size, row.star.text, now * row.star.rotationSpeed);
      }

      // Draw Incoming Text (following outgoing)
      if (row.isTransitioning && row.nextStream) {
        drawingContext.font = `300 ${row.size}px ${FONT_STACK}`;
        drawingContext.fillStyle = "rgba(0,0,0,0.88)";
        drawingContext.letterSpacing = isLatin(row.nextStream) ? "-0.04em" : "0px";
        const incomingX = row.x + row.streamW - row.nextShiftW;
        drawingContext.fillText(row.nextStream, incomingX, row.y);
        
        if (row.nextStar) {
           drawRainbowStar(incomingX + row.nextStar.offsetX, row.y - row.size * 0.35, row.nextStar.size, row.nextStar.text, now * row.nextStar.rotationSpeed);
        }
      }
    }
  }
  drawingContext.letterSpacing = "0px";
  drawingContext.restore();
}

function drawRainbowStar(x, y, radius, label, rotation) {
  drawingContext.save();
  drawingContext.translate(x, y);
  
  let grad;
  if (drawingContext.createConicGradient) {
    grad = drawingContext.createConicGradient(0, 0, 0);
    grad.addColorStop(0, "#04F3FF");
    grad.addColorStop(1/6, "#08FFC6");
    grad.addColorStop(2/6, "#DDF730");
    grad.addColorStop(3/6, "#FFBD19");
    grad.addColorStop(4/6, "#FF1FE0");
    grad.addColorStop(5/6, "#C418FF");
    grad.addColorStop(1, "#04F3FF");
  } else {
    grad = drawingContext.createLinearGradient(radius, radius, -radius, -radius);
    grad.addColorStop(0, "#FF1FE0");
    grad.addColorStop(0.5, "#08FFC6");
    grad.addColorStop(1, "#08FFC6");
  }
  
  drawingContext.fillStyle = grad;
  
  drawingContext.beginPath();
  const points = 12;
  const innerRadius = radius * 0.80; 
  for (let i = 0; i < points * 2; i++) {
    const angle = (i * Math.PI) / points - Math.PI / 2 + rotation;
    const r = i % 2 === 0 ? radius : innerRadius;
    const px = Math.cos(angle) * r;
    const py = Math.sin(angle) * r;
    if (i === 0) drawingContext.moveTo(px, py);
    else drawingContext.lineTo(px, py);
  }
  drawingContext.closePath();
  drawingContext.fill();
  
  drawingContext.fillStyle = "black"; 
  drawingContext.textAlign = "center";
  drawingContext.textBaseline = "middle";
  let fontSize = Math.min(innerRadius * 0.9, 48); 
  drawingContext.font = `300 ${fontSize}px ${FONT_STACK}`;
  drawingContext.letterSpacing = isLatin(label) ? "-0.04em" : "0px";
  let textWidth = drawingContext.measureText(label).width;
  if (textWidth > innerRadius * 1.6) {
     fontSize = fontSize * (innerRadius * 1.6 / textWidth);
     drawingContext.font = `700 ${fontSize}px ${FONT_STACK}`;
  }
  drawingContext.fillText(label, 0, 0);
  drawingContext.letterSpacing = "0px";
  
  drawingContext.restore();
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  initRows(false);
  phase = "resting";
  restStartTime = millis();
}

function keyPressed() {
  if (key === ' ' || keyCode === 32) {
    let fs = fullscreen();
    fullscreen(!fs);
  }
}
