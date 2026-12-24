const STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900];
let baseHex = "#3d5a3d";
let paletteName = "moss";
let currentTab = "css";

function hexToRgb(hex) {
  const h = String(hex || "").replace("#", "");
  const full = h.length === 3 ? h.split("").map(c => c + c).join("") : h;
  const n = parseInt(full, 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}
function rgbToHex(rgb) {
  const to = n => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, "0");
  return "#" + to(rgb.r) + to(rgb.g) + to(rgb.b);
}
function mix(a, b, t) {
  return {
    r: a.r + (b.r - a.r) * t,
    g: a.g + (b.g - a.g) * t,
    b: a.b + (b.b - a.b) * t,
  };
}
function luminance(rgb) {
  const f = v => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * f(rgb.r) + 0.7152 * f(rgb.g) + 0.0722 * f(rgb.b);
}
function contrast(rgb1, rgb2) {
  const l1 = luminance(rgb1), l2 = luminance(rgb2);
  const light = Math.max(l1, l2);
  const dark = Math.min(l1, l2);
  return (light + 0.05) / (dark + 0.05);
}

function buildPalette(base) {
  const white = { r: 255, g: 255, b: 255 };
  const black = { r: 0, g: 0, b: 0 };
  return STEPS.map(step => {
    let rgb;
    if (step < 500) {
      const t = (500 - step) / 500;
      rgb = mix(base, white, t * 0.9);
    } else if (step === 500) {
      rgb = base;
    } else {
      const t = (step - 500) / 400;
      rgb = mix(base, black, t * 0.75);
    }
    const hex = rgbToHex(rgb);
    const cWhite = contrast(rgb, white);
    const cBlack = contrast(rgb, black);
    return {
      step, hex, rgb,
      white: { ratio: cWhite, aa: cWhite >= 4.5, aaa: cWhite >= 7 },
      black: { ratio: cBlack, aa: cBlack >= 4.5, aaa: cBlack >= 7 },
    };
  });
}

function toCSS(palette, name) {
  const lines = [":root {"];
  palette.forEach(s => lines.push(`  --${name}-${s.step}: ${s.hex};`));
  lines.push("}");
  return lines.join("\n");
}
function toTailwind(palette, name) {
  const entries = palette.map(s => `        ${s.step}: "${s.hex}",`).join("\n");
  return [
    "module.exports = {",
    "  theme: {",
    "    extend: {",
    "      colors: {",
    `        ${name}: {`,
    entries,
    "        },",
    "      },",
    "    },",
    "  },",
    "};"
  ].join("\n");
}
function toJSON(palette, name) {
  const obj = { name, colors: {} };
  palette.forEach(s => { obj.colors[s.step] = s.hex; });
  return JSON.stringify(obj, null, 2);
}

const els = {
  baseColor: document.getElementById("base-color"),
  hexInput: document.getElementById("hex-input"),
  nameInput: document.getElementById("palette-name"),
  palette: document.getElementById("palette"),
  exportCode: document.getElementById("export-code"),
  copyBtn: document.getElementById("copy-export"),
  downloadBtn: document.getElementById("download-export"),
  tabs: document.querySelectorAll(".tab"),
};

function renderPalette() {
  const palette = buildPalette(hexToRgb(baseHex));
  els.palette.innerHTML = palette.map(s => {
    const textColor = s.black.ratio > s.white.ratio ? "#1c1c1c" : "#ffffff";
    return `
      <div class="swatch-row">
        <div class="swatch-step">${s.step}</div>
        <div class="swatch-bar" style="background:${s.hex}; color:${textColor}">
          ${s.hex}
        </div>
        <div class="swatch-badges">
          <span class="badge ${s.white.aa ? "pass" : "fail"}" title="White text contrast ${s.white.ratio.toFixed(2)}:1">W ${s.white.ratio.toFixed(1)}</span>
          <span class="badge ${s.black.aa ? "pass" : "fail"}" title="Black text contrast ${s.black.ratio.toFixed(2)}:1">B ${s.black.ratio.toFixed(1)}</span>
        </div>
      </div>
    `;
  }).join("");
  renderExport(palette);
}

function renderExport(palette) {
  const p = palette || buildPalette(hexToRgb(baseHex));
  let code = "";
  if (currentTab === "css") code = toCSS(p, paletteName);
  else if (currentTab === "tailwind") code = toTailwind(p, paletteName);
  else code = toJSON(p, paletteName);
  els.exportCode.textContent = code;
}

els.baseColor.addEventListener("input", e => {
  baseHex = e.target.value;
  els.hexInput.value = baseHex;
  renderPalette();
});

els.hexInput.addEventListener("input", e => {
  let v = e.target.value.trim();
  if (!v.startsWith("#")) v = "#" + v;
  if (/^#[0-9a-fA-F]{6}$/.test(v)) {
    baseHex = v.toLowerCase();
    els.baseColor.value = baseHex;
    renderPalette();
  }
});

els.nameInput.addEventListener("input", e => {
  paletteName = e.target.value.trim().toLowerCase().replace(/[^a-z0-9-]/g, "") || "palette";
  renderPalette();
});

els.tabs.forEach(tab => {
  tab.addEventListener("click", () => {
    els.tabs.forEach(t => t.classList.remove("active"));
    tab.classList.add("active");
    currentTab = tab.dataset.tab;
    renderExport();
  });
});

els.copyBtn.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(els.exportCode.textContent);
    els.copyBtn.textContent = "Copied";
    setTimeout(() => { els.copyBtn.textContent = "Copy"; }, 1200);
  } catch (err) {
    alert("Could not copy.");
    console.error(err);
  }
});

els.downloadBtn.addEventListener("click", () => {
  const code = els.exportCode.textContent;
  const ext = currentTab === "css" ? "css" : currentTab === "tailwind" ? "js" : "json";
  const mime = currentTab === "json" ? "application/json" : "text/plain";
  const blob = new Blob([code], { type: mime + ";charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${paletteName}.${ext}`;
  a.click();
  URL.revokeObjectURL(url);
});

document.getElementById("year").textContent = new Date().getFullYear();
renderPalette();
