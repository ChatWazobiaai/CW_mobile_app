// Pins JitsiWebRTC to a podspec mirror: the CocoaPods CDN redirect for it fails, which breaks `pod install`.
// Lives in a plugin so `expo prebuild --clean` keeps the fix.
const { withDangerousMod } = require('expo/config-plugins');
const fs = require('fs');
const path = require('path');

const LINE = "  pod 'JitsiWebRTC', :podspec => 'https://cdn.jsdelivr.net/cocoa/Specs/6/3/d/JitsiWebRTC/155.0.1/JitsiWebRTC.podspec.json'";

module.exports = function withJitsiWebRTCPod(config) {
  return withDangerousMod(config, [
    'ios',
    (cfg) => {
      const file = path.join(cfg.modRequest.platformProjectRoot, 'Podfile');
      let podfile = fs.readFileSync(file, 'utf8');
      if (!podfile.includes("pod 'JitsiWebRTC'")) {
        podfile = podfile.replace(/(\n\s*use_expo_modules!\n)/, `$1${LINE}\n`);
        fs.writeFileSync(file, podfile);
      }
      return cfg;
    },
  ]);
};
