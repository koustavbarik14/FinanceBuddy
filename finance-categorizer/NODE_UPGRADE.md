Windows Node.js upgrade instructions

Option A — use nvm-windows (recommended for switching versions)

1. Download and install nvm-windows: https://github.com/coreybutler/nvm-windows/releases
2. Open a new PowerShell terminal (restart if needed).
3. Install the Node version you want (example 20.19.0):

   nvm install 20.19.0
   nvm use 20.19.0

4. Verify:

   node -v
   npm -v

Option B — official Node installer

1. Download a Node.js installer (LTS or desired 20.x+) from https://nodejs.org/en/download/
2. Run the installer and follow prompts.
3. Open a new PowerShell and verify:

   node -v
   npm -v

After upgrade (either option), in the frontend folder run:

  cd finance-categorizer
  npm install
  npm run dev

If you still see warnings about engine version, ensure your terminal is using the new Node (restart terminal). If you used nvm, run `nvm list`.
