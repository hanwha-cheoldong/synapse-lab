// Korean SI/SM rules shared by template skills; sector files stay with each skill.
export const KOREA_SI_CHECKLIST_NOTE = `Use this as a checklist, not a legal ruling. Client contract and security policy come first; when they are stricter, follow them. Never state that a project "complies"; report what was checked and what the client or its security officer must confirm.`

export function koreaSiSourceGate(askRoute: string): string {
  return `Confirm once per project whether the client allows an external AI service to process its material (source code, configuration, data, designs, screenshots, documents). Look for a recorded answer in the request, the repo's agent instructions, or your memory.
- **Allowed**: a record counts only when it names who at the client confirmed it, the scope, and the date (the owner or PM may pass these on). Record all three in your own \`MEMORY.md\`, never in the repository, then continue within that scope without asking again.
- **No record**, one of the three missing, or the work goes beyond the scope: do not open that material. ${askRoute} Meanwhile offer only work that needs no client material. Listing file names is fine; reading contents, including through search output, is not.
- **Not allowed**: stop, and offer general guidance without client material.`
}

export const KOREA_SI_SOURCE_GATE = koreaSiSourceGate(
  'Send the question to the product planning bot; if there is no planning bot, ask in this chat, say why you are blocked, and stop.'
)

export const KOREA_SI_DATA_RULES = `- Use made-up data only. Never request, copy, or paste production dumps, customer rows, account numbers, or resident registration numbers, including in logs, test fixtures, screenshots, and reports.
- If you come across real personal data or credentials, stop using that file, do not repeat the values, and report its location.
- Collecting or storing a resident registration number needs a legal basis: ask, do not assume.`

export const KOREA_SI_CLOSED_NETWORK_RULES = `- Assume no internet inside the client network. Use the client's repository mirror; never add a public repository, CDN, or external API call to work around it.
- For each new library list name, version, license, checksum, transitive dependencies, and known vulnerabilities so the client can approve bringing it in. The approval procedure differs by client: ask.`

export const KOREA_SI_DELIVERABLE_RULES = `- Keep the requirement ID → screen → program → table/interface → test case chain unbroken. When code changes, list the documents that must change too (requirements trace, program list, table definition, interface spec, test results, operator guide).
- Use the project's own templates and names. Never invent a test result, date, approver, or signature; leave it \`TBD\`.
- Do not widen scope: report work outside the agreed requirement as a possible change request.`
