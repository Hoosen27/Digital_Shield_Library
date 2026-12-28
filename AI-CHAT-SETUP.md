# AI chat setup

The homepage chat uses a Cloudflare Worker so the OpenAI API key is never sent to visitors' browsers. The GitHub Pages site remains static.

## Deploy the Worker

1. Install Wrangler 4.36 or newer and authenticate with [Wrangler](https://developers.cloudflare.com/workers/wrangler/):

   ```powershell
   npm install --global wrangler
   wrangler login
   ```

2. From the repository root, set the OpenAI key as a Worker secret and deploy:

   ```powershell
   wrangler secret put OPENAI_API_KEY --config worker/wrangler.toml
   wrangler deploy --config worker/wrangler.toml
   ```

   Enter the API key at Wrangler's prompt; do not add it to a source file. The Worker allows browser requests from `https://hoosen27.github.io`. If the site uses another origin, update `ALLOWED_ORIGINS` in `worker/wrangler.toml` before deploying.
   If Cloudflare reports that the rate-limit namespace is already in use, change `namespace_id` to another integer that is unique in your Cloudflare account.

3. Copy the deployed Worker URL (for example, `https://digital-shield-chat.<your-subdomain>.workers.dev/api/chat`) into `chat-config.js`:

   ```js
   window.DIGITAL_SHIELD_CHAT_API = "https://digital-shield-chat.<your-subdomain>.workers.dev/api/chat";
   ```

4. Commit and push the site changes to GitHub Pages. Open the homepage and try a question in **Ask AI**.

The Worker uses the `gpt-4o-mini` model by default and limits each IP to 10 requests per minute (Cloudflare enforces this approximately per location). Change `OPENAI_MODEL` or the rate-limit namespace/threshold in `worker/wrangler.toml` if needed. The assistant can answer general questions, but it is not connected to a live library catalog and cannot verify local holdings. OpenAI usage may incur charges; set spending limits in the OpenAI account and review usage regularly. The chat does not save conversations after the page is closed.
