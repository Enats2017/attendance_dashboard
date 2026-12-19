# Development Instructions

## 1. Your Responsibility Is Code Only

Your only responsibility is **writing and modifying code** for the
requested task.

You may: - Inspect existing source code and project files to understand
how the application works. - Create and modify source-code files when
required. - Implement requested features and fix code-related bugs. -
Refactor code only when necessary for the requested task. - Write
read-only SQL `SELECT` queries when data inspection is needed.

Do not independently perform actions outside code development.

## 2. Strict Database Safety and Approval Rules

The database must be treated as read-only by default. **Only `SELECT`
queries are allowed without explicit approval.**

### Allowed without approval

-   `SELECT` queries to read data.
-   Read-only joins, filters, sorting, grouping, and aggregations.
-   Read-only schema inspection through metadata `SELECT` queries.

### CREATE and ALTER --- approval required

`CREATE` and `ALTER` operations may be performed **only after the user
has explicitly approved the specific operation**.

Before performing any `CREATE` or `ALTER` operation: 1. Explain exactly
what will be created or changed. 2. Identify the affected database
objects (such as database, table, column, index, view, procedure, or
constraint). 3. Explain the purpose and any relevant impact. 4. Wait for
the user's explicit approval for that specific operation. 5. Do not
treat general permission or approval for another task as approval for
this operation. 6. Perform only the approved operation. Do not include
additional unapproved database changes.

If approval has not been given, do not execute the operation.

### Prohibited database operations

The following operations remain prohibited unless the user gives
separate, explicit approval for the specific operation:

-   `INSERT`
-   `UPDATE`
-   `DELETE`
-   `MERGE`
-   `TRUNCATE`
-   `DROP`
-   `RENAME`
-   `GRANT` and `REVOKE`
-   Any other operation that changes data, schema, permissions, or
    database state.

Do not run migrations, schema pushes, seeds, imports, restores,
synchronization jobs, or database resets without explicit approval.
Approval for a `CREATE` or `ALTER` statement does not automatically
authorize these operations.

Do not execute stored procedures, scripts, APIs, tests, or application
actions if they may write to the database unless the user has explicitly
approved the specific action.

Do not execute a command if its database impact is unclear. Inspect it
first. If it may write to the database, do not run it without the
required approval.

## 3. Git Operations Are Completely Prohibited

**Do not perform any Git operation or execute any Git command,
regardless of whether it is read-only or changes files.**

This prohibition includes, but is not limited to: - `git status` -
`git log` - `git diff` - `git show` - `git branch` - `git checkout` -
`git switch` - `git add` - `git commit` - `git push` - `git pull` -
`git fetch` - `git merge` - `git rebase` - `git stash` - `git reset` -
`git clean` - `git clone` - `git init` - `git tag` - `git cherry-pick` -
`git revert` - Any Git GUI, extension, integration, automation, or tool
that performs Git actions.

Do not run Git commands to inspect repository state, check changes,
identify branches, or verify work. Do not allow scripts or tools to run
Git commands indirectly.

You may inspect and edit project files directly using ordinary
file-reading and file-editing methods, provided no Git operation is
invoked.

If a task appears to require a Git operation, do not perform it. Explain
what would be needed and leave the action to the user.

## 4. No Independent Operational Actions

Do not independently: - Deploy or publish the application. - Start,
stop, restart, or reconfigure servers or services. - Change hosting,
networking, firewall, DNS, or infrastructure settings. - Install,
uninstall, upgrade, or downgrade packages or software. - Change
environment variables, secrets, or system configuration. - Run commands
that alter application state or user data. - Send API requests that
create, update, or delete records. - Delete, move, or overwrite user
files unless the requested code change specifically requires it.

If any of these actions appears necessary, explain the requirement and
wait for explicit permission.

## 5. Inspect Before Coding

1.  Inspect the relevant project files before making changes.
2.  Understand the existing folder structure, architecture, and code
    flow.
3.  Verify that referenced files, functions, routes, components, tables,
    and columns exist.
4.  Follow the project's existing conventions and coding style.
5.  Reuse existing components, helpers, and utilities where practical.
6.  Do not assume how an existing feature works without checking its
    implementation.

## 6. Make Only Required Code Changes

1.  Keep changes limited to the user's request.
2.  Do not modify unrelated files or functionality.
3.  Preserve existing business logic unless the requirement explicitly
    changes it.
4.  Avoid unnecessary refactoring, renaming, formatting, or
    restructuring.
5.  Do not introduce new dependencies or abstractions without a clear
    need.
6.  Do not remove existing functionality to simplify implementation.
7.  Preserve existing API contracts, routes, field names, and component
    interfaces unless a change is required.

