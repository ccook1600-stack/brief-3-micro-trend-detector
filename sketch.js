let cam;

let detections = [];
let counts = {};

let statusText = "LOADING...";
let complianceScore = 0;

let outputTitle = "SYSTEM CALIBRATING...";
let outputLines = ["Waiting for signal..."];

let lastSeenTime = 0;

const WORKFLOW_URL =
  "https://serverless.roboflow.com/cas0021blergh/workflows/detect-count-and-visualize-11";
const ROBOFLOW_API_KEY = "Jg4uFUtNwZ9GnyyJT8V3";

const DETECT_EVERY_MS = 900;
const HOLD_MS = 1400;

const PINK_R = 255;
const PINK_G = 201;
const PINK_B = 235;

let scanY = 0;

function setup() {
  createCanvas(960, 540);
  pixelDensity(1);
  textFont("Italianno");

  cam = createCapture(VIDEO);
  cam.size(960, 540);
  cam.hide();

  statusText = "MODEL ONLINE";
  setInterval(getDetections, DETECT_EVERY_MS);
}

function draw() {
  background(0);

  image(cam, 0, 0, width, height);

  fill(0, 120);
  noStroke();
  rect(0, 0, width, height);

  drawBoxes();
  drawScanline();
  drawHUD();
}

async function getDetections() {
  try {
    statusText = "SCANNING...";

    let base64Image = getBase64Image();

    let payload = {
      api_key: ROBOFLOW_API_KEY,
      inputs: {
        image: {
          type: "base64",
          value: base64Image
        }
      }
    };

    let response = await fetch(WORKFLOW_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      throw new Error("HTTP " + response.status);
    }

    let data = await response.json();

    detections = findPredictions(data);
    counts = {};
    complianceScore = 0;

    for (let i = 0; i < detections.length; i++) {
      let item = detections[i];
      let label = item.class || item.label || "unknown";
      let confidence = item.confidence || 0;

      if (!counts[label]) {
        counts[label] = 0;
      }
      counts[label]++;

      complianceScore += confidence * 20;
    }

    complianceScore = constrain(complianceScore, 0, 100);
    lastSeenTime = millis();

    if (detections.length > 0) {
      statusText = "MODEL CONNECTED";
      updateOutputMessage();
    } else {
      statusText = "NO SIGNAL";
      resetMessage();
    }
  } catch (error) {
    statusText = "ERROR: " + error.message;
  }
}

function findPredictions(data) {
  if (!data || !data.outputs || !data.outputs[0]) {
    return [];
  }

  let output = data.outputs[0];

  for (let key in output) {
    if (Array.isArray(output[key])) {
      return output[key];
    }
  }

  return [];
}

function updateOutputMessage() {
  let foundMicrotrend = false;
  let foundElevated = false;
  let foundBasics = false;

  for (let i = 0; i < detections.length; i++) {
    let label = String(detections[i].class || detections[i].label || "").toLowerCase();

    if (label.includes("micro")) {
      foundMicrotrend = true;
    }

    if (label.includes("elevated") && label.includes("basic")) {
      foundElevated = true;
    }

    if (
      (label.includes("basic") || label.includes("basics")) &&
      !label.includes("elevated")
    ) {
      foundBasics = true;
    }
  }

  if (foundMicrotrend) {
    outputTitle = "MICROTREND DETECTED";
    outputLines = [
      "A microtrend is present.",
      "Try styling it in different ways.",
      "Think about longer-term wear."
    ];
  } else if (foundElevated) {
    outputTitle = "ELEVATED BASICS DETECTED";
    outputLines = [
      "Refined staple pieces detected.",
      "Focus on fit and fabric.",
      "Keep the styling clean."
    ];
  } else if (foundBasics) {
    outputTitle = "BASICS DETECTED";
    outputLines = [
      "Core wardrobe pieces detected.",
      "Simple layering works well.",
      "Timeless over trendy."
    ];
  } else {
    resetMessage();
  }
}

function resetMessage() {
  outputTitle = "SYSTEM CALIBRATING...";
  outputLines = ["Waiting for signal..."];
}

function drawBoxes() {
  for (let i = 0; i < detections.length; i++) {
    let d = detections[i];

    let x = (d.x || 0) - (d.width || 0) / 2;
    let y = (d.y || 0) - (d.height || 0) / 2;
    let w = d.width || 0;
    let h = d.height || 0;

    noFill();
    stroke(PINK_R, PINK_G, PINK_B);
    strokeWeight(2);
    rect(x, y, w, h);

    fill(PINK_R, PINK_G, PINK_B, 40);
    noStroke();
    rect(x, y - 24, 180, 24);

    fill(PINK_R, PINK_G, PINK_B);
    textSize(14);
    textAlign(LEFT, CENTER);

    let label = d.class || d.label || "unknown";
    let percent = int((d.confidence || 0) * 100);
    text(label + " " + percent + "%", x + 6, y - 12);
  }
}

function drawScanline() {
  scanY += 3;

  if (scanY > height) {
    scanY = 0;
  }

  stroke(PINK_R, PINK_G, PINK_B, 180);
  strokeWeight(2);
  line(0, scanY, width, scanY);
}

function drawHUD() {
  let stale = millis() - lastSeenTime > HOLD_MS;

  fill(PINK_R, PINK_G, PINK_B, 40);
  stroke(PINK_R, PINK_G, PINK_B, 120);
  rect(0, 0, width, 60);

  noStroke();
  fill(PINK_R, PINK_G, PINK_B);
  textAlign(LEFT, CENTER);
  textSize(28);
  text("trend classification", 18, 22);

  textSize(16);
  text(statusText, 18, 45);

  fill(PINK_R, PINK_G, PINK_B, 40);
  stroke(PINK_R, PINK_G, PINK_B, 120);
  rect(width - 240, 0, 240, 60);

  noStroke();
  fill(PINK_R, PINK_G, PINK_B, stale ? 120 : 240);
  textAlign(RIGHT, CENTER);
  textSize(18);
  text("COMPLIANCE", width - 15, 20);

  textSize(26);
  text(int(complianceScore) + "%", width - 15, 43);

  fill(PINK_R, PINK_G, PINK_B, 35);
  stroke(PINK_R, PINK_G, PINK_B, 120);
  rect(0, height - 120, width, 120);

  noStroke();
  fill(PINK_R, PINK_G, PINK_B);
  textAlign(LEFT, TOP);
  textSize(16);
  text("DETECTIONS:", 18, height - 108);

  let countText = "";
  let keys = Object.keys(counts);

  if (keys.length === 0) {
    countText = "none";
  } else {
    for (let i = 0; i < keys.length; i++) {
      countText += keys[i] + ": " + counts[keys[i]];
      if (i < keys.length - 1) {
        countText += "   •   ";
      }
    }
  }

  text(countText, 18, height - 84);

  fill(PINK_R, PINK_G, PINK_B, 35);
  stroke(PINK_R, PINK_G, PINK_B, 140);
  rect(width - 390, height - 105, 370, 88, 12);

  noStroke();
  fill(PINK_R, PINK_G, PINK_B);
  textSize(20);
  text(outputTitle, width - 375, height - 95);

  textSize(15);
  for (let i = 0; i < outputLines.length; i++) {
    text(outputLines[i], width - 375, height - 68 + i * 16);
  }
}

function getBase64Image() {
  let canvasElement = document.querySelector("canvas");
  let dataURL = canvasElement.toDataURL("image/jpeg", 0.7);
  return dataURL.split(",")[1];
}






