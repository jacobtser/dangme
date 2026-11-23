#!/usr/bin/env sh
# Clean .next and node_modules, then rebuild with long timeout
rm -rf .next node_modules
npm install
npm run build --timeout 300000