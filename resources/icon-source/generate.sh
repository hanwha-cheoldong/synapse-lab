#!/bin/bash
# Generate Synapse Lab app icons, presets, and macOS tray templates from SVG sources.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_DIR="$(dirname "$(dirname "$SCRIPT_DIR")")"
BUILD_DIR="$PROJECT_DIR/resources/build"
RESOURCES_DIR="$PROJECT_DIR/resources"
APP_ICONS_DIR="$RESOURCES_DIR/app-icons"
TRAY_DIR="$RESOURCES_DIR/tray"
PREVIEW_DIR="$PROJECT_DIR/src/renderer/src/assets/app-icons"
DOCS_DIR="$PROJECT_DIR/docs/site/public/docs"
TMP_DIR=$(mktemp -d)

trap 'rm -rf "$TMP_DIR"' EXIT

for tool in rsvg-convert iconutil cwebp node; do
  if ! command -v "$tool" >/dev/null 2>&1; then
    echo "Error: $tool is required." >&2
    exit 1
  fi
done

DARK_SVG="$SCRIPT_DIR/dark.svg"

# Scale dark.svg by 1.185 around (512,512) to fill 96% of the canvas (for small .icns slots & Win/Linux).
create_filled_dark_svg() {
  local out_svg="$1"
  node -e '
    const fs = require("node:fs");
    const svg = fs.readFileSync(process.argv[1], "utf8");
    const inner = svg.replace(/^<svg[^>]*>/, "").replace(/<\/svg>\s*$/, "");
    const defsMatch = inner.match(/<defs>[\s\S]*?<\/defs>/);
    const defs = defsMatch ? defsMatch[0] : "";
    const body = inner.replace(/<defs>[\s\S]*?<\/defs>/, "");
    const out = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024" fill="none">${defs}<g transform="translate(512,512) scale(1.185) translate(-512,-512)">${body}</g></svg>`;
    fs.writeFileSync(process.argv[2], out);
  ' "$DARK_SVG" "$out_svg"
}

FILLED_DARK_SVG="$TMP_DIR/dark-filled.svg"
create_filled_dark_svg "$FILLED_DARK_SVG"

echo "Generating desktop icons from $DARK_SVG..."

# 1. macOS .icns (trimmed 16/32/64 slots, standard 824/1024 tile for larger slots)
ICONSET_DIR="$TMP_DIR/icon.iconset"
mkdir -p "$ICONSET_DIR"
rsvg-convert -w 16 -h 16 "$FILLED_DARK_SVG" -o "$ICONSET_DIR/icon_16x16.png"
rsvg-convert -w 32 -h 32 "$FILLED_DARK_SVG" -o "$ICONSET_DIR/icon_16x16@2x.png"
cp "$ICONSET_DIR/icon_16x16@2x.png" "$ICONSET_DIR/icon_32x32.png"
rsvg-convert -w 64 -h 64 "$FILLED_DARK_SVG" -o "$ICONSET_DIR/icon_32x32@2x.png"
rsvg-convert -w 128 -h 128 "$DARK_SVG" -o "$ICONSET_DIR/icon_128x128.png"
rsvg-convert -w 256 -h 256 "$DARK_SVG" -o "$ICONSET_DIR/icon_128x128@2x.png"
cp "$ICONSET_DIR/icon_128x128@2x.png" "$ICONSET_DIR/icon_256x256.png"
rsvg-convert -w 512 -h 512 "$DARK_SVG" -o "$ICONSET_DIR/icon_256x256@2x.png"
cp "$ICONSET_DIR/icon_256x256@2x.png" "$ICONSET_DIR/icon_512x512.png"
rsvg-convert -w 1024 -h 1024 "$DARK_SVG" -o "$ICONSET_DIR/icon_512x512@2x.png"
iconutil -c icns "$ICONSET_DIR" -o "$BUILD_DIR/icon.icns"
echo "  -> resources/build/icon.icns"

# 2. Fallbacks & dev icons
rsvg-convert -w 1024 -h 1024 "$DARK_SVG" -o "$BUILD_DIR/icon.png"
echo "  -> resources/build/icon.png (1024x1024)"

rsvg-convert -w 256 -h 256 "$DARK_SVG" -o "$RESOURCES_DIR/icon.png"
echo "  -> resources/icon.png (256x256)"