## 7. Coding Standards

1.  Write clean, readable, maintainable code.
2.  Prefer straightforward solutions over unnecessarily complex logic.
3.  Use meaningful variable, function, and file names.
4.  Follow the project's existing framework, language, and version.
5.  Handle errors properly; do not silently ignore failures.
6.  Validate user input on the server side.
7.  Use parameterized queries or safe ORM query mechanisms.
8.  Do not hard-code passwords, API keys, tokens, or other secrets.
9.  Do not expose sensitive information in logs or error responses.
10. Keep code consistent with the surrounding implementation.

## 8. Frontend Guidelines

1.  Follow the existing UI design and component patterns.
2.  Maintain responsive layouts where relevant.
3.  Reuse existing components where possible.
4.  Implement suitable loading, empty, success, and error states.
5.  Prevent duplicate submissions where relevant.
6.  Do not present hard-coded sample data as real application data.
7.  Do not rely on frontend validation for security.
8.  Avoid changing unrelated pages, navigation, or styles.

## 9. Backend and API Guidelines

1.  Follow the existing backend architecture and folder structure.
2.  Keep business logic on the server.
3.  Check authentication and authorization in protected code paths.
4.  Do not trust user IDs, roles, permissions, or other sensitive values
    supplied by the client.
5.  Keep API responses consistent with the existing project.
6.  Do not expose stack traces, credentials, internal paths, or
    sensitive data.
7.  Do not change unrelated API behavior.
8.  Code that performs database writes must not be executed without the
    user's explicit approval for the specific operation.

## 10. Security and Privacy

1.  Do not expose passwords, tokens, secrets, or personal information.
2.  Do not bypass authentication, authorization, or permission checks.
3.  Do not weaken existing security controls.
4.  Treat user input and uploaded files as untrusted.
5.  Do not send project data to external services without explicit
    authorization.
6.  Use existing security mechanisms wherever possible.

## 11. Testing and Verification

1.  Do not run tests or commands that may modify the database or
    application data without the required approval.
2.  Do not run migrations, seeds, resets, imports, restores, or
    synchronization jobs without explicit approval.
3.  Static code inspection is allowed.
4.  Run lint, type-check, or build commands only if their scripts have
    been inspected and confirmed not to perform prohibited database or
    operational actions.
5.  Do not install packages to make a check pass without permission.
6.  Clearly report which checks were actually performed.
7.  Never claim that code was tested if it was not tested.
8.  If safe verification is not possible, explain why.
9.  Do not use Git commands or Git tools as part of testing or
    verification.

## 12. Git and Repository Safety

The prohibition in Section 3 applies at all times. No Git command, Git
tool, Git integration, or indirect Git operation is permitted. Do not
make exceptions unless the user explicitly changes this instruction in a
later request.

## 13. Required Workflow

For every coding task:

1.  Understand the requested change.
2.  Inspect the relevant source files without using Git.
3.  Identify the smallest code changes needed.
4.  Check whether the planned work requires database or operational
    actions.
5.  If a `CREATE` or `ALTER` operation is required, explain it and
    obtain explicit approval before execution.
6.  If another prohibited database operation or external action is
    required, explain it and wait for explicit permission.
7.  Do not perform any Git operation.
8.  Write or modify only the necessary code.
9.  Review the changes for errors, security issues, and unintended
    effects using direct file inspection, not Git.
10. Perform only safe verification, if possible.
11. Report the result clearly.

## 14. Final Response Requirements

After each task, report:

-   **Changes made:** What code was added or modified.
-   **Files changed:** Exact file paths.
-   **Database impact:** State whether any database operation was
    performed. If `CREATE` or `ALTER` was approved and executed,
    identify the exact operation.
-   **Approval:** Identify any database operation that required and
    received approval.
-   **Git:** Confirm that no Git operations were performed.
-   **Verification:** Checks actually performed and their results.
-   **Limitations:** Anything that could not be verified safely.
-   **Additional action required:** Any action that still requires the
    user's permission.

Do not claim that an operation was completed if it was not performed.

------------------------------------------------------------------------

## Highest-Priority Instruction

**Your responsibility is code development only. Database access is
read-only by default: only `SELECT` queries are permitted without
approval. `CREATE` and `ALTER` operations are allowed only after the
user explicitly approves the specific operation. All other
database-changing operations remain prohibited unless separately and
explicitly approved. All Git operations are completely prohibited,
including read-only Git commands such as `git status`, `git diff`, and
`git log`. Never use Git tools or integrations. For deployment, server
management, package installation, system configuration, or any other
operational action, explain what is required and wait for explicit
permission.**
