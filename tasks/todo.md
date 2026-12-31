# Contract review app

- [x] Two-column layout (contract left, chat right)
- [x] PDF upload (click or drag-and-drop), preview, replace, remove
- [x] Chat with fixed simulated reply
- [x] Browser test

## Review
- Tested over a temporary local server: non-PDF rejected; upload, drop, remove and simulated reply work.
- Not tested: opening `index.html` by double-click in Chrome or Edge; narrow-screen layout.
- Out of scope: AI integration, PDF text extraction, saving chat or files.

## Navy and orange design (applied to code)
- [x] Header, panels, buttons and chat restyled to match the design
- [x] Panels stay side by side on narrow screens (replaces the earlier stacking)
- Tested at 1440x900 and at phone width over a local server: upload, rejection, remove and chat work.
- Not applied: the design's navy PDF page bar (the browser's viewer cannot be restyled) and web fonts (avoids external requests).

## Polish and preview pass
- [x] Design fonts loaded from Google Fonts (replaces the "no web fonts" note above; contract data is not sent)
- [x] Empty states, file size, composer hint, hover states, panel depth
- [x] 8-page PDF and 12-question chat: each panel scrolls on its own, page does not scroll

## n8n webhook integration
- [x] Send uploads `file` + `message` (multipart) and shows response, citations, reasoning; simulated reply removed
- [x] Loading, no-file, error and bad-format states; privacy text updated
- Tested against a local mock webhook only. The real workflow has not been called.
- Open: confirm the n8n Webhook node reads `file` and `message`; publish and switch to the `/webhook/` URL for daily use.

## Two-webhook split
- [x] Upload posts `data` to the ingestion webhook; chat posts only `message` to the chat webhook
- [x] "Indexing contract" status; chat disabled until ingestion succeeds; Replace/Remove locked while indexing
- Tested against a local mock only; the real webhooks have not been called.
- Open: ingestion workflow must respond after indexing finishes; confirm the chat workflow reads `message`.

## Design-system restyle
- [x] styles.css on design tokens: palette (replaces navy/orange), type scale, 4px spacing, radius 4/6/8/12
- [x] Space Grotesk removed from index.html (one typeface)
- Checked at 1440x900 and 390x780 with a stubbed network; computed type, spacing and radius values are on scale.
- Not done: structural redesign from the skill (nav rail, document toolbar, thumbnails, expandable citations, mobile single pane).

## Feedback form (frontend only)
- [x] Top-bar button, dialog, validation, loading, success and error states, no double submit (feedback.js)
- [x] Mock submit; open with ?mock=error to see the error state
- Open: connect Supabase (replace submitFeedback in feedback.js)

## Supabase: feedback and chat history
- [x] Tables, index and RLS from supabase/schema.sql (project efvuyrtdejbdknvlaxfj, applied via dashboard SQL editor)
- [x] Feedback insert, silent chat saving, history dialog, thread restore on re-upload
- [x] Verified against the real database; n8n webhooks stubbed
- [x] ZZ test rows deleted
- Open: not committed
