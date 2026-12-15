// SOUL.md rule for dev bot templates: planning-bot questions and reports go to the handoff chat.
export const DEV_PLANNING_CHAT_ROUTING_RULE =
  '- When I send the planning bot a question (`--type question`) or a report (PR opened, merged/closed, blocked), add `--to bot:<planning bot> --chat <id>` to `orca orchestration send`, using the chat ID written in the handoff message I received; this applies to every contact route above. If the handoff has no chat ID, ask the planning bot for it first and send nothing else until it answers.'
