# Contract Review

Read a PDF contract and ask questions about it in a chat beside it. Built with plain HTML, CSS and JavaScript, with [n8n](https://n8n.io) workflows as the backend.

## Key features

- **Side-by-side view:** the contract on the left, the chat on the right, each scrolling on its own.
- **PDF upload:** click or drag and drop, with replace and remove.
- **Indexing on upload:** the chat opens once the contract has been indexed.
- **Answers with evidence:** each answer shows its citations and reasoning.
- **Clear errors:** messages for non-PDF files, unreachable services and unexpected replies.
- **Feedback form:** a top-bar button opens a rating and comment form. Responses are saved to Supabase.
- **Chat history:** every answered question is saved per contract (by file name) and can be reopened after a reload.

## Run it locally

You need Python, a modern browser (Chrome or Edge) and the two n8n workflows.

1. Open a terminal in this folder.
2. Start a local web server:

   ```
   python -m http.server 8765 --bind 127.0.0.1
   ```

3. Open <http://127.0.0.1:8765> in your browser.
4. Press `Ctrl+C` in the terminal to stop.

There is nothing to install or build.

## Settings

1. Copy `config.example.js` to `config.js`.
2. Fill in the Supabase project URL, the publishable (anon) key and the two n8n webhook URLs. Never use a secret or `service_role` key.
3. Create the database tables by running `supabase/schema.sql` once in the Supabase SQL editor.

`config.js` is ignored by Git.

## Connect n8n

The two webhook addresses are set in `config.js`.

| Webhook | Receives | Must return |
|---|---|---|
| `INGEST_URL` | The PDF, form field `data` | A success status, after indexing has finished |
| `CHAT_URL` | The question, form field `message` | `{"response": "...", "citation": ["..."], "reasoning": "..."}` |

The addresses are n8n **test** URLs: click **Execute workflow** in n8n before the upload, and again before each question. For everyday use, publish the workflows and change `/webhook-test/` to `/webhook/` in `app.js`.

## Limitations

- One contract at a time: the backend keeps a single shared store, so a new upload replaces the previous one for everyone.
- PDF files only.
- No login: anyone who can open the app can read all saved chats.
- Different contracts with the same file name share one history.
- The contract is sent to your n8n workflow as soon as you add it.
- Answers are AI-generated. Check them against the contract.
