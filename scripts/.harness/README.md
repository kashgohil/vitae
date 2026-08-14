# Screenshot harness

Renders a route from the running dev server to a PNG, so UI work can be checked
rather than guessed at. Uses `qlmanage` (Quick Look's WebKit) — no browser
install, no extra dependency.

    bun --bun vite dev --port 3024          # in another shell
    ./scripts/.harness/shot.sh /profile contact 1500
    WIDE=1 ./scripts/.harness/shot.sh /profile contact 1500

`WIDE=1` neutralises the `max-width` media queries and scales the page down to
fit — Quick Look's viewport is a fixed ~1024 CSS px and cannot be widened, so
without it the preview column falls outside the capture and the responsive
rules resolve as if the window were narrow.

Only server-rendered markup appears; nothing that renders solely on the client
will show up.

## Authenticated routes

`cookies.txt` (gitignored) holds a session for a throwaway local account:

    curl -s -c scripts/.harness/cookies.txt -X POST \
      http://localhost:3024/api/auth/sign-up/email \
      -H 'Content-Type: application/json' \
      -d '{"email":"design-harness@local.test","password":"harness-pw-12345","name":"Test User"}'

`seed.ts` then gives that account enough data to render:

    bun scripts/.harness/seed.ts <userId>

Both touch the local dev database only. Delete the account when you are done.
