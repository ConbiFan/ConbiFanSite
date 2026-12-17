#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

# Quick syntax checks before deploy
node --check owner.js

# Stage all changes
git add -A

# Commit only if there are staged changes
if git diff --cached --quiet; then
  echo "No changes to commit."
else
  git commit -m "Deploy site update"
fi

# Push to GitHub Pages source branch
git push origin main