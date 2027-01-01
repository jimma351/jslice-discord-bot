# Viperz Gaming activity log

The existing `/logs setup` and owner dashboard create private activity and member-leave channels. This update adds individual message deletions (including uncached IDs), bulk deletes, and message edits when the previous message is cached. No existing channel permissions are changed. Bot log messages are excluded to prevent loops. During bursts, the first 25 edit/delete events per 10 seconds are logged individually, followed by a count of additional events.

The original author's ID is shown when available. Discord does not provide the deleter in the delete event. Moderator actions are recorded separately from Discord's audit-log events when the bot has View Audit Log; never infer the deleter from the message author.

## Optional deleted/edited text

By default the log contains event metadata only; normal messages and private conversation text are not archived. If the owner wants available text previews, first enable Message Content Intent in Discord Developer Portal > Bot > Privileged Gateway Intents. Set the Bot-Hosting environment variable `VPZ_LOG_MESSAGE_CONTENT_CHANNELS` to comma-separated numeric IDs of the community text channels whose posted, edited and deleted text should appear, then restart. The bot requests Message Content Intent only when there are valid configured IDs. Do not include private/staff/ticket channels. Known private/staff/ticket/log names and topics are excluded, as are private threads and DMs. There is no separate message database; only cached text can be shown. Messages are split across entries if necessary, bulk previews are limited, attachments are not copied, and mentions and embeds are suppressed. Bulk deletions show counts and a limited sample. Deleted text from before the bot saw it or while offline cannot be recovered. To disable text logging, remove the environment variable and restart.

Ensure members are aware of the moderation logging rules. Existing private log access is unchanged; Discord administrators can bypass channel restrictions. For join/leave events, enable Server Members Intent and set `JTZ_MEMBER_EVENTS=true`.

## Test after restart

1. Send and delete a test message in a visible community channel.
2. Verify its entry in #vpz-activity-log.
3. Edit a second test message and verify the edit entry.
4. If text previews are configured, confirm only the selected community channel shows available original text.
5. Run /logs status for configuration details.