rsvg-convert -w 256 -h 256 "$FILLED_DARK_SVG" -o "$RESOURCES_DIR/icon-dev.png"
echo "  -> resources/icon-dev.png (256x256, no badge)"

# macOS dev icon: Candidate B (white circle + dark D)
DEV_MAC_SVG="$TMP_DIR/icon-dev-mac.svg"
node -e '
  const fs = require("node:fs");
  const svg = fs.readFileSync(process.argv[1], "utf8").replace(/<\/svg>\s*$/, "");
  const badge = `
  <g filter="url(#tile-shadow)">
    <circle cx="832" cy="832" r="136" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="8" />
    <text x="832" y="880" text-anchor="middle" font-family="SF Pro Display, -apple-system, Helvetica, sans-serif" font-size="146" font-weight="800" fill="#0F172A">D</text>
  </g></svg>`;
  fs.writeFileSync(process.argv[2], svg + badge);
' "$DARK_SVG" "$DEV_MAC_SVG"
rsvg-convert -w 256 -h 256 "$DEV_MAC_SVG" -o "$RESOURCES_DIR/icon-dev-mac.png"
echo "  -> resources/icon-dev-mac.png (256x256, white D badge)"

# 3. Windows ICO & docs favicon
node "$PROJECT_DIR/config/scripts/desktop-distribution/windows/trim-windows-icon-source.mjs"
echo "  -> resources/build/icon.ico"
cp "$BUILD_DIR/icon.ico" "$DOCS_DIR/favicon.ico"
echo "  -> docs/site/public/docs/favicon.ico"

# 4. Light preset (Candidate B: #FFFFFF -> #F5F5F7)
LIGHT_MAC_SVG="$TMP_DIR/light-mac.svg"
LIGHT_WIN_SVG="$TMP_DIR/light-win.svg"
cat > "$LIGHT_MAC_SVG" << 'EOF'
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024" fill="none">
  <defs>
    <linearGradient id="lbg" x1="512" y1="100" x2="512" y2="924" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#FFFFFF" />
      <stop offset="100%" stop-color="#F5F5F7" />
    </linearGradient>
    <radialGradient id="lcyan" cx="35%" cy="30%" r="70%">
      <stop offset="0%" stop-color="#4AE8FF" />
      <stop offset="55%" stop-color="#00BFFF" />
      <stop offset="100%" stop-color="#0077B6" />
    </radialGradient>
    <radialGradient id="lorange" cx="35%" cy="30%" r="70%">
      <stop offset="0%" stop-color="#FF9B3D" />
      <stop offset="55%" stop-color="#FF6700" />
      <stop offset="100%" stop-color="#CC4400" />
    </radialGradient>
    <filter id="light-shadow" x="0" y="0" width="1024" height="1024" filterUnits="userSpaceOnUse">
      <feDropShadow dx="0" dy="16" stdDeviation="18" flood-color="#000000" flood-opacity="0.28" />
    </filter>
  </defs>
  <g filter="url(#light-shadow)">
    <rect x="100" y="100" width="824" height="824" rx="185" fill="url(#lbg)" />
    <rect x="102" y="102" width="820" height="820" rx="183" stroke="rgba(0,0,0,0.10)" stroke-width="4" />
  </g>
  <g transform="translate(512,512) scale(0.72) translate(-512,-512)">
    <circle cx="298" cy="512" r="190" fill="url(#lcyan)" />
    <circle cx="726" cy="512" r="190" fill="url(#lorange)" />
  </g>
</svg>
EOF

cat > "$LIGHT_WIN_SVG" << 'EOF'
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024" fill="none">
  <defs>
    <linearGradient id="lbg" x1="512" y1="100" x2="512" y2="924" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#FFFFFF" />
      <stop offset="100%" stop-color="#F5F5F7" />
    </linearGradient>
    <radialGradient id="lcyan" cx="35%" cy="30%" r="70%">
      <stop offset="0%" stop-color="#4AE8FF" />
      <stop offset="55%" stop-color="#00BFFF" />
      <stop offset="100%" stop-color="#0077B6" />
    </radialGradient>
    <radialGradient id="lorange" cx="35%" cy="30%" r="70%">
      <stop offset="0%" stop-color="#FF9B3D" />
      <stop offset="55%" stop-color="#FF6700" />
      <stop offset="100%" stop-color="#CC4400" />
    </radialGradient>
  </defs>
  <g transform="translate(512,512) scale(1.185) translate(-512,-512)">
    <rect x="100" y="100" width="824" height="824" rx="185" fill="url(#lbg)" />
    <rect x="102" y="102" width="820" height="820" rx="183" stroke="rgba(0,0,0,0.10)" stroke-width="4" />
    <g transform="translate(512,512) scale(0.72) translate(-512,-512)">
      <circle cx="298" cy="512" r="190" fill="url(#lcyan)" />
      <circle cx="726" cy="512" r="190" fill="url(#lorange)" />
    </g>
  </g>
