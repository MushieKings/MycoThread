# Privacy and data flow

The browser extension runs on chatgpt.com, gemini.google.com and claude.ai in regular tabs. It checks conversation identity so remembered chats can resume. An OFF badge means recording is off. The content script still checks for navigation. No clipboard-reading permission, provider API key or MycoThread account is required.

On a recognized Send gesture in an enabled conversation, the extension briefly compares the composer text against the posted prompt. Both modes that save responses watch the rendered answer while you switch tabs. Response-only mode uses the prompt for matching inside the recorded tab and only sends it to the writer when you explicitly save it. A copied message is extracted from the page. Captured text may include sensitive data and formatting may differ from the website.

Before queuing an automatic response for Undo, the content script checks for completion and stable text in the tab. A confirmed pending item contains its text, role, routing identifiers, chat ID and timestamp in extension session memory. Switching tabs leaves the countdown running. Closing a tab does not guarantee cancellation. Use Undo or Pause and check the result. Quitting the browser, reloading the extension, session storage limits or a crash may lose unsaved items. The pending queue belongs to the browser profile. Other profiles cannot display its Undo list.

The toolbar opens a separate window per source tab. The extension keeps browser window and tab identifiers in session storage, and uses a tab ID and a temporary session identifier in the local window address. No chat path or text is needed in that address.

Review proposals stay in the control panel's memory. They expire after five minutes. Closing the panel discards an unconfirmed proposal. Fresh setup attempts to enable Keep Above if KWin is running. Upgrades leave the rule alone. The checkbox reads the local KWin rule configuration to check its status. A change edits the matching rule and index, and requests a KWin reload. Only the checkbox state and status message are sent back to the panel. Open Window Rules launches KDE’s local settings editor. The KDE window rule matches the browser class and panel title. Other pages can imitate a title, so it cannot verify the origin of a window. The on-demand chat check shows counts and status in the MycoThread window, with no message text or URLs in its report.

The local writer receives conversation identifiers and, at commit time, the captured text. Native installations use a browser messaging host. Flatpak uses an authenticated HTTP bridge on the loopback interface. MycoThread includes no analytics or remote storage. Your chat providers, local sync software, backups and agents each have their own data practices.

| Location | Contents |
| --- | --- |
| ~/.config/kwinrulesrc | Window rules for the desktop, modified when enabling Keep Above at fresh setup or changing it in the panel |
| ~/.config/mycothread/kwinrulesrc.before-myco | First nonempty pre-change copy or existing backup, including unrelated applications. Survives uninstall. |
| ~/.config/mycothread/kwinrulesrc.last | Latest subsequent nonempty pre-change copy of the window rules. Survives uninstall. |
| Project folder | Plaintext Markdown transcript, capture timestamps, warnings and duplicate markers |
| ~/.config/mycothread | Folder paths, names, preferences, chat fingerprints, assignment tokens, and picker state |
| ~/AI/MycoThread | Browser files, writer, and in bridge mode, pairing information including a secret in the generated worker |
| ~/.local/state/mycothread/log-backups or configured path | Backups from explicit history notice rewrites |

XDG_CONFIG_HOME can replace ~/.config. Conversation fingerprints are hashes, not anonymization. Expired page and session links may remain on disk. Profiles using the same writer share project preferences and persistent assignments. Use independent Linux accounts for separate users.

Keep actual project transcripts, backups, settings and installed extensions out of source packages. The example .gitignore in this repository only applies here. Configure each target repository separately. Automatic capture is best effort. Check the local file before giving an agent access.
