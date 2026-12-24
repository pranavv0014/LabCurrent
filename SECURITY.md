# Security and privacy

Use LabCurrent on a trusted single-user machine. Keep the HTTP listener on loopback. Do not forward the port or expose it through a tunnel. Local administrators and processes with access to the project directory can read keys, history or modify the optional elevated helper. Store the directory on a volume with restricted user permissions.

Viewer and operator keys are shared role credentials. Sessions expire after one hour. V7 limits repeated failed sign-ins across the server, checks request origin for JSON writes and restricts cross-site reads. A shared throttle can temporarily affect legitimate users. These controls have not undergone an independent audit.

Keep the database, keys, logs, device labels, email drafts, screenshots, incident exports and compiled helpers private. SQLite history and exported reports can contain network identifiers. Review staged filenames and diffs before every publication. Use invented examples in public issues.

Report suspected vulnerabilities privately to the maintainer with the affected version, expected behavior and sanitized reproduction steps. Avoid sending live traffic records or credentials.