</svg>
EOF

rsvg-convert -w 1024 -h 1024 "$LIGHT_MAC_SVG" -o "$APP_ICONS_DIR/orca-watercolor-mac.png"
rsvg-convert -w 1024 -h 1024 "$LIGHT_WIN_SVG" -o "$APP_ICONS_DIR/orca-watercolor.png"
cwebp -quiet -q 92 -resize 256 256 "$APP_ICONS_DIR/orca-watercolor-mac.png" -o "$PREVIEW_DIR/orca-watercolor-preview.webp"
echo "  -> light preset PNGs & preview WebP"

# 5. macOS Menu Bar Tray Template (centered 22x14pt / 44x28px @2x)
TRAY_SVG="$TMP_DIR/tray.svg"
cat > "$TRAY_SVG" << 'EOF'
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 44 28" width="44" height="28">
  <circle cx="16" cy="14" r="4.8" fill="#000000" />
  <circle cx="28" cy="14" r="4.8" fill="#000000" />
</svg>
EOF
rsvg-convert -w 22 -h 14 "$TRAY_SVG" -o "$TRAY_DIR/orca-menu-barTemplate.png"
rsvg-convert -w 44 -h 28 "$TRAY_SVG" -o "$TRAY_DIR/orca-menu-barTemplate@2x.png"
echo "  -> resources/tray/orca-menu-barTemplate{,@2x}.png"

# 6. Mobile assets (mobile/assets/)
MOBILE_ASSETS_DIR="$PROJECT_DIR/mobile/assets"
if [ -d "$MOBILE_ASSETS_DIR" ]; then
  LIGHT_SVG="$SCRIPT_DIR/light.svg"
  MONO_SVG="$SCRIPT_DIR/mono.svg"

  # Helper: convert RGBA PNG to RGB (colorType 2, no alpha) using pngjs
  flatten_rgb() {
    node -e '
      const fs = require("node:fs");
      const { PNG } = require("pngjs");
      const src = PNG.sync.read(fs.readFileSync(process.argv[1]));
      const out = new PNG({ width: src.width, height: src.height, colorType: 2, inputColorType: 6, inputHasAlpha: true });
      src.data.copy(out.data);
      fs.writeFileSync(process.argv[2], PNG.sync.write(out, { colorType: 2, inputColorType: 6, inputHasAlpha: true }));
    ' "$1" "$2"
  }

  # mobile/assets/icon.png (1024x1024 RGB, full-bleed dark gradient)
  MOBILE_ICON_SVG="$TMP_DIR/mobile-icon.svg"
  node -e '
    const fs = require("node:fs");
    const svg = fs.readFileSync(process.argv[1], "utf8");
    const defsMatch = svg.match(/<defs>[\s\S]*?<\/defs>/);
    const defs = defsMatch ? defsMatch[0] : "";
    const out = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024" fill="none">
      <defs>
        <linearGradient id="mbg" x1="512" y1="0" x2="512" y2="1024" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#141E33" />
          <stop offset="100%" stop-color="#070B14" />
        </linearGradient>
        ${defs.replace(/^<defs>|<\/defs>$/g, "")}
      </defs>
      <rect width="1024" height="1024" fill="url(#mbg)" />
      <circle cx="468" cy="512" r="165" fill="url(#gap-glow-cyan)" />
      <circle cx="556" cy="512" r="165" fill="url(#gap-glow-orange)" />
      <circle cx="336" cy="512" r="162" fill="url(#cyan-dot)" />
      <circle cx="688" cy="512" r="162" fill="url(#orange-dot)" />
    </svg>`;
    fs.writeFileSync(process.argv[2], out);
  ' "$DARK_SVG" "$MOBILE_ICON_SVG"
  rsvg-convert -w 1024 -h 1024 "$MOBILE_ICON_SVG" -o "$TMP_DIR/mobile-icon-rgba.png"
  flatten_rgb "$TMP_DIR/mobile-icon-rgba.png" "$MOBILE_ASSETS_DIR/icon.png"

  # mobile/assets/adaptive-icon.png (1024x1024 RGBA foreground)
  ADAPTIVE_SVG="$TMP_DIR/mobile-adaptive.svg"
  node -e '
    const fs = require("node:fs");
    const svg = fs.readFileSync(process.argv[1], "utf8");
    const inner = svg.replace(/^<svg[^>]*>/, "").replace(/<\/svg>\s*$/, "");
    const defsMatch = inner.match(/<defs>[\s\S]*?<\/defs>/);
    const defs = defsMatch ? defsMatch[0] : "";
    const body = inner.replace(/<defs>[\s\S]*?<\/defs>/, "");
    const out = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024" fill="none">${defs}<g transform="translate(512,512) scale(0.66) translate(-512,-512)">${body}</g></svg>`;
    fs.writeFileSync(process.argv[2], out);
  ' "$LIGHT_SVG" "$ADAPTIVE_SVG"
  rsvg-convert -w 1024 -h 1024 "$ADAPTIVE_SVG" -o "$MOBILE_ASSETS_DIR/adaptive-icon.png"

  # mobile/assets/splash-icon.png (400x255 RGBA, monochrome white)
  SPLASH_SVG="$TMP_DIR/mobile-splash.svg"
  cat > "$SPLASH_SVG" << 'EOF'
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 255" width="400" height="255" fill="#FFFFFF">
  <circle cx="118" cy="127.5" r="72" />
  <circle cx="282" cy="127.5" r="72" />
