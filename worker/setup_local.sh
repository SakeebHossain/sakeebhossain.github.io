#!/usr/bin/env bash
# Download local render tools and Piper voices. Safe to re-run.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
TOOLS="${TOOLS_DIR:-$HOME/tools}"
mkdir -p "$TOOLS" "$ROOT/assets/voices" "$ROOT/assets/sets" "$ROOT/assets/characters"

BLENDER_VERSION="5.2.6"
BLENDER_SHA256="cb46b4a3f2cb033e4a1813d024ca5b184bd8738194e5aca8e6d313cd8a4cde4e"
RHUBARB_VERSION="1.14.0"

if [[ ! -x "$TOOLS/blender/blender-${BLENDER_VERSION}-linux-x64/blender" ]]; then
  curl -fL --retry 4 -A "Mozilla/5.0" -o /tmp/blender.tar.xz \
    "https://mirror.blender.org/release/Blender5.2/blender-${BLENDER_VERSION}-linux-x64.tar.xz"
  echo "${BLENDER_SHA256}  /tmp/blender.tar.xz" | sha256sum -c -
  mkdir -p "$TOOLS/blender"
  tar -xJf /tmp/blender.tar.xz -C "$TOOLS/blender"
fi

if [[ ! -x "$TOOLS/rhubarb/Rhubarb-Lip-Sync-${RHUBARB_VERSION}-Linux/rhubarb" ]]; then
  curl -fL --retry 4 -o /tmp/rhubarb.zip \
    "https://github.com/DanielSWolf/rhubarb-lip-sync/releases/download/v${RHUBARB_VERSION}/Rhubarb-Lip-Sync-${RHUBARB_VERSION}-Linux.zip"
  mkdir -p "$TOOLS/rhubarb"
  unzip -qo /tmp/rhubarb.zip -d "$TOOLS/rhubarb"
fi

python3 -m venv "$TOOLS/venv"
"$TOOLS/venv/bin/pip" install -q --upgrade pip
"$TOOLS/venv/bin/pip" install -q -r "$ROOT/worker/requirements.txt"

for voice in amy ryan; do
  base="https://huggingface.co/rhasspy/piper-voices/resolve/main/en/en_US/${voice}/medium/en_US-${voice}-medium"
  curl -fL --retry 3 -o "$ROOT/assets/voices/en_US-${voice}-medium.onnx" "${base}.onnx"
  curl -fL --retry 3 -o "$ROOT/assets/voices/en_US-${voice}-medium.onnx.json" "${base}.onnx.json"
done

BLENDER="$TOOLS/blender/blender-${BLENDER_VERSION}-linux-x64/blender"
"$BLENDER" -b --python "$ROOT/worker/build_assets.py" -- --out "$ROOT/assets"

cat <<EOF
Local tools ready.
  export BLENDER_BIN=$BLENDER
  export RHUBARB_BIN=$TOOLS/rhubarb/Rhubarb-Lip-Sync-${RHUBARB_VERSION}-Linux/rhubarb
  export PIPER_PYTHON=$TOOLS/venv/bin/python
  export ASSETS_DIR=$ROOT/assets
  # This machine has no NVIDIA GPU. EEVEE will use Mesa llvmpipe only when:
  export ALLOW_SOFTWARE_GL=1
  export EEVEE_SAMPLES=4
  cd $ROOT/worker && \$PIPER_PYTHON pipeline.py --input test_storyboard.json
EOF
