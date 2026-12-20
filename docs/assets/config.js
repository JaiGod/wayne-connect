/* Where the AI assistant sends questions.
   The AI runs in a secure Netlify Function (netlify/functions/chat.js), which holds the key.
   - On the Netlify copy of the site, a relative path is used.
   - On the GitHub Pages copy, questions go to the Netlify function by full URL.
   Never put an API key in this file: anyone can read browser code. */
window.WC_AI_ENDPOINT = /netlify\.app$/.test(location.hostname)
  ? "/.netlify/functions/chat"
  : "https://wayne-connect-hub.netlify.app/.netlify/functions/chat";