</svg>
EOF
  rsvg-convert -w 400 -h 255 "$SPLASH_SVG" -o "$MOBILE_ASSETS_DIR/splash-icon.png"

  # mobile/assets/notification-icon.png (56x56 RGBA, monochrome white alpha mask)
  NOTIF_SVG="$TMP_DIR/mobile-notif.svg"
  cat > "$NOTIF_SVG" << 'EOF'
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 56 56" width="56" height="56" fill="#FFFFFF">
  <circle cx="15.5" cy="28" r="10.5" />
  <circle cx="40.5" cy="28" r="10.5" />
</svg>
EOF
  rsvg-convert -w 56 -h 56 "$NOTIF_SVG" -o "$MOBILE_ASSETS_DIR/notification-icon.png"

  # mobile/assets/favicon.png (48x48 RGB, dark background + colored logo)
  FAVICON_SVG="$TMP_DIR/mobile-favicon.svg"
  node -e '
    const fs = require("node:fs");
    const svg = fs.readFileSync(process.argv[1], "utf8");
    const inner = svg.replace(/^<svg[^>]*>/, "").replace(/<\/svg>\s*$/, "");
    const defsMatch = inner.match(/<defs>[\s\S]*?<\/defs>/);
    const defs = defsMatch ? defsMatch[0].replace(/^<defs>|<\/defs>$/g, "") : "";
    const body = inner.replace(/<defs>[\s\S]*?<\/defs>/, "");
    const out = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024" fill="none">
      <defs>
        <linearGradient id="fbg" x1="512" y1="0" x2="512" y2="1024" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#141E33" />
          <stop offset="100%" stop-color="#070B14" />
        </linearGradient>
        ${defs}
      </defs>
      <rect width="1024" height="1024" fill="url(#fbg)" />
      <g transform="translate(512,512) scale(0.85) translate(-512,-512)">${body}</g>
    </svg>`;
    fs.writeFileSync(process.argv[2], out);
  ' "$LIGHT_SVG" "$FAVICON_SVG"
  rsvg-convert -w 48 -h 48 "$FAVICON_SVG" -o "$TMP_DIR/mobile-favicon-rgba.png"
  flatten_rgb "$TMP_DIR/mobile-favicon-rgba.png" "$MOBILE_ASSETS_DIR/favicon.png"
  echo "  -> mobile/assets/{icon,adaptive-icon,splash-icon,notification-icon,favicon}.png"
fi

echo "Done!"
