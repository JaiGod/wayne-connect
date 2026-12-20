#!/bin/sh
# Bundles src/scene/scene3d.js (+ three.js) into src/assets/scene3d.js.
# Needs: npm i three@0.170 esbuild   (run from a folder that has them, or set NODE_PATH)
cd "$(dirname "$0")/../.." && npx esbuild src/scene/scene3d.js --bundle --minify --format=esm --target=es2020 --outfile=src/assets/scene3d.js
