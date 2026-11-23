# Clear .next directory
Remove-Item -Recurse -Force .next -ErrorAction SilentlyContinue

# Run Next.js build with extended timeout
npm run build