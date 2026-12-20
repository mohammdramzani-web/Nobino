// Adds notification permissions, portrait lock and the notification icon to the generated Android project.
const fs = require('fs');
const path = require('path');
const p = 'android/app/src/main/AndroidManifest.xml';
let x = fs.readFileSync(p, 'utf8');
const perms = [
  'android.permission.POST_NOTIFICATIONS',
  'android.permission.SCHEDULE_EXACT_ALARM',
  'android.permission.USE_EXACT_ALARM',
  'android.permission.RECEIVE_BOOT_COMPLETED',
  'android.permission.VIBRATE',
  'android.permission.WAKE_LOCK'
];
for (const perm of perms) {
  if (!x.includes(perm)) x = x.replace('</manifest>', `    <uses-permission android:name="${perm}" />\n</manifest>`);
}
if (!x.includes('screenOrientation')) x = x.replace('<activity', '<activity\n            android:screenOrientation="portrait"');
fs.writeFileSync(p, x);
console.log('AndroidManifest patched');

// small white notification icon (Android draws status-bar icons as a white silhouette)
const src = 'assets/notif-small.png';
const dstDir = 'android/app/src/main/res/drawable';
if (fs.existsSync(src)) {
  fs.mkdirSync(dstDir, { recursive: true });
  fs.copyFileSync(src, path.join(dstDir, 'ic_stat_nobino.png'));
  console.log('Notification icon copied');
}
