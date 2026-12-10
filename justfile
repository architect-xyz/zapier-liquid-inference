#!/usr/bin/env -S just --justfile

# The Zapier integration of Architect Inference.

# List all available commands
[private]
default:
  @just --list

# This recipe must run exactly what the `zapier-app` CI job of the source
# repository runs. The leak check exists only there, because it guards the
# copy of this folder to the public repository.
#
# Check the format, test the steps, run Zapier's own checks and the leak check
check:
  npm ci
  npm run format:check
  npm test
  npm run validate
  if [ -f ../scripts/check-public-leaks.py ]; then python3 ../scripts/check-public-leaks.py zapier; fi

# Format the JavaScript files
format:
  npm run format

# Upload this version to Zapier; needs `npx zapier-platform login` and `.zapierapprc`
push:
  npm ci
  npm test
  npx zapier-platform push
