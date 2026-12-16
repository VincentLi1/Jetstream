# Try Slipstream from an iPhone

Use Safari on the phone and leave the Mac awake on the same trusted private Wi-Fi. You do not need iPhone Mirroring, an App Store download or model weights on the phone. The game and movement controller run in the browser. Only the optional instruction model runs on the Mac.

## Pair once per session

1. On the Mac, open **Pair iPhone.command** in the project folder. Alternatively, open Terminal in the folder and run `zsh "Pair iPhone.command"`. The launcher needs Node 22+ and npm. It installs a pinned QR library on the first run. If you want JevOS, first complete [local setup](SLOW.md) once. The Mac used for development already has the model.
2. Scan the code on the Mac with the iPhone Camera and open the link in Safari. The pairing page also has a copyable link. Keep that link private. The label above the instructions tells you whether JevOS loaded.
3. Tap **Start run**, then **Dictate**. Tap the microphone on the iPhone keyboard, say “Chase tail”, check the words and tap **Apply**. Try “Seek food” next. Preset buttons and typing work too. In JevOS mode try “Move closer to the tail”. Watch **Active rules** to catch misunderstandings.
4. Tap **Stop** to stop the simulation. Press Control-C in the Mac terminal to disconnect. The link expires after 15 minutes. An already loaded local simulation can keep running until stopped or hidden.

<img src="phone.png" width="325" alt="iPhone layout with the active rule, Stop and Dictate buttons, presets and timing readouts">

## How voice works

On the Wi-Fi page, **Dictate** focuses the text field. iOS controls its microphone and speech processing. Safari cannot turn keyboard dictation on for you. If the keyboard mic is missing, check **Settings → General → Keyboard → Enable Dictation**. [Apple’s Dictation guide](https://support.apple.com/guide/iphone/iph2c0651d2/ios) explains availability and processing.

On supported secure pages, including compatible browsers on Mac localhost, **Speak** requests permission for a single utterance and applies its final transcript immediately. Tap **Cancel** to discard it. “Stop” ends the run. Intermediate words never trigger a command. The browser may use a speech provider. Slipstream stores no audio and omits transcripts from exported traces. The screen keeps the last recognized phrase until you replace it. Rewrite timing starts with submitted text, excluding speech and keyboard time.

## Privacy and troubleshooting

- Use a trusted home network. The temporary LAN link uses unencrypted HTTP. Anyone who obtains it and can reach the Mac can load the simulator and use its bounded model endpoint. Do not send sensitive instructions. No router configuration or public tunnel is needed.
- The Mac binds one private IPv4 interface, uses a new random path and port, and serves only the lab on that link. The QR display is loopback-only. The model stays behind the existing loopback server, with a limit of 100 requests. Each tab runs its own simulation. The phone does not control your Mac desktop.
- If Safari cannot connect, check both devices are on the same non-guest network. A firewall or Wi-Fi client isolation may block the connection. Do not disable the firewall. Restart pairing if the network changes.
- If JevOS is missing, busy or declined by the memory guard at startup, pairing defaults to local grammar. To force this mode, run `node phone.js --grammar` after installing dependencies. If a model session ends mid-run, select **Local grammar** or restart pairing. A model failure keeps the previous rules.
- Commands like `seek food` and `stay upper` work before starting. Free-form model interpretation is available during a run. Hiding the page stops that run.

## Verification

The mobile flow was tested in Playwright WebKit at widths from 320 to 768 pixels, with synthetic touch input. The live Wi-Fi test on the Mac reached JevOS from WebKit and changed the active rule. A mocked speech recognizer in Chromium checks interim and final results, cancellation, permission denial and spoken stop. A physical iPhone, actual microphone recognition and network isolation between devices still need a hands-on check.

From the repository root, install the optional browser tools and run the tests below. The default test is loopback only. The last two tests briefly open the private Wi-Fi link. The live test requires JevOS and enough memory.

```sh
npm ci --ignore-scripts
npm install --no-save --package-lock=false playwright@1.58.2
npx playwright install chromium webkit
node mobile-test.js
node mobile-test.js --wifi
node mobile-test.js --live
```
