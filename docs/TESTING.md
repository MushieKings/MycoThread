# Test plan for 1.0.0

From the source root, as an ordinary Linux user with Python 3.10+, /usr/bin/python3, Git and Node 22+ available, run both commands.

```sh
python3 myco_thread.py test
python3 -u tests/run.py
```

The first runs in temporary folders with no project setup required. The second creates disposable homes, runs real native writer processes, starts a real loopback bridge, checks generated JavaScript syntax, and supplies simulated browser APIs and chat elements to the generated scripts. The simulated Chromium and Firefox windows also run with no picker commands and a missing Tk shared library. Both must accept a valid path with spaces and reject missing folders and regular files. The tests do not sign into any provider or run a live browser. The CI workflow runs these checks on Linux. It does not validate desktop integration.

## Manual acceptance checks

This checklist is for maintainers planning a release. Record results for the build you tested. Users installing MycoThread can go straight to the [installation guide](../README.md#install-on-linux).

Use disposable folders A and B and synthetic messages. Start with Brave Flatpak on Arch Linux. Repeat on native Chromium and Firefox, then Firefox Flatpak. Record the browser build, provider, display language and pass or fail for each step. Test at least one chat on each provider.

- [ ] Install with no project and verify recording is off. Open the folder chooser, cancel it, then add both A and B. Check the transcript does not appear on folder selection.
- [ ] Add A with a current MycoThread log and B without one. Confirm A reuses the file and skips a duplicate, while B stays empty until Save project or recording.
- [ ] Leave **Enter path** open, switch to a file manager, copy a folder, return and paste. Verify existing input survives. Reopen the toolbar icon on the original tab and check that it focuses the same window. Open another tab and verify recording still targets the intended chat.
- [ ] With the Record button disabled, check for the page refresh reminder. Refresh the chat and verify the window becomes ready.
- [ ] In a disposable active project, move the transcript to a safe backup. Refocus the window and verify the missing file notice. Choose **Manage projects → Save project** without edits. Confirm the new file contains just the header, the old backup is intact and the next turn goes to the same path. Repeat Save project and check the content stays identical.
- [ ] Register a folder containing a zero-byte mycothread.md. Confirm that registration leaves the file empty. Choose Save project, then record a turn. Verify a single header and the expected messages. Repeat with an unrelated nonempty file and verify that it stays untouched.
- [ ] In a disposable KDE profile, verify fresh setup enables Keep Above, reopen the panel, clear the checkbox and verify it stays clear after an upgrade. Restore it and inspect Open Window Rules. Check that unrelated rules remain, no second copy appears and the original backup survives. Repeat with a manually imported rule and a customized rule. In a typical active chat with the reminder dismissed, check that Open Window Rules fits at your normal desktop scale. Check normal browser windows stay unpinned while the control panel and confirmation stay above other windows.
- [ ] In Claude, set stability to 0.5 seconds and Undo to 1 second. Send short prompts in both automatic response modes. Leave Copy untouched. If Stop disappears, a whole-reply Copy control becomes available and the busy flag lingers, check for **Ready · Claude reply Copy**. Verify a single complete response and a full second for Undo. Verify that old replies, hidden or disabled controls, code Copy and an already usable Copy during generation cannot bypass busy. Compare the text in the log with a longer reply that contains code.
- [ ] In Claude, record with 0.5 second stability and 1 second Undo. Verify that Undo waits for completion and stable text. A lingering busy signal may be overridden by the fresh whole-reply Copy control described above. Cancel a confirmed reply. Let the next reply save once. Run **Check this chat** after saving. Compare both times from the last text change with a stopwatch. Allow for rendering and receipt delays. A late edit must restart stability. With Undo off, expect only the save confirmation time.
- [ ] Open **Manage projects** and set A's transcript filename without a suffix. Review the Git notice, cancel, then confirm the rename. Check all prior messages, the active conversation, the new Git status and B's unchanged filename.
- [ ] Try a path outside the folder and a filename used by an unrelated file. Both must fail without touching either log. Choose a different valid log and confirm that both files stay separate, linked chats pause and pending messages do not transfer.
- [ ] Choose **Enter path**, paste an existing absolute path containing spaces and press Enter. Add the same folder using `~/` and confirm it appears only once. Verify registration does not switch an active recording.
- [ ] On a host without Zenity, KDialog or working Tk, select **＋ Add folder**. Confirm the path field opens and no library error appears. Try an invalid path, correct it, then add the project. Check Cancel returns to the project list.
- [ ] In an existing conversation choose A and record. Send a message in Prompt only mode. Undo before expiry and check that its text never reaches the transcript. Copy it again, let the timer run out, then repeat Copy. Check for one entry.
- [ ] With two pending items, undo only one. Hover over the other for longer than five seconds. Verify it waits and then saves on release.
- [ ] Enable Prompt + response for A only. Confirm the warning. Send a question requiring a long answer, switch tabs and verify the reply appears once and only after completion. Try a response with code and one with tools. Record missed or partial responses.
- [ ] Check the four badge labels, immediate project mode updates and the confirmation dialog inside the control panel. Cancel a change and verify the prior mode remains selected. Check **Got it** while waiting for the first prompt, then turn the reminder back on in settings.
- [ ] With a disposable chat on each provider, test a typed prompt beginning with “You said” and a normal prompt. Verify the typed words stay and the interface label does not. Test Copy on both sides including an earlier turn.
- [ ] In Response only, verify that just the completed answer appears. In Prompt only, use Copy while a prompt is waiting for confirmation and check that no late timeout appears. Check that the capture report contains only counts and statuses.
- [ ] Use the same project in Brave and Chrome. Approve a response mode in one, then reopen the other. Check that both show the same mode. Cancel a proposed change and confirm the previous mode remains.
- [ ] Copy the latest ChatGPT reply before its prompt, then repeat the same Copy. Verify one assistant entry, then one user entry. Repeat on an earlier turn and check the role counts.
- [ ] In Gemini with two inputs present, send via Enter and via the Send button. Use a multiline prompt and verify that its text is readable in the diagnostic and is saved without a screen reader prefix.
- [ ] Check 0.5 and 1 second with Undo off in a disposable project. A visible stop button must block saving. Edits during the stability interval must restart it. Restore 2 seconds and your Undo preference.
- [ ] Change all three capture timings and reopen settings. Verify Undo is independent and unrelated settings and agent warnings survive an upgrade.
- [ ] In Recording settings, set a custom timestamp warning and save an entry. Uncheck **Warn on every timestamp**, save settings and verify the next heading ends at the UTC offset. Reopen settings, re-enable the checkbox, verify the custom text is present, then clear it and save. Check that the next entry uses the default warning and the earlier headings and header are unchanged.
- [ ] Stop a response. Check partial text stays out of the log. Verify manual Copy still works.
- [ ] Pause with an item pending. Return after a browser restart. Confirm Pause persists and new text is excluded. Resume and verify there is no backfill.
- [ ] Skip one exchange. Verify a draft does not consume Skip. Confirm the following exchange saves normally.
- [ ] Leave A, open B, cancel a project move and then confirm it. Confirm the old log remains intact. Move a project directory and check recording stops instead of switching folders.
- [ ] Try 1, 2 and 3 seconds under **Recording settings → Undo window**. Reopen the MycoThread window to verify each choice. Undo one message before the countdown ends, then let another expire and check only that message appears in the log.
- [ ] Set Undo to Off, verify immediate saving, then restore five seconds. Turn off and forget, reload and verify the chat stays off.
- [ ] Check Git notices in a disposable repository with the log ignored, untracked and tracked. No test should stage a real transcript.
- [ ] Run doctor after opening the MycoThread window. On a disposable profile, run the MycoThread upgrade command and confirm the extension path, connection, settings, names and prior messages survive. Test uninstall and check that logs remain.

## Release gate

Complete the desktop checks, review remaining privacy risks, verify the source archive includes the [license](../LICENSE) and update the distribution notes before publishing. Use a clean source checkout. Do not publish the installation folder.
