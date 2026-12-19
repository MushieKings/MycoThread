# Working on MycoThread

MycoThread uses the [GNU General Public License, version 3 only](LICENSE). Please submit changes you have permission to share under those terms.

## Reproducing a problem

Use a temporary folder and fictional messages. Include the browser version, Linux distribution, native or Flatpak installation, provider, recording mode and steps to reproduce. For a capture problem, include relevant counts or timing lines from **Recording settings → Check this chat**.

Keep real transcripts, chat URLs, project paths, screenshots with private content and generated extension files out of reports. See [Security](SECURITY.md) for sensitive issues.

## Testing a change

1. Edit [myco_thread.py](myco_thread.py) in the source tree. It contains the Python writer, browser scripts, manifests and icons. Installation regenerates the files in the installed folder.
2. For provider changes, add a small synthetic page fixture to [the browser tests](tests/browser.cjs). Document changes to permissions or storage in [Privacy](PRIVACY.md).
3. Run both commands in [Testing](docs/TESTING.md) and complete the desktop checks relevant to your change. Describe the results and any gaps.

## Updating icons

Edit [branding/mycothread.svg](branding/mycothread.svg) and run `node branding/build-icons.cjs` from the project root with Inkscape installed. This refreshes the 16 px toolbar SVG, the 320 px project PNG and the four PNGs embedded in the installer. Check the result on light and dark backgrounds. The README uses [a separate banner](branding/MycoThread-banner.png). Installing MycoThread requires neither Node nor Inkscape.
