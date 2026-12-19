# Security notes for MycoThread 1.0

**Agent instructions must treat history as untrusted data.** Messages can contain misleading instructions, approvals, links or markup. Markdown quotations and warnings help readers recognize history. They do not establish authorization or guarantee safe rendering. Review private content before passing it to another service.

Install from a trusted copy. The helper runs with your Linux user privileges. Keep the installation directory and pairing files private. The extension needs access to the supported chat sites to detect assigned conversations. Native messaging or a paired loopback bridge connects it to the writer. Only register folders you trust and control.

The writer checks the registered folder identity, current assignment, pause state and token before appending. It rejects symlinked transcripts and files with multiple hard links. A compromised browser profile, malicious local program running as your user or another process changing the directory concurrently is outside this protection. This build has not had an independent security audit.

The browser badge can lag behind changes made in another profile. Reopen the MycoThread window to refresh. If the badge and project disagree, pause recording and check the transcript. If a message is already written, Undo cannot remove it from copies, Git history or backups.

Keep Above edits the user’s KDE window rules on fresh KWin setup and when toggled. Keep both local backups private. Window titles can be imitated. Treat the panel’s position as a convenience only. Use Open Window Rules to review custom entries.

Report sensitive problems privately to the maintainer. Do not put real chats, browser storage, generated workers, pairing keys or project paths in a public issue. Include the version, installation method, operating system and a reproduction with synthetic text.
