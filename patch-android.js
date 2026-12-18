// Adds notification permissions + portrait lock to the generated Android project.
const fs = require('fs');
const p = 'android/app/src/main/AndroidManifest.xml';
let x = fs.readFileSync(p, 'utf8');
const perms = [
  'android.permission.POST_NOTIFICATIONS',
  'android.permission.SCHEDULE_EXACT_ALARM',
  'android.permission.USE_EXACT_ALARM',
  'android.permission.RECEIVE_BOOT_COMPLETED',
  'android.permission.VIBRATE'
];
for (const perm of perms) {
  if (!x.includes(perm)) x = x.replace('</manifest>', `    <uses-permission android:name="${perm}" />\n</manifest>`);
}
if (!x.includes('screenOrientation')) x = x.replace('<activity', '<activity\n            android:screenOrientation="portrait"');
fs.writeFileSync(p, x);
console.log('AndroidManifest patched');
