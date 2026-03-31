/**
 * Run once to create the initial admin account:
 *   node seed-admin.js
 */
require('dotenv').config({ override: true });
const bcrypt = require('bcrypt');
const db     = require('./db');

async function main() {
  const email     = 'rafael.moshe@gmail.com';
  const password  = 'ChangeMe123!';   // ← change after first login
  const firstName = 'Rafael';
  const lastName  = 'Moshe';

  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (existing) {
    console.log(`Admin account already exists for ${email} (id=${existing.id})`);
    process.exit(0);
  }

  const hash = await bcrypt.hash(password, 12);
  const result = db.prepare(
    `INSERT INTO users (first_name, last_name, email, password_hash, role) VALUES (?,?,?,?,'admin')`
  ).run(firstName, lastName, email, hash);

  console.log(`\n✅  Admin account created!`);
  console.log(`    Email:    ${email}`);
  console.log(`    Password: ${password}`);
  console.log(`    ID:       ${result.lastInsertRowid}`);
  console.log(`\n⚠️   Log in at /login.html and change your password in the Admin tab.\n`);
}

main().catch(err => { console.error(err); process.exit(1); });
