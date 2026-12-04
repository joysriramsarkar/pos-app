import { execSync } from 'child_process';
import { existsSync, readdirSync, rmSync } from 'fs';
import { join } from 'path';

console.log('[Build] Target: Node.js standalone (Docker / self-hosted)');

// Step 1: Prisma Client generation
console.log('[Build] Step 1: Generating Prisma client...');
execSync('npm run db:generate', { stdio: 'inherit' });

// Step 2: Next.js build
console.log('[Build] Step 2: Compiling Next.js application...');
execSync('npx next build', { stdio: 'inherit' });

// Step 3: Copy static assets for the standalone server (Docker / Node.js)
try {
  execSync('npx shx mkdir -p .next/standalone/.next && npx shx cp -r public .next/standalone/public && npx shx cp -r .next/static .next/standalone/.next/static', { stdio: 'inherit' });
} catch {
  // Non-fatal if standalone folders already exist
}

// Step 4: Next.js copies local .env files into the standalone output. Those
// files contain real database/API secrets and must never ship in an artifact.
const standaloneDir = '.next/standalone';
if (existsSync(standaloneDir)) {
  for (const entry of readdirSync(standaloneDir)) {
    const isLocalEnv =
      entry === '.env' || (entry.startsWith('.env.') && entry !== '.env.example');
    if (isLocalEnv) {
      rmSync(join(standaloneDir, entry), { force: true });
      console.log(`[Build] Removed secret-bearing ${entry} from standalone output`);
    }
  }
}

console.log('[Build] Build completed successfully! ✨');
