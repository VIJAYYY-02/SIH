# Gemini Server Configuration

JeevRakshak reads Gemini credentials **only on the server**. Keep the following values in your deployment platform’s secret manager or a local, untracked environment file:

```dotenv
GEMINI_API_KEY=
GEMINI_MODEL=gemini-3.6-flash
```

Never add the key to frontend code, browser requests, logs, or source control. The application automatically uses its existing non-diagnostic fallback assessment when Gemini is unavailable.
