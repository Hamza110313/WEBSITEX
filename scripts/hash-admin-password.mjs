#!/usr/bin/env node
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import readline from 'readline';

const N = 16384;
const r = 8;
const p = 1;
const KEY_LEN = 64;

function hashPasswordScrypt(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, KEY_LEN, { N, r, p }).toString('hex');
  return `scrypt$${N}$${r}$${p}$${salt}$${derived}`;
}

function hashPasswordBcrypt(password) {
  return bcrypt.hashSync(password, 12);
}

function readPasswordHidden(prompt) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
      terminal: true,
    });
    const stdoutWrite = process.stdout.write.bind(process.stdout);
    let muted = false;
    rl._writeToOutput = (str) => {
      if (!muted) stdoutWrite(str);
    };
    rl.question(prompt, (answer) => {
      muted = false;
      stdoutWrite('\n');
      rl.close();
      resolve(answer);
    });
    muted = true;
  });
}

async function main() {
  const args = process.argv.slice(2);
  const useBcrypt = args.includes('--bcrypt');
  const argPassword = args.find((a) => a !== '--bcrypt');
  let password = argPassword;

  if (!password) {
    if (process.stdin.isTTY) {
      password = await readPasswordHidden('Enter admin password (min 10 chars): ');
    } else {
      password = await new Promise((resolve) => {
        let data = '';
        process.stdin.setEncoding('utf8');
        process.stdin.on('data', (chunk) => {
          data += chunk;
        });
        process.stdin.on('end', () => resolve(data.trim()));
      });
    }
  }

  if (!password || password.length < 10) {
    console.error('Error: Please provide a strong password of at least 10 characters.');
    process.exit(1);
  }

  const hash = useBcrypt ? hashPasswordBcrypt(password) : hashPasswordScrypt(password);
  const secret = crypto.randomBytes(32).toString('hex');
  const formatLabel = useBcrypt ? 'bcrypt ($2b$12$...)' : 'scrypt (scrypt$16384$...)';

  console.log('\n====================================================================');
  console.log(`Generated ${formatLabel} hash successfully.`);
  console.log('Add these in Vercel > Project Settings > Environment Variables:');
  console.log('(Paste values verbatim — do NOT wrap in quotes; keep every "$" sign.)');
  console.log('====================================================================\n');
  console.log('ADMIN_EMAIL=<your-admin-email>');
  console.log(`ADMIN_PASSWORD_HASH=${hash}`);
  console.log(`AUTH_SECRET=${secret}`);
  console.log('\nIMPORTANT:');
  console.log('  1. Never add a VITE_ or NEXT_PUBLIC_ prefix to these variables.');
  console.log('  2. Select "Production" (and "Preview" if needed) in Vercel.');
  console.log('  3. Trigger a fresh REDEPLOY in Vercel after saving environment variables.');
  console.log('  4. Sign in at /admin/login using your plain-text password (not the hash).\n');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
